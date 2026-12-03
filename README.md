# @chatpilot/sdk

Official TypeScript SDK for the [ChatPilot External API](https://chatpilot.vn/docs/api-integration) and webhooks.

The client runs on a server. An API key is a secret scoped to one Page (one shop or fanpage), so methods do not take a `pageId`. There are no runtime dependencies: the SDK uses `fetch` and Web Crypto.

Source and issues: [github.com/chatpilot-vn/chatpilot-sdk](https://github.com/chatpilot-vn/chatpilot-sdk).

```bash
npm install @chatpilot/sdk
```

Node.js 18 or newer, Bun, Deno, and edge runtimes (Cloudflare Workers, Vercel Edge) are supported. Do not import this package from a browser. Constructing the client, or verifying a webhook, throws if both `window` and `document` exist. The package does not set `"browser": null`, because Cloudflare Workers also matches that export condition.

## Quick start

```ts
import ChatPilot from "@chatpilot/sdk";

const client = new ChatPilot({
  apiKey: process.env.CHATPILOT_API_KEY,
});

const reply = await client.chat.send({
  senderId: "user_123",
  message: "Shop còn size M không?",
});

for await (const conversation of client.conversations.listAll({ source: "api" })) {
  console.log(conversation.id);
}
```

`ChatPilot` is also a named export. Every method takes `RequestOptions` as its last argument: `{ timeout?, signal?, maxRetries?, headers? }`.

## Configuration

| Option           | Default                                               | Description                                                                           |
| ---------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `apiKey`         | `process.env.CHATPILOT_API_KEY` when `process` exists | Sent as `X-API-Key`. The server also accepts `Authorization: Bearer`.                 |
| `baseUrl`        | `https://api.chatpilot.vn`                            | Production origin from the public docs. Pass a staging origin here when you have one. |
| `timeout`        | `60000`                                               | Milliseconds for one attempt. Chat calls a model, so the default is high.             |
| `maxRetries`     | `2`                                                   | Retries after the first attempt (three attempts total).                               |
| `fetch`          | global `fetch`                                        | Inject a proxy or a test double.                                                      |
| `defaultHeaders` | none                                                  | Merged under per-request headers. `X-API-Key` always stays the client key.            |

The key format is `cpk_` plus 48 hex characters. The SDK only checks that a key was provided. It never puts the key in an error message.

Requests send `X-ChatPilot-SDK: js/<version>`. On Node they also send `User-Agent: chatpilot-sdk/<version>`. Unknown body fields are rejected by the API, so the SDK copies only declared fields. Unknown response fields are kept.

Dates in responses stay ISO 8601 strings.

`ConversationSource` is `"facebook" | "instagram" | "zalo" | "tiktok" | "web" | "api"`.

The public docs describe the limit as **60 requests / 60 seconds / client IP**, shared by every key from that IP. A burst returns `429`.

## Chat

`POST /v1/chat/messages` sends an end-user message and waits for the AI. A thread with `source: "api"` is created for `senderId` when needed.

```ts
const reply = await client.chat.send({
  senderId: "user_123", // required, max 512 characters
  message: "Bạn có sản phẩm gì?", // required, max 32,000 characters
  imageUrls: ["https://cdn.example.com/photo.jpg"], // optional, up to 20 public https URLs
  senderInfo: { name: "Nguyễn Văn A", phone: "0900000000" },
});
// reply.conversationId
// reply.messages — assistant messages, possibly empty, possibly more than one
```

The public docs require public **https** image URLs. The SDK forwards the array and does not check the scheme.

A `400` on this route can mean the AI credit is used up, or AI is paused for that thread. The body is a message string, not a separate error code.

## Conversations

```ts
const page = await client.conversations.list({ source: "api", page: 1, limit: 20 });

for await (const conversation of client.conversations.listAll({ source: "zalo" })) {
  console.log(conversation.id, conversation.aiEnabled);
}

const history = await client.conversations.listMessages("conv_123", { limit: 50 });
// Page 1 is the newest page. Messages inside a page are newest first.

await client.conversations.sendMessage("conv_123", {
  content: "Đơn đã giao — cảm ơn bạn.",
});
```

`imageUrls` on `sendMessage` are delivered only when the conversation source is `"api"`. This call sends as the shop and does not call the AI.

`lastMessage` and `counts` are not a stable shape yet. `lastMessage` is `unknown`. `counts` is `Record<string, number>`.

A thread that is not on this Page returns `404`.

Channel send errors:

| Status | `code`                                                                                                          | Retry                              |
| ------ | --------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| 422    | `PAGE_MESSAGING_RESTRICTED`, `RECIPIENT_UNREACHABLE`, `THREAD_CONTROLLED_BY_OTHER_APP`, `CHANNEL_TOKEN_INVALID` | No                                 |
| 502    | `CHANNEL_SEND_FAILED`                                                                                           | Yes, with the same idempotency key |

## Customers

```ts
const page = await client.customers.list({ search: "Nguyễn", tag: "vip", limit: 20 });

for await (const customer of client.customers.listAll({ source: "web" })) {
  console.log(customer.phone);
}
```

The API does not return `pageId` or internal notes.

## Products, services, and FAQs

List endpoints return an **array**, not a page. Create, retrieve, update, and delete match the REST paths. Update sends only the fields you pass. `order: 0` and `isActive: false` are sent. `DELETE` returns `{ success: true }`.

```ts
const product = await client.products.create({
  name: "Áo thun",
  price: 199000,
  sku: "AO-01",
});

await client.products.update(product.id, { price: 179000 });
await client.services.create({ name: "Cắt tóc nam", description: "45 phút" });
await client.faqs.create({
  question: "Ship mất bao lâu?",
  answer: "Nội thành 1–2 ngày.",
});
```

Creating a record when the plan is full returns `403`. Synced products (`source` other than `"local"`, for example `"sapo"`) are edited in the source system. The SDK does not hard-code the product image cap; the server enforces the plan. Services accept at most 3 images.

## Errors

```
ChatPilotError
├── ChatPilotConnectionError
├── ChatPilotTimeoutError
└── ChatPilotAPIError
    ├── BadRequestError              400
    ├── AuthenticationError          401
    ├── PermissionDeniedError        403
    ├── NotFoundError                404
    ├── ConflictError                409
    ├── UnprocessableEntityError     422
    ├── RateLimitError               429
    └── InternalServerError          500+
```

```ts
import { RateLimitError, UnprocessableEntityError } from "@chatpilot/sdk";

try {
  await client.chat.send({ senderId: "user_123", message: "Xin chào" });
} catch (error) {
  if (error instanceof RateLimitError) {
    console.log(error.retryAfter); // seconds, when Retry-After was present
  }
  if (error instanceof UnprocessableEntityError) {
    console.log(error.code, error.message);
  }
}
```

A validation failure looks like `{ statusCode, message: string | string[], error }`. When `message` is an array, `error.message` joins it with `"; "` and `error.messages` keeps the array. Channel failures look like `{ code, message }` and still carry the HTTP status. `error.body` is the raw payload. `error.headers` is a lower-cased map.

Other statuses:

- `401` — missing, wrong, or revoked key
- `403` — Page inactive, AI disabled, plan or owner not eligible, or a catalog quota
- `400` with `IDEMPOTENCY_KEY_INVALID` — the idempotency key is not 1–255 printable ASCII characters
- `409` `IDEMPOTENCY_REQUEST_IN_PROGRESS` — the first request with that key is still running
- `422` `IDEMPOTENCY_KEY_REUSED` — the same key was sent with a different path or body

## Retries and idempotency

The SDK retries network errors, timeouts, `429`, and `502` / `503` / `504` for `GET`, `PUT`, and `DELETE`. `500` is not retried.

Every `POST` gets an `Idempotency-Key` (a UUID) unless you pass one in `headers` or `defaultHeaders`. The same key is reused for retries of that call. With a key, `POST` is retried on network errors, timeouts, `429`, and `502` / `503` / `504`. A `409` of `IDEMPOTENCY_REQUEST_IN_PROGRESS` waits and retries with the same key. A `422` is never retried.

A replayed success includes `Idempotency-Replayed: true` and the original body. The API stores it for 24 hours per key.

Backoff is exponential with jitter, and a `Retry-After` header replaces the backoff. The wait is capped at 60 seconds. Pass `signal` to cancel an attempt and the wait. An aborted request is not retried.

Do not disable the idempotency key for `POST /v1/chat/messages` or `POST /v1/conversations/:id/messages`. A retried POST without a key would generate a second AI reply (and charge credit twice) or deliver a second shop message. The SDK does not retry those calls unless a key was sent.

## Webhooks

Configure `webhookUrl` and `webhookSecret` on the API token in the ChatPilot dashboard. ChatPilot `POST`s JSON with `User-Agent: ChatPilot-Webhook/1.0`, `X-Webhook-Id`, and `X-Webhook-Attempt`. Respond `2xx` within 10 seconds. The server retries up to 3 times. The same `id` can arrive more than once; skip ids you have already handled.

When a secret is set, the signature header is:

```text
X-ChatPilot-Signature: t=<unix seconds>,v1=<hex hmac>
```

`v1` is HMAC-SHA256 of `t + "." + rawBody`, keyed with the secret. `t` is the time of that delivery, not `timestamp` inside the body. Verify the raw bytes. Parsing and stringifying JSON can change the bytes and fail the signature. The legacy header `X-Webhook-Signature: sha256=<hmac of the raw body>` is still sent. This SDK checks the new header.

```ts
import { constructWebhookEvent, verifyWebhookSignature } from "@chatpilot/sdk/webhooks";

const ok = await verifyWebhookSignature({
  payload: rawBody, // string or Uint8Array
  signature: header, // t=<unix>,v1=<hex>
  secret,
  tolerance: 300, // seconds, default 300. Rejected when |now - t| > tolerance
});

const event = await constructWebhookEvent({ payload: rawBody, signature: header, secret });
```

`constructWebhookEvent` throws `WebhookSignatureError` when the signature is missing, malformed, expired, or wrong, and when the body is not a JSON envelope with string `id`, `event`, and `timestamp`. Unknown event names are returned and do not throw.

```ts
import { isMessageReceivedEvent, isOrderCreatedEvent } from "@chatpilot/sdk/webhooks";

if (isMessageReceivedEvent(event)) {
  event.data.role; // "user"
}
if (isOrderCreatedEvent(event)) {
  event.data.bookingId;
}
```

| Event              | When                                                                                                                    |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| `message.received` | A customer message on any channel. `data.role` is `"user"`.                                                             |
| `message.sent`     | A shop or AI message, including replies from `chat.send` and `conversations.sendMessage`. `data.role` is `"assistant"`. |
| `order.created`    | A booking or order was created. Use `event.id` to dedupe. `bookingId` is the order id.                                  |

### Express

Use `express.raw` so the body is not parsed first.

```ts
import express from "express";
import { constructWebhookEvent } from "@chatpilot/sdk/webhooks";

app.post("/webhooks/chatpilot", express.raw({ type: "application/json" }), async (req, res) => {
  try {
    const event = await constructWebhookEvent({
      payload: req.body,
      signature: req.header("x-chatpilot-signature"),
      secret: process.env.CHATPILOT_WEBHOOK_SECRET!,
    });
    res.status(200).json({ received: true, id: event.id });
  } catch {
    res.status(400).send("Invalid signature");
  }
});
```

### Next.js App Router

```ts
import { constructWebhookEvent } from "@chatpilot/sdk/webhooks";

export async function POST(request: Request) {
  const payload = await request.text();
  try {
    const event = await constructWebhookEvent({
      payload,
      signature: request.headers.get("x-chatpilot-signature"),
      secret: process.env.CHATPILOT_WEBHOOK_SECRET!,
    });
    return Response.json({ received: true, id: event.id });
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
}
```

Working copies live in `examples/express-webhook` and `examples/nextjs-webhook`.

## Security

- Keep the API key and webhook secret on the server. The client and the webhook helpers throw when they run in a browser.
- Read the webhook body once, as raw text or bytes, and verify before `JSON.parse`.
- Compare signatures with Web Crypto (`crypto.subtle.verify`), which this SDK does.
- Deduplicate on `event.id`.
- The SDK does not follow redirects, so the API key is not forwarded to another host.
- Report vulnerabilities as described in [SECURITY.md](./SECURITY.md). Do not file a public issue that contains a key or a customer payload.

## Compatibility notes

Node 20 and newer, Bun, Deno, and edge runtimes expose `globalThis.crypto`. Node 18 exposes Web Crypto as `node:crypto`.webcrypto. The SDK loads that lazily, without a static `node:` import, so an edge bundle does not depend on it.

Vitest runs test code in a VM that cannot dynamic-import Node builtins. On Node 18, install Web Crypto in the Vitest setup file:

```ts
import { webcrypto } from "node:crypto";

if (!globalThis.crypto) {
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
}
```

Node 20 and newer already have the global, including under Vitest.

## Development

```bash
npm install
npm test
npm run lint
npm run typecheck
npm run build
```

`npm test` runs the suite on Node and on the Vitest edge-runtime environment. `examples/node-basic` and `examples/express-webhook` run after `npm run build`. See [CONTRIBUTING.md](./CONTRIBUTING.md).

`npm run smoke` lists one page of conversations with `CHATPILOT_API_KEY`. It does not call the chat endpoint, so it does not spend AI credit.

## Status of the contract

Checked against [the public API docs](https://chatpilot.vn/docs/api-integration) while this SDK was written:

- Production base URL is `https://api.chatpilot.vn`. A staging URL is not in those docs. Set `baseUrl` when you have one.
- The npm scope `@chatpilot` was unregistered, and `@chatpilot/sdk` was not published. The first publish has to create that npm organization. See CONTRIBUTING.
- `lastMessage` and `counts` on `GET /v1/conversations` still have no fixed schema. The SDK types them loosely and does not drop extra fields.

## License

MIT. See [LICENSE](./LICENSE).
