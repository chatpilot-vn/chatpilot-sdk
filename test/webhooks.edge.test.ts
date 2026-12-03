// @vitest-environment edge-runtime
import { describe, expect, it } from "vitest";
import { constructWebhookEvent, verifyWebhookSignature } from "../src/webhooks/index.js";

const SECRET = "whsec_test";
const BODY = '{"event":"message.received","timestamp":"2026-01-01T00:00:00.000Z","data":{}}';
const TIMESTAMP = 1_767_225_600;
const HEADER = "t=1767225600,v1=5f560faf415109e250467b7743dc5a157932fdd57c184378c5fc3be245e031fb";

describe("webhook signatures on the edge runtime", () => {
  it("verifies the published vector with Web Crypto", async () => {
    expect(typeof crypto.subtle.verify).toBe("function");
    await expect(
      verifyWebhookSignature({
        payload: BODY,
        signature: HEADER,
        secret: SECRET,
        now: TIMESTAMP,
      }),
    ).resolves.toBe(true);

    const payload = JSON.stringify({
      id: "evt_edge",
      event: "message.sent",
      timestamp: "2026-01-01T00:00:00.000Z",
      data: { role: "assistant", content: "ok" },
    });
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const signed = await crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(`${TIMESTAMP}.${payload}`),
    );
    const hex = [...new Uint8Array(signed)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    const event = await constructWebhookEvent({
      payload: new TextEncoder().encode(payload),
      signature: `t=${TIMESTAMP},v1=${hex}`,
      secret: SECRET,
      now: TIMESTAMP,
    });
    expect(event.event).toBe("message.sent");
  });
});
