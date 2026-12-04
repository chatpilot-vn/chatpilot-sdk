import assert from "node:assert/strict";
import { test } from "node:test";
import ChatPilot from "@chatpilot/sdk";
import { handleChat } from "./lib/handle-chat";
import { readSenderId, senderCookie } from "./lib/session";

test("keeps the sender id in an httpOnly cookie and rejects a bad value", () => {
  assert.equal(readSenderId(null), undefined);
  assert.equal(readSenderId("chatpilot_sender=user_123; theme=light"), "user_123");
  assert.equal(readSenderId("chatpilot_sender=javascript:alert(1)"), undefined);
  const cookie = senderCookie("user_123", true);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
  assert.doesNotMatch(cookie, /NEXT_PUBLIC/);
});

test("returns assistant text and a safe error", async () => {
  const ok = new ChatPilot({
    apiKey: "test-key",
    baseUrl: "https://api.chatpilot.test",
    maxRetries: 0,
    fetch: async () =>
      Response.json({
        conversationId: "conv_1",
        messages: [{ role: "assistant", content: "Còn size M." }],
      }),
  });
  const reply = await handleChat({
    message: "Shop còn size M không?",
    senderId: "user_123",
    client: ok,
  });
  assert.equal(reply.status, 200);
  assert.equal(reply.body.messages?.[0]?.content, "Còn size M.");

  const limited = new ChatPilot({
    apiKey: "test-key",
    baseUrl: "https://api.chatpilot.test",
    maxRetries: 0,
    fetch: async () => new Response(JSON.stringify({ message: "slow" }), { status: 429 }),
  });
  const blocked = await handleChat({ message: "Xin chào", senderId: "user_123", client: limited });
  assert.equal(blocked.status, 429);
  assert.equal(blocked.body.error, "Too many requests. Try again shortly.");
  assert.equal(JSON.stringify(blocked.body).includes("slow"), false);
});
