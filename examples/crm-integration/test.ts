import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import ChatPilot from "@chatpilot/sdk";
import { constructWebhookEvent } from "@chatpilot/sdk/webhooks";
import { MemoryCrm } from "./crm.ts";
import { MemoryEventStore } from "./store.ts";
import { backfillCustomers, handleCrmWebhook } from "./sync.ts";

const secret = "test-webhook-secret";

function sign(body: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const digest = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

test("maps an order, sends one confirmation, and ignores the redelivery", async () => {
  const calls: { path: string; idempotency?: string; body?: unknown }[] = [];
  const client = new ChatPilot({
    apiKey: "test-key",
    baseUrl: "https://api.chatpilot.test",
    maxRetries: 0,
    fetch: async (input, init) => {
      const url = new URL(String(input));
      const headers = new Headers(init?.headers);
      calls.push({
        path: url.pathname,
        idempotency: headers.get("idempotency-key") ?? undefined,
        body: init?.body ? JSON.parse(String(init.body)) : undefined,
      });
      return Response.json({
        message: {
          id: "msg_1",
          conversationId: "conv_1",
          source: "api",
          senderId: "user_1",
          role: "assistant",
          content: "ok",
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      });
    },
  });
  const crm = new MemoryCrm();
  const store = new MemoryEventStore();
  const payload = JSON.stringify({
    id: "evt_order",
    event: "order.created",
    timestamp: "2026-01-01T00:00:00.000Z",
    data: {
      conversationId: "conv_1",
      bookingId: "book_1",
      type: "product",
      itemId: "prod_1",
      itemName: "Ao thun",
      senderId: "user_1",
      customerName: "An",
      customerPhone: "0900000000",
      quantity: 1,
      status: "new",
      createdAt: "2026-01-01T00:00:00.000Z",
    },
  });
  const first = await handleCrmWebhook({
    payload,
    signature: sign(payload),
    secret,
    client,
    crm,
    store,
    constructEvent: constructWebhookEvent,
  });
  const second = await handleCrmWebhook({
    payload,
    signature: sign(payload),
    secret,
    client,
    crm,
    store,
    constructEvent: constructWebhookEvent,
  });

  assert.equal(first.status, 200);
  assert.equal(first.body.duplicate, false);
  assert.equal(second.body.duplicate, true);
  assert.equal(crm.contacts.get("user_1")?.phone, "0900000000");
  assert.equal(calls.length, 1);
  assert.equal(calls[0]?.path, "/v1/conversations/conv_1/messages");
  assert.equal(calls[0]?.idempotency, "order-evt_order");
  assert.deepEqual(calls[0]?.body, { content: "Shop đã nhận đơn Ao thun." });
});

test("backfill copies customer fields and a bad signature does not", async () => {
  const client = new ChatPilot({
    apiKey: "test-key",
    baseUrl: "https://api.chatpilot.test",
    maxRetries: 0,
    fetch: async (input) => {
      const url = new URL(String(input));
      assert.equal(url.pathname, "/v1/customers");
      return Response.json({
        customers: [
          {
            id: "cus_1",
            senderId: "user_9",
            source: "zalo",
            name: "An",
            phone: "0911111111",
            totalBookings: 0,
            totalCompletedBookings: 0,
            firstContactAt: "2026-01-01T00:00:00.000Z",
            lastContactAt: "2026-01-01T00:00:00.000Z",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
          },
        ],
        total: 1,
        page: 1,
        limit: 20,
        totalPages: 1,
      });
    },
  });
  const crm = new MemoryCrm();
  assert.equal(await backfillCustomers(client, crm), 1);
  assert.equal(crm.contacts.get("user_9")?.source, "zalo");

  const rejected = await handleCrmWebhook({
    payload: "{}",
    signature: null,
    secret,
    client,
    crm,
    store: new MemoryEventStore(),
    constructEvent: constructWebhookEvent,
  });
  assert.equal(rejected.status, 400);
  assert.equal(crm.contacts.size, 1);
});
