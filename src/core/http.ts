import {
  API_KEY_HEADER,
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  IDEMPOTENCY_HEADER,
  MAX_BACKOFF_MS,
  MAX_RETRY_AFTER_MS,
  SDK_HEADER,
  SDK_NAME,
} from "./constants.js";
import {
  ChatPilotConnectionError,
  ChatPilotError,
  ChatPilotTimeoutError,
  createAPIError,
} from "./errors.js";
import type { ChatPilotAPIError } from "./errors.js";
import { randomUUID } from "../runtime/crypto.js";
import { VERSION } from "../version.js";
import type { FetchLike, RequestOptions } from "../types.js";

export type HttpMethod = "GET" | "POST" | "PUT" | "DELETE";

export interface HttpRequest {
  method: HttpMethod;
  path: string;
  query?: object | undefined;
  body?: object | undefined;
  options?: RequestOptions | undefined;
  /**
   * POST requests send an `Idempotency-Key` unless this is `"off"`.
   * A key supplied through headers is kept as-is and reused on retry.
   */
  idempotency?: "auto" | "off" | undefined;
}

export interface HttpClientOptions {
  apiKey: string;
  baseUrl: string;
  timeout?: number | undefined;
  maxRetries?: number | undefined;
  fetch?: FetchLike | undefined;
  defaultHeaders?: Record<string, string> | undefined;
  sleep?: ((ms: number) => Promise<void>) | undefined;
}

interface ProcessLike {
  versions?: { node?: string } | undefined;
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);

export class HttpClient {
  readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly timeout: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: FetchLike;
  private readonly defaultHeaders: Record<string, string>;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: HttpClientOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = normalizeBaseUrl(options.baseUrl);
    this.timeout = options.timeout ?? DEFAULT_TIMEOUT_MS;
    this.maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
    const fetchImpl = resolveFetch(options.fetch);
    if (typeof fetchImpl !== "function") {
      throw new ChatPilotError("A fetch implementation is required.");
    }
    this.fetchImpl = fetchImpl;
    this.defaultHeaders = { ...options.defaultHeaders };
    this.sleep = options.sleep ?? defaultSleep;
    assertTimeout(this.timeout);
    assertMaxRetries(this.maxRetries);
  }

  async request<T>(request: HttpRequest): Promise<T> {
    const method = request.method;
    const path = request.path;
    const options = request.options;
    const timeout = options?.timeout ?? this.timeout;
    const maxRetries = options?.maxRetries ?? this.maxRetries;
    assertTimeout(timeout);
    assertMaxRetries(maxRetries);

    const idempotencyKey = await resolveIdempotencyKey(request, this.defaultHeaders);
    const url = buildUrl(this.baseUrl, path, request.query);
    const headers = this.buildHeaders(request, idempotencyKey);

    let attempt = 0;
    for (;;) {
      try {
        const response = await this.fetchOnce(
          url,
          method,
          headers,
          request.body,
          timeout,
          options?.signal,
        );
        if (response.ok) return await readSuccess<T>(response);
        const apiError = await parseApiError(response, this.apiKey);
        if (attempt >= maxRetries || !shouldRetryApiError(apiError, method, idempotencyKey)) {
          throw apiError;
        }
        await this.pause(
          computeRetryDelayMs(attempt, apiError.retryAfter),
          options?.signal,
          method,
          path,
        );
      } catch (error) {
        if (isAPIError(error)) throw error;
        if (options?.signal?.aborted) {
          throw new ChatPilotConnectionError(`Request to ${method} ${path} was aborted.`, {
            cause: error,
          });
        }
        const transport = toTransportError(error, method, path, this.apiKey);
        if (
          attempt >= maxRetries ||
          !isRetryableTransport(transport) ||
          !canRetryMethod(method, idempotencyKey)
        ) {
          throw transport;
        }
        await this.pause(computeRetryDelayMs(attempt), options?.signal, method, path);
      }
      attempt += 1;
    }
  }

  private buildHeaders(request: HttpRequest, idempotencyKey: string | undefined): Headers {
    const headers = new Headers();
    headers.set("Accept", "application/json");
    headers.set(SDK_HEADER, `js/${VERSION}`);
    if (isNodeRuntime()) headers.set("User-Agent", `${SDK_NAME}/${VERSION}`);

    for (const [key, value] of Object.entries(this.defaultHeaders)) headers.set(key, value);
    if (request.options?.headers) {
      for (const [key, value] of Object.entries(request.options.headers)) headers.set(key, value);
    }
    if (request.body !== undefined) headers.set("Content-Type", "application/json");
    if (idempotencyKey !== undefined) headers.set(IDEMPOTENCY_HEADER, idempotencyKey);
    headers.set(API_KEY_HEADER, this.apiKey);
    return headers;
  }

  private async fetchOnce(
    url: URL,
    method: HttpMethod,
    headers: Headers,
    body: object | undefined,
    timeout: number,
    signal: AbortSignal | undefined,
  ): Promise<Response> {
    if (signal?.aborted) {
      throw new ChatPilotConnectionError(`Request to ${method} ${url.pathname} was aborted.`);
    }

    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeout);
    const onAbort = () => controller.abort();
    signal?.addEventListener("abort", onAbort, { once: true });

    try {
      return await this.fetchImpl(url, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: controller.signal,
        redirect: "error",
      });
    } catch (cause) {
      if (signal?.aborted) {
        throw new ChatPilotConnectionError(`Request to ${method} ${url.pathname} was aborted.`, {
          cause,
        });
      }
      if (timedOut) {
        throw new ChatPilotTimeoutError(
          `Request to ${method} ${url.pathname} timed out after ${timeout}ms.`,
          {
            cause,
          },
        );
      }
      throw new ChatPilotConnectionError(`Request to ${method} ${url.pathname} failed.`, { cause });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
    }
  }

  private async pause(
    ms: number,
    signal: AbortSignal | undefined,
    method: HttpMethod,
    path: string,
  ): Promise<void> {
    if (signal?.aborted) {
      throw new ChatPilotConnectionError(`Request to ${method} ${path} was aborted.`);
    }
    if (!signal || ms === 0) {
      await this.sleep(ms);
      if (signal?.aborted) {
        throw new ChatPilotConnectionError(`Request to ${method} ${path} was aborted.`);
      }
      return;
    }

    let onAbort: (() => void) | undefined;
    try {
      await Promise.race([
        this.sleep(ms),
        new Promise<void>((_resolve, reject) => {
          onAbort = () => reject(new Error("aborted"));
          signal.addEventListener("abort", onAbort, { once: true });
        }),
      ]);
    } catch (cause) {
      if (signal.aborted) {
        throw new ChatPilotConnectionError(`Request to ${method} ${path} was aborted.`, { cause });
      }
      throw cause;
    } finally {
      if (onAbort) signal.removeEventListener("abort", onAbort);
    }
  }
}

export function normalizeBaseUrl(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl);
  } catch {
    throw new ChatPilotError("baseUrl must be an absolute http(s) URL.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new ChatPilotError("baseUrl must use http or https.");
  }
  if (url.username || url.password) {
    throw new ChatPilotError("baseUrl must not include credentials.");
  }
  if (url.search || url.hash) {
    throw new ChatPilotError("baseUrl must not include a query string or hash.");
  }
  const pathname = url.pathname.replace(/\/+$/, "");
  return `${url.origin}${pathname}`;
}

export function computeRetryDelayMs(attempt: number, retryAfterSeconds?: number): number {
  if (
    retryAfterSeconds !== undefined &&
    Number.isFinite(retryAfterSeconds) &&
    retryAfterSeconds >= 0
  ) {
    return Math.min(retryAfterSeconds * 1000, MAX_RETRY_AFTER_MS);
  }
  const exponent = Math.min(Math.max(attempt, 0), 10);
  const exponential = Math.min(1000 * 2 ** exponent, MAX_BACKOFF_MS);
  const jitter = Math.floor(Math.random() * Math.floor(exponential * 0.25));
  return exponential + jitter;
}

export function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const trimmed = header.trim();
  if (trimmed.length === 0) return undefined;
  if (/^\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  const date = Date.parse(trimmed);
  if (Number.isNaN(date)) return undefined;
  return Math.max(0, Math.ceil((date - Date.now()) / 1000));
}

export function isValidIdempotencyKey(key: string): boolean {
  if (key.length < 1 || key.length > 255) return false;
  for (let index = 0; index < key.length; index += 1) {
    const code = key.charCodeAt(index);
    if (code < 0x20 || code > 0x7e) return false;
  }
  return true;
}

function assertTimeout(timeout: number): void {
  if (!Number.isFinite(timeout) || timeout <= 0) {
    throw new ChatPilotError("timeout must be a positive number of milliseconds.");
  }
}

function assertMaxRetries(maxRetries: number): void {
  if (!Number.isInteger(maxRetries) || maxRetries < 0) {
    throw new ChatPilotError("maxRetries must be an integer greater than or equal to 0.");
  }
}

async function resolveIdempotencyKey(
  request: HttpRequest,
  defaultHeaders: Record<string, string>,
): Promise<string | undefined> {
  const supplied = (
    lookupHeader(request.options?.headers, IDEMPOTENCY_HEADER) ??
    lookupHeader(defaultHeaders, IDEMPOTENCY_HEADER)
  )?.trim();

  if (supplied) {
    if (!isValidIdempotencyKey(supplied)) {
      throw new ChatPilotError("Idempotency-Key must be 1–255 printable ASCII characters.");
    }
    return supplied;
  }

  if (request.method === "POST" && request.idempotency !== "off") {
    return randomUUID();
  }
  return undefined;
}

function lookupHeader(
  headers: Record<string, string> | undefined,
  name: string,
): string | undefined {
  if (!headers) return undefined;
  const match = Object.entries(headers).find(([key]) => key.toLowerCase() === name.toLowerCase());
  return match?.[1];
}

function buildUrl(baseUrl: string, path: string, query: object | undefined): URL {
  const relative = path.replace(/^\/+/, "");
  const url = new URL(relative, `${baseUrl}/`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === "string" || typeof value === "number") {
        url.searchParams.append(key, String(value));
      }
    }
  }
  return url;
}

function canRetryMethod(method: HttpMethod, idempotencyKey: string | undefined): boolean {
  if (method === "GET" || method === "PUT" || method === "DELETE") return true;
  return method === "POST" && idempotencyKey !== undefined;
}

function shouldRetryApiError(
  error: ChatPilotAPIError,
  method: HttpMethod,
  idempotencyKey: string | undefined,
): boolean {
  if (!canRetryMethod(method, idempotencyKey)) return false;
  if (error.status === 422) return false;
  if (error.status === 409) return error.code === "IDEMPOTENCY_REQUEST_IN_PROGRESS";
  return RETRYABLE_STATUS.has(error.status);
}

function isRetryableTransport(error: ChatPilotError): boolean {
  return error instanceof ChatPilotTimeoutError || error instanceof ChatPilotConnectionError;
}

function isAPIError(error: unknown): error is ChatPilotAPIError {
  return (
    typeof error === "object" &&
    error !== null &&
    "status" in error &&
    typeof (error as { status?: unknown }).status === "number" &&
    error instanceof ChatPilotError &&
    !(error instanceof ChatPilotConnectionError) &&
    !(error instanceof ChatPilotTimeoutError)
  );
}

function toTransportError(
  error: unknown,
  method: HttpMethod,
  path: string,
  apiKey: string,
): ChatPilotError {
  if (error instanceof ChatPilotTimeoutError || error instanceof ChatPilotConnectionError) {
    return error;
  }
  if (error instanceof ChatPilotError) return error;
  return new ChatPilotConnectionError(redact(`Request to ${method} ${path} failed.`, apiKey), {
    cause: error,
  });
}

async function readSuccess<T>(response: Response): Promise<T> {
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  if (text.length === 0) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch (cause) {
    throw createAPIError({
      status: response.status,
      message: "Response was not valid JSON.",
      body: text,
      headers: headersToRecord(response.headers),
      cause,
    });
  }
}

async function parseApiError(response: Response, apiKey: string): Promise<ChatPilotAPIError> {
  const text = await response.text();
  const body = parseBody(text);
  const extracted = extractMessage(body, `Request failed with status ${response.status}.`);
  const headers = headersToRecord(response.headers);
  return createAPIError({
    status: response.status,
    message: redact(extracted.message, apiKey),
    code: extracted.code,
    messages: extracted.messages,
    body,
    headers,
    retryAfter: parseRetryAfter(response.headers.get("retry-after")),
  });
}

function parseBody(text: string): unknown {
  if (text.length === 0) return undefined;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function extractMessage(
  body: unknown,
  fallback: string,
): { message: string; messages?: string[]; code?: string } {
  if (typeof body === "string" && body.trim().length > 0) return { message: body };
  if (!isRecord(body)) return { message: fallback };

  const code = typeof body.code === "string" && body.code.length > 0 ? body.code : undefined;
  const raw = body.message;
  if (Array.isArray(raw)) {
    const messages = raw.map((item) => String(item));
    const message = messages.join("; ");
    return { message: message.length > 0 ? message : fallback, messages, code };
  }
  if (typeof raw === "string" && raw.trim().length > 0) return { message: raw, code };
  if (typeof body.error === "string" && body.error.trim().length > 0) {
    return { message: body.error, code };
  }
  return { message: fallback, code };
}

function headersToRecord(headers: Headers): Record<string, string> {
  const output: Record<string, string> = {};
  headers.forEach((value, key) => {
    output[key.toLowerCase()] = value;
  });
  return output;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function redact(message: string, secret: string): string {
  if (!secret || !message.includes(secret)) return message;
  return message.split(secret).join("[redacted]");
}

function isNodeRuntime(): boolean {
  const versions = (globalThis as { process?: ProcessLike }).process?.versions;
  return typeof versions?.node === "string";
}

function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function resolveFetch(fetchImpl: FetchLike | undefined): FetchLike | undefined {
  if (fetchImpl) return fetchImpl;
  if (typeof globalThis.fetch !== "function") return undefined;
  // workerd's fetch throws "Illegal invocation" unless `this` is the global object.
  // Storing `globalThis.fetch` and calling it as an instance method changes the receiver.
  return (input, init) => globalThis.fetch(input, init);
}
