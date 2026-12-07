import { http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { ChatPilot } from "../src/client.js";
import { ChatPilotError } from "../src/core/errors.js";
import {
  DEFAULT_BASE_URL,
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
} from "../src/core/constants.js";
import { API_KEY, BASE_URL, createClient } from "./helpers.js";
import { server } from "./server.js";

const ORIGINAL_KEY = process.env.CHATPILOT_API_KEY;

afterEach(() => {
  if (ORIGINAL_KEY === undefined) delete process.env.CHATPILOT_API_KEY;
  else process.env.CHATPILOT_API_KEY = ORIGINAL_KEY;
});

describe("ChatPilot", () => {
  it("refuses to run in a browser", () => {
    Object.defineProperty(globalThis, "window", { value: {}, configurable: true });
    Object.defineProperty(globalThis, "document", { value: {}, configurable: true });
    try {
      expect(() => new ChatPilot({ apiKey: API_KEY })).toThrow(/server-only/);
    } finally {
      Reflect.deleteProperty(globalThis, "window");
      Reflect.deleteProperty(globalThis, "document");
    }
  });

  it("requires an API key and does not echo a supplied empty key", () => {
    delete process.env.CHATPILOT_API_KEY;
    expect(() => new ChatPilot()).toThrow(ChatPilotError);
    expect(() => new ChatPilot()).toThrow(/CHATPILOT_API_KEY/);
    expect(() => new ChatPilot({ apiKey: "   " })).toThrow(ChatPilotError);
  });

  it("reads CHATPILOT_API_KEY and lets an explicit key win", async () => {
    process.env.CHATPILOT_API_KEY = "from-env";
    let header: string | null = null;
    server.use(
      http.get(`${BASE_URL}/v1/products`, ({ request }) => {
        header = request.headers.get("x-api-key");
        return HttpResponse.json([]);
      }),
    );

    const fromEnv = new ChatPilot({ baseUrl: BASE_URL, maxRetries: 0 });
    await fromEnv.products.list();
    expect(header).toBe("from-env");

    const explicit = new ChatPilot({ apiKey: API_KEY, baseUrl: BASE_URL, maxRetries: 0 });
    await explicit.products.list();
    expect(header).toBe(API_KEY);
  });

  it("uses the documented production origin and retry defaults", () => {
    expect(DEFAULT_BASE_URL).toBe("https://api.chatpilot.vn");
    expect(DEFAULT_TIMEOUT_MS).toBe(60_000);
    expect(DEFAULT_MAX_RETRIES).toBe(2);
    expect(createClient()).toBeInstanceOf(ChatPilot);
  });

  it("honors a per-request maxRetries override", async () => {
    let calls = 0;
    server.use(
      http.get(`${BASE_URL}/v1/products`, () => {
        calls += 1;
        if (calls < 2) return new HttpResponse(null, { status: 503 });
        return HttpResponse.json([]);
      }),
    );

    await expect(createClient({ maxRetries: 0 }).products.list({ maxRetries: 1 })).resolves.toEqual(
      [],
    );
    expect(calls).toBe(2);
  });

  it("calls the default fetch with the global receiver", async () => {
    const original = globalThis.fetch;
    let seenUrl = "";
    globalThis.fetch = function (this: unknown, input: RequestInfo | URL) {
      if (this !== globalThis) throw new TypeError("Illegal invocation");
      seenUrl = input instanceof URL ? input.href : String(input);
      return Promise.resolve(
        Response.json({
          conversationId: "conv_1",
          messages: [{ role: "assistant", content: "ok" }],
        }),
      );
    } as typeof fetch;
    try {
      const reply = await new ChatPilot({
        apiKey: API_KEY,
        baseUrl: BASE_URL,
        maxRetries: 0,
      }).chat.send({ senderId: "user_1", message: "hello" });
      expect(reply.conversationId).toBe("conv_1");
      expect(seenUrl).toBe(`${BASE_URL}/v1/chat/messages`);
    } finally {
      globalThis.fetch = original;
    }
  });
});
