import { createHmac } from "node:crypto";
import type { Server } from "node:http";
import assert from "node:assert/strict";
import { test } from "node:test";
import type { WebhookEvent } from "@chatpilot/sdk";
import { createApp } from "./server.ts";

const secret = "test-webhook-secret";

function sign(body: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const digest = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

function corrupt(signature: string): string {
  const last = signature.endsWith("0") ? "1" : "0";
  return signature.slice(0, -1) + last;
}

function envelope(event: string, id: string, data: unknown): string {
  return JSON.stringify({
    id,
    event,
    timestamp: "2026-01-01T00:00:00.000Z",
    data,
  });
}

async function withApp(
  run: (
    post: (body: string, signature: string) => Promise<Response>,
    logs: string[],
    handled: WebhookEvent[],
  ) => Promise<void>,
): Promise<void> {
  const logs: string[] = [];
  const handled: WebhookEvent[] = [];
  const server: Server = await new Promise((resolve) => {
    const listening = createApp({
      webhookSecret: secret,
      log: (line) => logs.push(line),
      onEvent: (event) => handled.push(event),
    }).listen(0, () => resolve(listening));
  });
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Expected a TCP port.");
  const url = `http://127.0.0.1:${address.port}/webhooks/chatpilot`;
  try {
    await run(
      (body, signature) =>
        fetch(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-chatpilot-signature": signature,
          },
          body,
        }),
      logs,
      handled,
    );
  } finally {
    server.close();
  }
}

test("accepts a signed message, rejects a bad signature, and dedupes", async () => {
  await withApp(async (post, logs, handled) => {
    const body = envelope("message.received", "evt_message", {
      conversationId: "conv_demo",
      senderId: "user_demo",
      source: "api",
      role: "user",
      content: "Xin chào",
    });
    const accepted = await post(body, sign(body));
    const duplicate = await post(body, sign(body));
    const rejected = await post(body, corrupt(sign(body)));
    await new Promise((resolve) => setImmediate(resolve));

    assert.equal(accepted.status, 200);
    assert.equal((await accepted.json()).duplicate, false);
    assert.equal(duplicate.status, 200);
    assert.equal((await duplicate.json()).duplicate, true);
    assert.equal(rejected.status, 400);
    assert.equal(handled.length, 1);
    assert.equal(
      logs.some((line) => line.includes("Xin chào")),
      false,
    );
    assert.equal(
      logs.some((line) => line.includes(secret)),
      false,
    );
  });
});

test("logs an order id without the customer phone", async () => {
  await withApp(async (post, logs) => {
    const body = envelope("order.created", "evt_order", {
      bookingId: "book_1",
      type: "product",
      itemId: "prod_1",
      itemName: "Ao thun",
      senderId: "user_demo",
      customerPhone: "0900000000",
      quantity: 1,
      status: "new",
      createdAt: "2026-01-01T00:00:00.000Z",
    });
    const response = await post(body, sign(body));
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(response.status, 200);
    assert.equal(logs.includes("event=order.created id=evt_order booking=book_1"), true);
    assert.equal(
      logs.some((line) => line.includes("0900000000")),
      false,
    );
  });
});
