/**
 * Error returned by the ChatPilot API or raised by the SDK before a response exists.
 *
 * The API key is never included in `message`.
 */
export class ChatPilotError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** DNS, connection, reset, or another failure before a complete HTTP response. */
export class ChatPilotConnectionError extends ChatPilotError {}

/** The request exceeded `timeout` or was aborted by the SDK's timer. */
export class ChatPilotTimeoutError extends ChatPilotError {}

export interface APIErrorInit {
  status: number;
  message: string;
  code?: string | undefined;
  /** Present when the API returned `message` as an array of validation errors. */
  messages?: readonly string[] | undefined;
  /** Parsed response body. A string when the body was not JSON. */
  body: unknown;
  /** Lower-cased response headers. */
  headers: Record<string, string>;
  /**
   * Seconds from the `Retry-After` header, when the server sent one.
   * Delta-seconds are returned as-is. An HTTP-date is converted to seconds from now.
   */
  retryAfter?: number | undefined;
  cause?: unknown;
}

/**
 * The API responded with a non-2xx status.
 *
 * `message` joins a validation array with `"; "` and the original array is kept on `messages`.
 */
export class ChatPilotAPIError extends ChatPilotError {
  readonly status: number;
  readonly code: string | undefined;
  readonly messages: readonly string[] | undefined;
  readonly body: unknown;
  readonly headers: Record<string, string>;
  readonly retryAfter: number | undefined;

  constructor(init: APIErrorInit) {
    super(init.message, init.cause === undefined ? undefined : { cause: init.cause });
    this.status = init.status;
    this.code = init.code;
    this.messages = init.messages;
    this.body = init.body;
    this.headers = init.headers;
    this.retryAfter = init.retryAfter;
  }
}

/** HTTP 400. Validation, exhausted AI credit, or a business rule without its own status. */
export class BadRequestError extends ChatPilotAPIError {}

/** HTTP 401. The API key is missing, wrong, or revoked. */
export class AuthenticationError extends ChatPilotAPIError {}

/**
 * HTTP 403. The Page is inactive, AI is disabled, the plan or owner is not eligible,
 * or a catalog create exceeded the plan's slot limit.
 */
export class PermissionDeniedError extends ChatPilotAPIError {}

/** HTTP 404. The resource does not exist on the Page that owns this API key. */
export class NotFoundError extends ChatPilotAPIError {}

/** HTTP 409. Typically `IDEMPOTENCY_REQUEST_IN_PROGRESS`. */
export class ConflictError extends ChatPilotAPIError {}

/**
 * HTTP 422. The idempotency key was reused with a different request,
 * or the channel rejected the send. Retrying does not help.
 */
export class UnprocessableEntityError extends ChatPilotAPIError {}

/** HTTP 429. `retryAfter` is set when the response includes `Retry-After`. */
export class RateLimitError extends ChatPilotAPIError {}

/** HTTP 500 and above, including `CHANNEL_SEND_FAILED` (502). */
export class InternalServerError extends ChatPilotAPIError {}

const STATUS_CLASSES = {
  400: BadRequestError,
  401: AuthenticationError,
  403: PermissionDeniedError,
  404: NotFoundError,
  409: ConflictError,
  422: UnprocessableEntityError,
  429: RateLimitError,
} as const;

export function createAPIError(init: APIErrorInit): ChatPilotAPIError {
  if (init.status >= 500) return new InternalServerError(init);
  const ErrorClass = STATUS_CLASSES[init.status as keyof typeof STATUS_CLASSES];
  if (ErrorClass) return new ErrorClass(init);
  return new ChatPilotAPIError(init);
}
