<p align="center">
  <a href="https://chatpilot.vn">
    <img src="https://raw.githubusercontent.com/chatpilot-vn/chatpilot-sdk/main/.github/assets/chatpilot-logo.png" alt="ChatPilot" width="96" />
  </a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@chatpilot/sdk"><img src="https://img.shields.io/npm/v/@chatpilot/sdk" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/@chatpilot/sdk"><img src="https://img.shields.io/npm/dm/@chatpilot/sdk" alt="npm downloads" /></a>
  <a href="https://github.com/chatpilot-vn/chatpilot-sdk/actions/workflows/ci.yml"><img src="https://github.com/chatpilot-vn/chatpilot-sdk/actions/workflows/ci.yml/badge.svg" alt="CI status" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license" /></a>
</p>

<p align="center">English · <a href="./README.vi.md">Tiếng Việt</a></p>

# ChatPilot SDK — AI Chatbot API for TypeScript

ChatPilot SDK is the official TypeScript SDK for integrating [ChatPilot](https://chatpilot.vn) AI chatbot capabilities, customer conversations, product catalogs, services, FAQs, and webhooks into server-side applications.

Use it when a shop already runs ChatPilot on Facebook, Instagram, Zalo, TikTok, or the web, and you need the same assistant inside your own backend: a checkout help bot, a CRM that reads the customer record ChatPilot already has, or an automation that files each new order. The client speaks to the [ChatPilot External API](https://chatpilot.vn/docs/api-integration). One API key is scoped to one Page (one shop or fanpage), so methods do not take a `pageId`.

The SDK is open source and free to install. Calling the API counts against the shop's current [ChatPilot subscription](https://chatpilot.vn). Keep the API key on the server. The package has no runtime dependencies: it uses `fetch` and Web Crypto.

```bash
npm install @chatpilot/sdk
```

Source and issues: [github.com/chatpilot-vn/chatpilot-sdk](https://github.com/chatpilot-vn/chatpilot-sdk). Package: [npmjs.com/package/@chatpilot/sdk](https://www.npmjs.com/package/@chatpilot/sdk).

## What you can build

- **AI replies in your own app.** `chat.send` posts an end-user message and waits for the assistant. The [Next.js starter](./examples/nextjs) keeps the key in a route handler.
- **A webhook inbox.** ChatPilot posts `message.received`, `message.sent`, and `order.created`. The [webhook receiver](./examples/webhook-receiver) verifies the signature and skips duplicate deliveries.
- **CRM sync.** Map the customer fields the API actually returns, then send a shop message with an idempotency key. See [crm-integration](./examples/crm-integration).
- **Catalog sync.** Match products by SKU and skip rows that already came from another source system. See [product-sync](./examples/product-sync).
- **Staff automations.** Import the [n8n workflows](./examples/n8n) to file orders in a sheet or notify Slack or Telegram.

## Runtimes

| Runtime              | Support                                                                                                       |
| -------------------- | ------------------------------------------------------------------------------------------------------------- |
| Node.js 18 or newer  | Supported. CI tests 18, 20, and 22.                                                                           |
| Bun                  | Supported. Install with `bun add @chatpilot/sdk`.                                                             |
| Deno                 | Supported. Import `npm:@chatpilot/sdk`.                                                                       |
| Cloudflare Workers   | Supported. See [examples/cloudflare-workers](./examples/cloudflare-workers).                                  |
| Vercel Edge and Node | Webhook verification can run on the Edge runtime. Chat calls a model, so keep `chat.send` on a Node route.    |
| Browsers             | Not supported. Constructing the client, or verifying a webhook, throws if both `window` and `document` exist. |

The package does not set `"browser": null`, because Cloudflare Workers also matches that export condition.

## Resources

- Website: [chatpilot.vn](https://chatpilot.vn)
- Developer hub: [chatpilot.vn/developers](https://chatpilot.vn/developers)
- SDK docs: [chatpilot.vn/docs/sdk](https://chatpilot.vn/docs/sdk)
- REST API: [chatpilot.vn/docs/api-integration](https://chatpilot.vn/docs/api-integration)
- OpenAPI: [chatpilot.vn/openapi.json](https://chatpilot.vn/openapi.json)
- Postman: [ChatPilot External API collection](https://chatpilot.vn/postman/chatpilot.postman_collection.json)
- Example gallery: [chatpilot.vn/developers/examples](https://chatpilot.vn/developers/examples)
- npm: [@chatpilot/sdk](https://www.npmjs.com/package/@chatpilot/sdk)
- WordPress widget: [ChatPilot AI Chatbot Widget](https://wordpress.org/plugins/chatpilot-ai-chatbot-widget/)
- Source examples in this repository: [examples/](./examples)

Import the Postman collection and set the `apiKey` variable there. Do not commit a key. `npm run check:contract` compares `contract/sdk-operations.json` with the OpenAPI document. This repository does not keep a second copy of either file. See [docs/cross-repo.md](./docs/cross-repo.md).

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

A runnable copy lives in [examples/nodejs](./examples/nodejs). `npm run smoke` lists one page of conversations with `CHATPILOT_API_KEY`. It does not call the chat endpoint, so it does not spend AI credit.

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

The API does not return `pageId` or internal notes. Customer writes are not part of this API: update the record in ChatPilot, or sync from the fields above into your own system.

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

Use `express.raw` so the body is not parsed first. The [webhook receiver](./examples/webhook-receiver) also deduplicates `event.id` and logs only the id and event name.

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

Read the body with `request.text()` before doing anything else. [examples/nextjs](./examples/nextjs) includes this route and a chat page.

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

## Examples

| Example                                             | What it shows                                                 | Runtime         |
| --------------------------------------------------- | ------------------------------------------------------------- | --------------- |
| [nodejs](./examples/nodejs)                         | Chat, paging conversations, typed errors                      | Node.js 18+     |
| [nextjs](./examples/nextjs)                         | Chat UI with the key only on the server, plus a webhook route | Node.js, Vercel |
| [nestjs](./examples/nestjs)                         | Injectable client, config, exception filter, raw-body webhook | Node.js 18+     |
| [webhook-receiver](./examples/webhook-receiver)     | Signature, dedupe, message and order handling                 | Node.js 18+     |
| [crm-integration](./examples/crm-integration)       | Map verified customer fields and confirm an order once        | Node.js 18+     |
| [product-sync](./examples/product-sync)             | Upsert a catalog by SKU, including a paged source             | Node.js 18+     |
| [cloudflare-workers](./examples/cloudflare-workers) | Webhook verification and chat on the Workers runtime          | workerd         |
| [n8n](./examples/n8n)                               | Importable workflows for orders, sheets, chat, and CRM        | n8n             |

## Security

- Keep the API key and webhook secret on the server. Do not prefix either with `NEXT_PUBLIC_` or any other client-exposed env name. The client and the webhook helpers throw when they run in a browser.
- Read the webhook body once, as raw text or bytes, and verify before `JSON.parse`.
- Compare signatures with Web Crypto (`crypto.subtle.verify`), which this SDK does.
- Deduplicate on `event.id`. Respond `2xx` before slow work so ChatPilot does not retry a delivery you already accepted.
- Log event ids and event names. Do not log the raw body, the API key, the webhook secret, or customer message text.
- The SDK does not follow redirects, so the API key is not forwarded to another host.
- The SDK does not send telemetry.
- Report vulnerabilities as described in [SECURITY.md](./SECURITY.md). Do not file a public issue that contains a key or a customer payload.

## FAQ

**Can I import this package in a browser or mobile app?**
No. The API key is a Page secret. Put the SDK behind your own server route and give the browser only your session.

**Does installing the SDK include API usage?**
No. The package is MIT and free. Chat replies and catalog writes use the shop's ChatPilot plan. `chat.send` can spend AI credit. `npm run smoke` and `conversations.list` do not.

**Why did one customer message create two replies?**
The chat and shop-message routes are not idempotent unless the request carries `Idempotency-Key`. The SDK sends one for every POST and reuses it on retry. If you call `chat.send` twice yourself, that is two replies. Pass your own key when a webhook retry must not send a second shop message. See [examples/crm-integration](./examples/crm-integration).

**How do I ignore a webhook ChatPilot delivers twice?**
Store `event.id` before the side effect. The receiver retries up to 3 times when you are slow or not `2xx`. Unknown event names are safe to acknowledge; `constructWebhookEvent` does not throw on a new name.

**What does a 429 mean?**
The documented limit is 60 requests per 60 seconds per client IP, shared by every key from that IP. `RateLimitError.retryAfter` is set when the response has `Retry-After`. The SDK retries `429` within `maxRetries`.

**Which Node versions work on the edge?**
Node 20 and newer, Bun, Deno, and edge runtimes expose `globalThis.crypto`. Node 18 exposes Web Crypto as `node:crypto`.webcrypto. The SDK loads that lazily, without a static `node:` import, so an edge bundle does not depend on it.

## Compatibility notes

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

`npm test` runs the suite on Node and on the Vitest edge-runtime environment. Example projects run through `npm run check:examples` after `npm run build`. See [CONTRIBUTING.md](./CONTRIBUTING.md).

## Status of the contract

Checked against [the public API docs](https://chatpilot.vn/docs/api-integration) while this SDK was written:

- Production base URL is `https://api.chatpilot.vn`. A staging URL is not in those docs. Set `baseUrl` when you have one.
- `lastMessage` and `counts` on `GET /v1/conversations` still have no fixed schema. The SDK types them loosely and does not drop extra fields.
- The authoritative OpenAPI document is [chatpilot.vn/openapi.json](https://chatpilot.vn/openapi.json). `npm run check:contract` reports methods or request fields that drift from `contract/sdk-operations.json`.

## License

MIT. See [LICENSE](./LICENSE).
