import { assertServerRuntime } from "../runtime/environment.js";
import { getWebCrypto } from "../runtime/crypto.js";
import type {
  WebhookEvent,
  WebhookMessageReceivedEvent,
  WebhookMessageSentEvent,
  WebhookOrderCreatedEvent,
  WebhookUnknownEvent,
} from "../types.js";

const DEFAULT_TOLERANCE_SECONDS = 300;
const SIGNATURE_PATTERN = /^t=(\d{1,15}),v1=([a-f0-9]+)$/i;

export class WebhookSignatureError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "WebhookSignatureError";
  }
}

export interface VerifyWebhookSignatureOptions {
  /** Raw request body. Do not re-serialize a parsed object. */
  payload: string | Uint8Array;
  /** Value of `X-ChatPilot-Signature` (`t=<unix>,v1=<hex>`). */
  signature: string | null | undefined;
  secret: string;
  /**
   * Seconds of clock skew allowed. Defaults to 300.
   * The signature is rejected when `|now - t|` is greater than this value.
   */
  tolerance?: number;
  /** Current unix time in seconds. Defaults to `Date.now()`. Intended for tests. */
  now?: number;
}

type SignatureReason = "ok" | "missing" | "malformed" | "expired" | "mismatch";

const FAILURE_MESSAGE: Record<Exclude<SignatureReason, "ok">, string> = {
  missing: "Missing X-ChatPilot-Signature header.",
  malformed: "Malformed X-ChatPilot-Signature header.",
  expired: "Webhook timestamp is outside the allowed tolerance.",
  mismatch: "Webhook signature does not match.",
};

/**
 * Verify `X-ChatPilot-Signature` with HMAC-SHA256 over `t + "." + rawBody`.
 * Comparison uses `crypto.subtle.verify`. The hex digest is case-insensitive.
 * Returns `false` when the header is missing, malformed, expired, or does not match.
 */
export async function verifyWebhookSignature(
  options: VerifyWebhookSignatureOptions,
): Promise<boolean> {
  const result = await checkSignature(options);
  return result === "ok";
}

/**
 * Verify the signature, then parse the event.
 * Throws {@link WebhookSignatureError} when the signature is missing, invalid, or expired,
 * or when the body is not a JSON envelope with string `id`, `event`, and `timestamp`.
 * Unknown event names are returned and do not throw.
 */
export async function constructWebhookEvent(
  options: VerifyWebhookSignatureOptions,
): Promise<WebhookEvent> {
  const result = await checkSignature(options);
  if (result !== "ok") throw new WebhookSignatureError(FAILURE_MESSAGE[result]);
  return parseWebhookEvent(decodePayload(options.payload));
}

export function isMessageReceivedEvent(event: WebhookEvent): event is WebhookMessageReceivedEvent {
  return event.event === "message.received";
}

export function isMessageSentEvent(event: WebhookEvent): event is WebhookMessageSentEvent {
  return event.event === "message.sent";
}

export function isOrderCreatedEvent(event: WebhookEvent): event is WebhookOrderCreatedEvent {
  return event.event === "order.created";
}

export function isUnknownWebhookEvent(event: WebhookEvent): event is WebhookUnknownEvent {
  return (
    event.event !== "message.received" &&
    event.event !== "message.sent" &&
    event.event !== "order.created"
  );
}

async function checkSignature(options: VerifyWebhookSignatureOptions): Promise<SignatureReason> {
  assertServerRuntime();
  const tolerance = options.tolerance ?? DEFAULT_TOLERANCE_SECONDS;
  if (!Number.isFinite(tolerance) || tolerance < 0) {
    throw new WebhookSignatureError("tolerance must be a non-negative number of seconds.");
  }

  const header = options.signature?.trim() ?? "";
  if (header.length === 0) return "missing";
  const match = SIGNATURE_PATTERN.exec(header);
  const timestamp = match?.[1];
  const receivedHex = match?.[2];
  if (!timestamp || !receivedHex) return "malformed";

  const sentAt = Number(timestamp);
  const now = options.now ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - sentAt) > tolerance) return "expired";

  const received = hexToBytes(receivedHex);
  if (!received || received.byteLength !== 32) return "mismatch";

  const crypto = await getWebCrypto();
  const key = await crypto.subtle.importKey(
    "raw",
    bytesToArrayBuffer(new TextEncoder().encode(options.secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    bytesToArrayBuffer(received),
    bytesToArrayBuffer(signedBytes(timestamp, options.payload)),
  );
  return valid ? "ok" : "mismatch";
}

function signedBytes(timestamp: string, payload: string | Uint8Array): Uint8Array {
  const prefix = new TextEncoder().encode(`${timestamp}.`);
  const body = typeof payload === "string" ? new TextEncoder().encode(payload) : payload;
  const output = new Uint8Array(prefix.byteLength + body.byteLength);
  output.set(prefix, 0);
  output.set(body, prefix.byteLength);
  return output;
}

function decodePayload(payload: string | Uint8Array): string {
  if (typeof payload === "string") return payload;
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(payload);
  } catch (cause) {
    throw new WebhookSignatureError("Webhook payload is not valid UTF-8.", { cause });
  }
}

function parseWebhookEvent(payload: string): WebhookEvent {
  let parsed: unknown;
  try {
    parsed = JSON.parse(payload) as unknown;
  } catch (cause) {
    throw new WebhookSignatureError("Webhook payload is not valid JSON.", { cause });
  }
  if (
    !isRecord(parsed) ||
    typeof parsed.id !== "string" ||
    typeof parsed.event !== "string" ||
    typeof parsed.timestamp !== "string"
  ) {
    throw new WebhookSignatureError(
      "Webhook payload must include string id, event, and timestamp fields.",
    );
  }
  return parsed as unknown as WebhookEvent;
}

function hexToBytes(hex: string): Uint8Array | undefined {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) return undefined;
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    const byte = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
    if (Number.isNaN(byte)) return undefined;
    bytes[index] = byte;
  }
  return bytes;
}

function bytesToArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
