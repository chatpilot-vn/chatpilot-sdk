import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { handleRequest, type Env } from "./src/index.ts";

const env: Env = {
  CHATPILOT_API_KEY: "test-key",
  CHATPILOT_WEBHOOK_SECRET: "test-webhook-secret",
  CHATPILOT_BASE_URL: "https://api.chatpilot.test",
};

function sign(body: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const digest = createHmac("sha256", env.CHATPILOT_WEBHOOK_SECRET)
    .update(`${timestamp}.${body}`)
    .digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

test("verifies a webhook on the worker fetch handler", async () => {
  const payload = JSON.stringify({
    id: "evt_worker",
    event: "message.received",
    timestamp: "2026-01-01T00:00:00.000Z",
    data: {
      conversationId: "conv_1",
      senderId: "user_1",
      source: "web",
      role: "user",
      content: "hello",
    },
  });
  const accepted = await handleRequest(
    new Request("https://worker.test/webhooks/chatpilot", {
      method: "POST",
      headers: { "x-chatpilot-signature": sign(payload) },
      body: payload,
    }),
    env,
  );
  const rejected = await handleRequest(
    new Request("https://worker.test/webhooks/chatpilot", {
      method: "POST",
      headers: { "x-chatpilot-signature": "t=1,v1=abcd" },
      body: payload,
    }),
    env,
  );
  assert.equal(accepted.status, 200);
  assert.equal(((await accepted.json()) as { id: string }).id, "evt_worker");
  assert.equal(rejected.status, 400);
});

test("sends chat with the injected fetch and hides upstream errors", async () => {
  let seenKey = "";
  const ok = await handleRequest(
    new Request("https://worker.test/api/chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ senderId: "user_1", message: "Xin chào" }),
    }),
    env,
    async (_input, init) => {
      seenKey = new Headers(init?.headers).get("x-api-key") ?? "";
      return Response.json({
        conversationId: "conv_1",
        messages: [{ role: "assistant", content: "Chào bạn" }],
      });
    },
  );
  assert.equal(ok.status, 200);
  assert.equal(seenKey, "test-key");

  const down = await handleRequest(
    new Request("https://worker.test/api/chat", {
      method: "POST",
      body: JSON.stringify({ senderId: "user_1", message: "Xin chào" }),
    }),
    env,
    async () => new Response(JSON.stringify({ message: "no" }), { status: 401 }),
  );
  assert.equal(down.status, 502);
  assert.equal(((await down.json()) as { error: string }).error, "Chat is unavailable.");
});

test("sends chat through global fetch with the worker receiver", async () => {
  const original = globalThis.fetch;
  let seenUrl = "";
  globalThis.fetch = function (this: unknown, input: RequestInfo | URL, init?: RequestInit) {
    if (this !== globalThis) throw new TypeError("Illegal invocation");
    seenUrl = input instanceof URL ? input.href : String(input);
    assert.equal(new Headers(init?.headers).get("x-api-key"), "test-key");
    return Promise.resolve(
      Response.json({
        conversationId: "conv_1",
        messages: [{ role: "assistant", content: "Chào bạn" }],
      }),
    );
  } as typeof fetch;
  try {
    const response = await handleRequest(
      new Request("https://worker.test/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ senderId: "user_1", message: "Xin chào" }),
      }),
      env,
    );
    assert.equal(response.status, 200);
    assert.equal(((await response.json()) as { conversationId: string }).conversationId, "conv_1");
    assert.equal(seenUrl, "https://api.chatpilot.test/v1/chat/messages");
  } finally {
    globalThis.fetch = original;
  }
});
