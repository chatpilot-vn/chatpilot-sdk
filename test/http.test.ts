import { delay, http, HttpResponse } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HttpClient, computeRetryDelayMs, parseRetryAfter } from "../src/core/http.js";
import type { HttpClientOptions } from "../src/core/http.js";
import {
  AuthenticationError,
  BadRequestError,
  ChatPilotConnectionError,
  ChatPilotError,
  ChatPilotTimeoutError,
  ConflictError,
  InternalServerError,
  RateLimitError,
  UnprocessableEntityError,
} from "../src/core/errors.js";
import { VERSION } from "../src/version.js";
import { API_KEY, BASE_URL } from "./helpers.js";
import { server } from "./server.js";

const CONVERSATIONS = `${BASE_URL}/v1/conversations`;

function client(overrides: Partial<HttpClientOptions> = {}): HttpClient {
  return new HttpClient({
    timeout: 5_000,
    maxRetries: 0,
    sleep: async () => undefined,
    ...overrides,
    apiKey: API_KEY,
    baseUrl: overrides.baseUrl ?? BASE_URL,
  });
}

describe("computeRetryDelayMs", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("uses exponential backoff plus jitter when Retry-After is absent", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    expect(computeRetryDelayMs(0)).toBe(1_000);
    expect(computeRetryDelayMs(1)).toBe(2_000);
    vi.spyOn(Math, "random").mockReturnValue(0.999);
    expect(computeRetryDelayMs(0)).toBe(1_249);
  });

  it("honors Retry-After seconds and caps the wait at 60 seconds", () => {
    expect(computeRetryDelayMs(4, 2)).toBe(2_000);
    expect(computeRetryDelayMs(0, 120)).toBe(60_000);
    expect(computeRetryDelayMs(0, 0)).toBe(0);
  });
});

describe("parseRetryAfter", () => {
  it("reads delta seconds and http dates", () => {
    expect(parseRetryAfter("2")).toBe(2);
    expect(parseRetryAfter(null)).toBeUndefined();
    expect(parseRetryAfter("soon")).toBeUndefined();
    const target = Date.now() + 5_000;
    const parsed = parseRetryAfter(new Date(target).toUTCString());
    expect(parsed).toBeGreaterThanOrEqual(4);
    expect(parsed).toBeLessThanOrEqual(6);
  });
});

describe("HttpClient", () => {
  it("sends the API key, SDK header, and user agent, and keeps unknown response fields", async () => {
    let seen: Headers | undefined;
    server.use(
      http.get(CONVERSATIONS, ({ request }) => {
        seen = request.headers;
        return HttpResponse.json({
          conversations: [],
          total: 0,
          page: 1,
          limit: 20,
          totalPages: 0,
          counts: { api: 0 },
          extra: true,
        });
      }),
    );

    const result = await client().request<{ extra: boolean }>({
      method: "GET",
      path: "/v1/conversations",
    });

    expect(result.extra).toBe(true);
    expect(seen?.get("x-api-key")).toBe(API_KEY);
    expect(seen?.get("authorization")).toBeNull();
    expect(seen?.get("x-chatpilot-sdk")).toBe(`js/${VERSION}`);
    expect(seen?.get("user-agent")).toContain(`chatpilot-sdk/${VERSION}`);
    expect(seen?.get("accept")).toBe("application/json");
  });

  it("lets per-request headers override defaults but not the API key", async () => {
    let seen: Headers | undefined;
    server.use(
      http.get(CONVERSATIONS, ({ request }) => {
        seen = request.headers;
        return HttpResponse.json({ ok: true });
      }),
    );

    await client({ defaultHeaders: { "X-Shop": "default", "X-Trace": "from-default" } }).request({
      method: "GET",
      path: "/v1/conversations",
      options: { headers: { "X-Trace": "from-request", "X-API-Key": "override" } },
    });

    expect(seen?.get("x-shop")).toBe("default");
    expect(seen?.get("x-trace")).toBe("from-request");
    expect(seen?.get("x-api-key")).toBe(API_KEY);
  });

  it("joins validation messages and keeps the original array", async () => {
    server.use(
      http.post(`${BASE_URL}/v1/chat/messages`, () =>
        HttpResponse.json(
          {
            statusCode: 400,
            message: ["senderId should not be empty", "message must be a string"],
            error: "Bad Request",
          },
          { status: 400 },
        ),
      ),
    );

    const error = await client()
      .request({
        method: "POST",
        path: "/v1/chat/messages",
        body: { senderId: "" },
        idempotency: "off",
      })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(BadRequestError);
    expect(error).toMatchObject({
      message: "senderId should not be empty; message must be a string",
      messages: ["senderId should not be empty", "message must be a string"],
      status: 400,
    });
  });

  it("parses a channel error that has no statusCode", async () => {
    server.use(
      http.post(`${BASE_URL}/v1/conversations/:id/messages`, () =>
        HttpResponse.json(
          { code: "RECIPIENT_UNREACHABLE", message: "Khách không nhận tin." },
          { status: 422 },
        ),
      ),
    );

    await expect(
      client().request({
        method: "POST",
        path: "/v1/conversations/conv_1/messages",
        body: { content: "Xin chào" },
        idempotency: "off",
      }),
    ).rejects.toMatchObject({
      name: "UnprocessableEntityError",
      status: 422,
      code: "RECIPIENT_UNREACHABLE",
      message: "Khách không nhận tin.",
    });
    expect(UnprocessableEntityError).toBeTruthy();
  });

  it("redacts the API key from the error message", async () => {
    server.use(
      http.get(CONVERSATIONS, () =>
        HttpResponse.json(
          { statusCode: 401, message: `bad ${API_KEY}`, error: "Unauthorized" },
          { status: 401 },
        ),
      ),
    );

    const error = await client()
      .request({ method: "GET", path: "/v1/conversations" })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(AuthenticationError);
    if (!(error instanceof AuthenticationError)) throw error;
    expect(error.message).toBe("bad [redacted]");
    expect(error.message).not.toContain(API_KEY);
    expect(JSON.stringify(error.body)).toContain(API_KEY);
  });

  it("exposes Retry-After on a 429 and does not retry when maxRetries is 0", async () => {
    let calls = 0;
    server.use(
      http.get(CONVERSATIONS, () => {
        calls += 1;
        return HttpResponse.json(
          { statusCode: 429, message: "Too many requests", error: "Too Many Requests" },
          { status: 429, headers: { "Retry-After": "2" } },
        );
      }),
    );

    const error = await client()
      .request({ method: "GET", path: "/v1/conversations" })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(RateLimitError);
    if (!(error instanceof RateLimitError)) throw error;
    expect(error.retryAfter).toBe(2);
    expect(calls).toBe(1);
  });

  it("retries GET on 503 and stops on 500", async () => {
    const delays: number[] = [];
    let serviceUnavailable = 0;
    let internal = 0;
    server.use(
      http.get(`${BASE_URL}/v1/products`, () => {
        serviceUnavailable += 1;
        if (serviceUnavailable < 3) return new HttpResponse(null, { status: 503 });
        return HttpResponse.json([]);
      }),
      http.get(`${BASE_URL}/v1/faqs`, () => {
        internal += 1;
        return HttpResponse.json(
          { statusCode: 500, message: "nope", error: "Internal Server Error" },
          { status: 500 },
        );
      }),
    );

    const httpClient = client({
      maxRetries: 2,
      sleep: async (ms) => {
        delays.push(ms);
      },
    });
    vi.spyOn(Math, "random").mockReturnValue(0);

    await expect(httpClient.request({ method: "GET", path: "/v1/products" })).resolves.toEqual([]);
    expect(serviceUnavailable).toBe(3);
    expect(delays).toEqual([1_000, 2_000]);

    await expect(httpClient.request({ method: "GET", path: "/v1/faqs" })).rejects.toBeInstanceOf(
      InternalServerError,
    );
    expect(internal).toBe(1);
  });

  it("retries a POST only when an idempotency key is sent, and reuses that key", async () => {
    const keys: Array<string | null> = [];
    let calls = 0;
    server.use(
      http.post(`${BASE_URL}/v1/chat/messages`, ({ request }) => {
        calls += 1;
        keys.push(request.headers.get("idempotency-key"));
        if (calls === 1) return HttpResponse.error();
        return HttpResponse.json({ conversationId: "conv_1", messages: [] }, { status: 201 });
      }),
    );

    const httpClient = client({ maxRetries: 2, sleep: async () => undefined });
    const body = { senderId: "user_1", message: "Xin chào" };
    await expect(
      httpClient.request({ method: "POST", path: "/v1/chat/messages", body }),
    ).resolves.toMatchObject({ conversationId: "conv_1" });

    expect(calls).toBe(2);
    expect(keys[0]).toMatch(/^[0-9a-f-]{36}$/);
    expect(keys[1]).toBe(keys[0]);
  });

  it("does not retry a POST when idempotency is off", async () => {
    let calls = 0;
    server.use(
      http.post(`${BASE_URL}/v1/chat/messages`, () => {
        calls += 1;
        return HttpResponse.error();
      }),
    );

    await expect(
      client({ maxRetries: 2 }).request({
        method: "POST",
        path: "/v1/chat/messages",
        body: { senderId: "user_1", message: "Xin chào" },
        idempotency: "off",
      }),
    ).rejects.toBeInstanceOf(ChatPilotConnectionError);
    expect(calls).toBe(1);
  });

  it("retries 409 IDEMPOTENCY_REQUEST_IN_PROGRESS with the same key and does not retry 422 reuse", async () => {
    const keys: Array<string | null> = [];
    let conflictCalls = 0;
    server.use(
      http.post(`${BASE_URL}/v1/products`, ({ request }) => {
        conflictCalls += 1;
        keys.push(request.headers.get("idempotency-key"));
        if (conflictCalls === 1) {
          return HttpResponse.json(
            { code: "IDEMPOTENCY_REQUEST_IN_PROGRESS", message: "Still running" },
            { status: 409 },
          );
        }
        return HttpResponse.json({ id: "prod_1" }, { status: 201 });
      }),
      http.post(`${BASE_URL}/v1/services`, () =>
        HttpResponse.json(
          { code: "IDEMPOTENCY_KEY_REUSED", message: "Key already used" },
          { status: 422 },
        ),
      ),
    );

    const httpClient = client({ maxRetries: 2, sleep: async () => undefined });
    await expect(
      httpClient.request({ method: "POST", path: "/v1/products", body: { name: "Áo", price: 1 } }),
    ).resolves.toMatchObject({ id: "prod_1" });
    expect(conflictCalls).toBe(2);
    expect(keys[0]).toBe(keys[1]);

    await expect(
      httpClient.request({
        method: "POST",
        path: "/v1/services",
        body: { name: "Cắt tóc" },
        options: { headers: { "Idempotency-Key": "same-key" } },
      }),
    ).rejects.toBeInstanceOf(UnprocessableEntityError);
  });

  it("retries 502 CHANNEL_SEND_FAILED and keeps a caller-supplied key", async () => {
    const keys: Array<string | null> = [];
    let calls = 0;
    server.use(
      http.post(`${BASE_URL}/v1/conversations/:id/messages`, ({ request }) => {
        calls += 1;
        keys.push(request.headers.get("idempotency-key"));
        if (calls === 1) {
          return HttpResponse.json(
            { code: "CHANNEL_SEND_FAILED", message: "Facebook failed" },
            { status: 502 },
          );
        }
        return HttpResponse.json({ message: { id: "msg_1" } }, { status: 201 });
      }),
    );

    await expect(
      client({ maxRetries: 1, sleep: async () => undefined }).request({
        method: "POST",
        path: "/v1/conversations/conv_1/messages",
        body: { content: "Xin chào" },
        options: { headers: { "Idempotency-Key": "shop-send-1" } },
      }),
    ).resolves.toMatchObject({ message: { id: "msg_1" } });
    expect(keys).toEqual(["shop-send-1", "shop-send-1"]);
  });

  it("waits for Retry-After before retrying a 429", async () => {
    const delays: number[] = [];
    let calls = 0;
    server.use(
      http.get(CONVERSATIONS, () => {
        calls += 1;
        if (calls === 1) {
          return HttpResponse.json(
            { message: "slow down" },
            { status: 429, headers: { "Retry-After": "3" } },
          );
        }
        return HttpResponse.json({ conversations: [] });
      }),
    );

    await client({
      maxRetries: 1,
      sleep: async (ms) => {
        delays.push(ms);
      },
    }).request({ method: "GET", path: "/v1/conversations" });

    expect(delays).toEqual([3_000]);
  });

  it("retries a timeout and surfaces ChatPilotTimeoutError when retries are exhausted", async () => {
    let calls = 0;
    server.use(
      http.get(CONVERSATIONS, async () => {
        calls += 1;
        await delay(300);
        return HttpResponse.json({ conversations: [] });
      }),
    );

    await expect(
      client({ timeout: 40, maxRetries: 1, sleep: async () => undefined }).request({
        method: "GET",
        path: "/v1/conversations",
      }),
    ).rejects.toBeInstanceOf(ChatPilotTimeoutError);
    expect(calls).toBe(2);
  });

  it("does not retry a caller abort", async () => {
    let calls = 0;
    server.use(
      http.get(CONVERSATIONS, async () => {
        calls += 1;
        await delay(200);
        return HttpResponse.json({ conversations: [] });
      }),
    );
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);

    const error = await client({ maxRetries: 3, timeout: 5_000 })
      .request({ method: "GET", path: "/v1/conversations", options: { signal: controller.signal } })
      .catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ChatPilotConnectionError);
    expect(error).not.toBeInstanceOf(ChatPilotTimeoutError);
    expect(calls).toBe(1);
  });

  it("rejects an invalid idempotency key before sending", async () => {
    let calls = 0;
    server.use(
      http.post(`${BASE_URL}/v1/faqs`, () => {
        calls += 1;
        return HttpResponse.json({ id: "faq_1" });
      }),
    );

    await expect(
      client().request({
        method: "POST",
        path: "/v1/faqs",
        body: { question: "Q", answer: "A" },
        options: { headers: { "Idempotency-Key": "bad\nkey" } },
      }),
    ).rejects.toBeInstanceOf(ChatPilotError);
    expect(calls).toBe(0);
  });

  it("rejects a credentialed or relative base URL", () => {
    expect(() => client({ baseUrl: "https://user:pass@api.chatpilot.vn" })).toThrow(ChatPilotError);
    expect(() => client({ baseUrl: "/relative" })).toThrow(ChatPilotError);
    expect(client({ baseUrl: "https://api.chatpilot.vn/" }).baseUrl).toBe(
      "https://api.chatpilot.vn",
    );
  });

  it("maps conflict responses to ConflictError", async () => {
    server.use(
      http.post(`${BASE_URL}/v1/products`, () =>
        HttpResponse.json(
          { code: "IDEMPOTENCY_REQUEST_IN_PROGRESS", message: "busy" },
          { status: 409 },
        ),
      ),
    );
    await expect(
      client().request({
        method: "POST",
        path: "/v1/products",
        body: { name: "Áo" },
        idempotency: "off",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
