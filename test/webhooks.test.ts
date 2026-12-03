import { execFileSync } from "node:child_process";
import { describe, expect, expectTypeOf, it } from "vitest";
import { getWebCrypto } from "../src/runtime/crypto.js";
import {
  WebhookSignatureError,
  constructWebhookEvent,
  isMessageReceivedEvent,
  isOrderCreatedEvent,
  isUnknownWebhookEvent,
  verifyWebhookSignature,
} from "../src/webhooks/index.js";
import type { WebhookEvent } from "../src/types.js";

const SECRET = "whsec_test";
const BODY = '{"event":"message.received","timestamp":"2026-01-01T00:00:00.000Z","data":{}}';
const TIMESTAMP = 1_767_225_600;
const V1 = "5f560faf415109e250467b7743dc5a157932fdd57c184378c5fc3be245e031fb";
const LEGACY = "8710c7da160a506f77eac15b0e6ee7551c076bb63f0cc013ab89535fb47d66b7";
const HEADER = `t=${TIMESTAMP},v1=${V1}`;

async function hmacHex(key: string, data: string): Promise<string> {
  const crypto = await getWebCrypto();
  const imported = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(key),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", imported, new TextEncoder().encode(data));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

describe("webhook signatures", () => {
  it("refuses to verify in a browser", async () => {
    Object.defineProperty(globalThis, "window", { value: {}, configurable: true });
    Object.defineProperty(globalThis, "document", { value: {}, configurable: true });
    try {
      await expect(
        verifyWebhookSignature({ payload: BODY, signature: HEADER, secret: SECRET }),
      ).rejects.toThrow(/server-only/);
    } finally {
      Reflect.deleteProperty(globalThis, "window");
      Reflect.deleteProperty(globalThis, "document");
    }
  });

  it("matches the published v1 and legacy test vectors", async () => {
    expect(await hmacHex(SECRET, `${TIMESTAMP}.${BODY}`)).toBe(V1);
    expect(await hmacHex(SECRET, BODY)).toBe(LEGACY);

    await expect(
      verifyWebhookSignature({
        payload: BODY,
        signature: HEADER,
        secret: SECRET,
        now: TIMESTAMP,
      }),
    ).resolves.toBe(true);
    await expect(
      verifyWebhookSignature({
        payload: BODY,
        signature: `t=${TIMESTAMP},v1=${V1.toUpperCase()}`,
        secret: SECRET,
        now: TIMESTAMP,
      }),
    ).resolves.toBe(true);
  });

  it("accepts the raw body as bytes and rejects a re-serialized payload", async () => {
    const bytes = new TextEncoder().encode(BODY);
    await expect(
      verifyWebhookSignature({ payload: bytes, signature: HEADER, secret: SECRET, now: TIMESTAMP }),
    ).resolves.toBe(true);

    const reparsed = JSON.stringify(JSON.parse(BODY));
    await expect(
      verifyWebhookSignature({
        payload: reparsed === BODY ? `${BODY} ` : reparsed,
        signature: HEADER,
        secret: SECRET,
        now: TIMESTAMP,
      }),
    ).resolves.toBe(false);
  });

  it("rejects a missing, malformed, expired, or mismatched signature", async () => {
    await expect(
      verifyWebhookSignature({
        payload: BODY,
        signature: undefined,
        secret: SECRET,
        now: TIMESTAMP,
      }),
    ).resolves.toBe(false);
    await expect(
      verifyWebhookSignature({
        payload: BODY,
        signature: "sha256=abc",
        secret: SECRET,
        now: TIMESTAMP,
      }),
    ).resolves.toBe(false);
    await expect(
      verifyWebhookSignature({
        payload: BODY,
        signature: HEADER,
        secret: SECRET,
        now: TIMESTAMP + 301,
      }),
    ).resolves.toBe(false);
    await expect(
      verifyWebhookSignature({
        payload: BODY,
        signature: HEADER,
        secret: SECRET,
        now: TIMESTAMP - 301,
      }),
    ).resolves.toBe(false);
    await expect(
      verifyWebhookSignature({
        payload: BODY,
        signature: HEADER,
        secret: SECRET,
        tolerance: 300,
        now: TIMESTAMP + 300,
      }),
    ).resolves.toBe(true);
    await expect(
      verifyWebhookSignature({ payload: BODY, signature: HEADER, secret: "other", now: TIMESTAMP }),
    ).resolves.toBe(false);
  });

  it("constructs a known event and keeps an unknown event", async () => {
    const payload = JSON.stringify({
      id: "evt_1",
      event: "message.received",
      timestamp: "2026-01-01T00:00:00.000Z",
      data: {
        conversationId: "conv_1",
        senderId: "user_1",
        source: "facebook",
        role: "user",
        content: "Xin chào",
      },
      extra: "keep",
    });
    const signature = `t=${TIMESTAMP},v1=${await hmacHex(SECRET, `${TIMESTAMP}.${payload}`)}`;
    const event = await constructWebhookEvent({
      payload,
      signature,
      secret: SECRET,
      now: TIMESTAMP,
    });

    expect(event).toMatchObject({ id: "evt_1", event: "message.received", extra: "keep" });
    expect(isMessageReceivedEvent(event)).toBe(true);
    if (isMessageReceivedEvent(event)) {
      expect(event.data.role).toBe("user");
      expectTypeOf(event.data.role).toEqualTypeOf<"user">();
    }

    const unknownPayload = JSON.stringify({
      id: "evt_2",
      event: "booking.updated",
      timestamp: "2026-01-01T00:00:00.000Z",
      data: { bookingId: "book_1" },
    });
    const unknownSignature = `t=${TIMESTAMP},v1=${await hmacHex(SECRET, `${TIMESTAMP}.${unknownPayload}`)}`;
    const unknown = await constructWebhookEvent({
      payload: unknownPayload,
      signature: unknownSignature,
      secret: SECRET,
      now: TIMESTAMP,
    });
    expect(isUnknownWebhookEvent(unknown)).toBe(true);
    expect(isOrderCreatedEvent(unknown)).toBe(false);
    if (isUnknownWebhookEvent(unknown)) expect(unknown.data).toEqual({ bookingId: "book_1" });
  });

  it("throws WebhookSignatureError for a bad signature or a bad envelope", async () => {
    await expect(
      constructWebhookEvent({ payload: BODY, signature: "nope", secret: SECRET, now: TIMESTAMP }),
    ).rejects.toBeInstanceOf(WebhookSignatureError);

    const unsigned = JSON.stringify({ hello: "world" });
    const signature = `t=${TIMESTAMP},v1=${await hmacHex(SECRET, `${TIMESTAMP}.${unsigned}`)}`;
    await expect(
      constructWebhookEvent({ payload: unsigned, signature, secret: SECRET, now: TIMESTAMP }),
    ).rejects.toThrow(/id, event, and timestamp/);
  });

  it("falls back to node:crypto outside the test VM", () => {
    const stdout = execFileSync("npx", ["tsx", "scripts/check-crypto-fallback.ts"], {
      encoding: "utf8",
    });
    expect(stdout).toContain("fallback-ok");
  });

  it("narrows webhook events through the guards", () => {
    const event = {
      id: "evt_1",
      event: "order.created",
      timestamp: "2026-01-01T00:00:00.000Z",
      data: {
        bookingId: "book_1",
        type: "product",
        itemId: "prod_1",
        itemName: "Áo",
        senderId: "user_1",
        quantity: 1,
        status: "pending",
        createdAt: "2026-01-01T00:00:00.000Z",
      },
    } satisfies WebhookEvent;
    expect(isOrderCreatedEvent(event)).toBe(true);
  });
});
