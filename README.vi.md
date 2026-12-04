<p align="center">
  <a href="https://chatpilot.vn">
    <img src="https://raw.githubusercontent.com/chatpilot-vn/chatpilot-sdk/main/.github/assets/chatpilot-logo.png" alt="ChatPilot" width="96" />
  </a>
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@chatpilot/sdk"><img src="https://img.shields.io/npm/v/@chatpilot/sdk" alt="phiên bản npm" /></a>
  <a href="https://www.npmjs.com/package/@chatpilot/sdk"><img src="https://img.shields.io/npm/dm/@chatpilot/sdk" alt="lượt tải npm" /></a>
  <a href="https://github.com/chatpilot-vn/chatpilot-sdk/actions/workflows/ci.yml"><img src="https://github.com/chatpilot-vn/chatpilot-sdk/actions/workflows/ci.yml/badge.svg" alt="trạng thái CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="giấy phép MIT" /></a>
</p>

<p align="center"><a href="./README.md">English</a> · Tiếng Việt</p>

# ChatPilot SDK — API chatbot AI cho TypeScript

ChatPilot SDK là SDK TypeScript chính thức để gắn khả năng chatbot AI của [ChatPilot](https://chatpilot.vn), hội thoại khách hàng, danh mục sản phẩm, dịch vụ, FAQ và webhook vào ứng dụng phía server.

Dùng SDK khi shop đã chạy ChatPilot trên Facebook, Instagram, Zalo, TikTok hoặc web, và bạn cần cùng một trợ lý trong backend của mình: bot hỗ trợ thanh toán, CRM đọc hồ sơ khách mà ChatPilot đã có, hoặc tự động ghi mỗi đơn mới. Client gọi [External API của ChatPilot](https://chatpilot.vn/docs/api-integration). Một API key gắn với một Page (một shop hoặc fanpage), nên các method không nhận `pageId`.

SDK là mã nguồn mở và cài đặt miễn phí. Lượt gọi API tính theo [gói ChatPilot](https://chatpilot.vn) hiện tại của shop. Giữ API key trên server. Package không có dependency lúc chạy: chỉ dùng `fetch` và Web Crypto.

```bash
npm install @chatpilot/sdk
```

Mã nguồn và issue: [github.com/chatpilot-vn/chatpilot-sdk](https://github.com/chatpilot-vn/chatpilot-sdk). Package: [npmjs.com/package/@chatpilot/sdk](https://www.npmjs.com/package/@chatpilot/sdk).

## Bạn có thể làm gì

- **Trả lời AI trong ứng dụng của bạn.** `chat.send` gửi tin nhắn người dùng và chờ trợ lý. [Ví dụ Next.js](./examples/nextjs) giữ key trong route handler.
- **Hộp thư webhook.** ChatPilot gửi `message.received`, `message.sent` và `order.created`. [Bộ nhận webhook](./examples/webhook-receiver) kiểm tra chữ ký và bỏ qua lần giao trùng.
- **Đồng bộ CRM.** Ánh xạ đúng các trường khách hàng API trả về, rồi gửi tin nhắn shop với idempotency key. Xem [crm-integration](./examples/crm-integration).
- **Đồng bộ danh mục.** Khớp sản phẩm theo SKU và bỏ qua dòng đã đến từ phần mềm nguồn khác. Xem [product-sync](./examples/product-sync).
- **Tự động hóa cho nhân viên.** Import [workflow n8n](./examples/n8n) để ghi đơn vào sheet hoặc báo Slack hay Telegram.

## Runtime

| Runtime             | Hỗ trợ                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------- |
| Node.js 18 trở lên  | Có. CI chạy 18, 20 và 22.                                                                    |
| Bun                 | Có. Cài bằng `bun add @chatpilot/sdk`.                                                       |
| Deno                | Có. Import `npm:@chatpilot/sdk`.                                                             |
| Cloudflare Workers  | Có. Xem [examples/cloudflare-workers](./examples/cloudflare-workers).                        |
| Vercel Edge và Node | Xác minh webhook có thể chạy trên Edge. Chat gọi model, nên giữ `chat.send` trên route Node. |
| Trình duyệt         | Không. Tạo client hoặc xác minh webhook sẽ ném lỗi nếu cùng lúc có `window` và `document`.   |

Package không đặt `"browser": null`, vì Cloudflare Workers cũng khớp điều kiện export đó.

## Tài nguyên

- Website: [chatpilot.vn](https://chatpilot.vn)
- Cổng developer: [chatpilot.vn/developers](https://chatpilot.vn/developers)
- Tài liệu SDK: [chatpilot.vn/docs/sdk](https://chatpilot.vn/docs/sdk)
- REST API: [chatpilot.vn/docs/api-integration](https://chatpilot.vn/docs/api-integration)
- OpenAPI: [chatpilot.vn/openapi.json](https://chatpilot.vn/openapi.json)
- Postman: [bộ sưu tập ChatPilot External API](https://chatpilot.vn/postman/chatpilot.postman_collection.json)
- Thư viện ví dụ: [chatpilot.vn/developers/examples](https://chatpilot.vn/developers/examples)
- npm: [@chatpilot/sdk](https://www.npmjs.com/package/@chatpilot/sdk)
- Widget WordPress: [ChatPilot AI Chatbot Widget](https://wordpress.org/plugins/chatpilot-ai-chatbot-widget/)
- Mã ví dụ trong repository này: [examples/](./examples)

Import bộ Postman và đặt biến `apiKey` trong Postman. Đừng commit key. `npm run check:contract` so `contract/sdk-operations.json` với tài liệu OpenAPI. Repository này không giữ bản sao thứ hai của hai file đó. Xem [docs/cross-repo.md](./docs/cross-repo.md).

## Bắt đầu nhanh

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

`ChatPilot` cũng là named export. Mọi method nhận `RequestOptions` ở đối số cuối: `{ timeout?, signal?, maxRetries?, headers? }`.

Bản chạy được nằm ở [examples/nodejs](./examples/nodejs). `npm run smoke` liệt kê một trang hội thoại với `CHATPILOT_API_KEY`. Lệnh này không gọi endpoint chat, nên không tốn credit AI.

## Cấu hình

| Tuỳ chọn         | Mặc định                                         | Mô tả                                                                         |
| ---------------- | ------------------------------------------------ | ----------------------------------------------------------------------------- |
| `apiKey`         | `process.env.CHATPILOT_API_KEY` khi có `process` | Gửi bằng `X-API-Key`. Server cũng nhận `Authorization: Bearer`.               |
| `baseUrl`        | `https://api.chatpilot.vn`                       | Origin production trong tài liệu công khai. Truyền origin staging khi bạn có. |
| `timeout`        | `60000`                                          | Mili-giây cho một lần thử. Chat gọi model, nên mặc định cao.                  |
| `maxRetries`     | `2`                                              | Số lần thử lại sau lần đầu (tổng cộng ba lần).                                |
| `fetch`          | `fetch` toàn cục                                 | Inject proxy hoặc test double.                                                |
| `defaultHeaders` | không                                            | Gộp bên dưới header của từng request. `X-API-Key` luôn là key của client.     |

Định dạng key là `cpk_` cộng 48 ký tự hex. SDK chỉ kiểm tra key đã được cung cấp. Key không bao giờ xuất hiện trong thông báo lỗi.

Request gửi `X-ChatPilot-SDK: js/<version>`. Trên Node còn gửi `User-Agent: chatpilot-sdk/<version>`. API từ chối field lạ trong body, nên SDK chỉ copy field đã khai báo. Field lạ trong response được giữ nguyên.

Ngày trong response giữ dạng chuỗi ISO 8601.

`ConversationSource` là `"facebook" | "instagram" | "zalo" | "tiktok" | "web" | "api"`.

Tài liệu công khai mô tả giới hạn **60 request / 60 giây / IP client**, dùng chung cho mọi key từ IP đó. Vượt ngưỡng trả về `429`.

## Chat

`POST /v1/chat/messages` gửi tin nhắn người dùng cuối và chờ AI. Thread `source: "api"` được tạo cho `senderId` khi cần.

```ts
const reply = await client.chat.send({
  senderId: "user_123", // bắt buộc, tối đa 512 ký tự
  message: "Bạn có sản phẩm gì?", // bắt buộc, tối đa 32.000 ký tự
  imageUrls: ["https://cdn.example.com/photo.jpg"], // tuỳ chọn, tối đa 20 URL https công khai
  senderInfo: { name: "Nguyễn Văn A", phone: "0900000000" },
});
// reply.conversationId
// reply.messages — tin nhắn trợ lý, có thể rỗng, có thể nhiều hơn một
```

Tài liệu công khai yêu cầu URL ảnh **https** công khai. SDK chuyển tiếp mảng và không kiểm tra scheme.

`400` trên route này có thể là hết credit AI, hoặc AI đang tạm dừng trên thread đó. Body là chuỗi thông báo, không phải mã lỗi riêng.

## Hội thoại

```ts
const page = await client.conversations.list({ source: "api", page: 1, limit: 20 });

for await (const conversation of client.conversations.listAll({ source: "zalo" })) {
  console.log(conversation.id, conversation.aiEnabled);
}

const history = await client.conversations.listMessages("conv_123", { limit: 50 });
// Trang 1 là trang mới nhất. Tin nhắn trong một trang xếp mới nhất trước.

await client.conversations.sendMessage("conv_123", {
  content: "Đơn đã giao — cảm ơn bạn.",
});
```

`imageUrls` trên `sendMessage` chỉ được gửi khi nguồn hội thoại là `"api"`. Lần gọi này gửi với tư cách shop và không gọi AI.

`lastMessage` và `counts` chưa có hình dạng ổn định. `lastMessage` là `unknown`. `counts` là `Record<string, number>`.

Thread không thuộc Page này trả về `404`.

Lỗi gửi kênh:

| Status | `code`                                                                                                          | Thử lại                  |
| ------ | --------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 422    | `PAGE_MESSAGING_RESTRICTED`, `RECIPIENT_UNREACHABLE`, `THREAD_CONTROLLED_BY_OTHER_APP`, `CHANNEL_TOKEN_INVALID` | Không                    |
| 502    | `CHANNEL_SEND_FAILED`                                                                                           | Có, cùng idempotency key |

## Khách hàng

```ts
const page = await client.customers.list({ search: "Nguyễn", tag: "vip", limit: 20 });

for await (const customer of client.customers.listAll({ source: "web" })) {
  console.log(customer.phone);
}
```

API không trả `pageId` hay ghi chú nội bộ. API này không có API ghi khách hàng: sửa hồ sơ trong ChatPilot, hoặc đồng bộ các trường ở trên vào hệ thống của bạn.

## Sản phẩm, dịch vụ và FAQ

Endpoint danh sách trả về **mảng**, không phải trang. Tạo, lấy, sửa và xoá khớp đường dẫn REST. Update chỉ gửi field bạn truyền. `order: 0` và `isActive: false` vẫn được gửi. `DELETE` trả về `{ success: true }`.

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

Tạo bản ghi khi gói đã đầy trả về `403`. Sản phẩm đồng bộ (`source` khác `"local"`, ví dụ `"sapo"`) được sửa ở phần mềm nguồn. SDK không gắn cứng giới hạn số ảnh sản phẩm; server áp theo gói. Dịch vụ nhận tối đa 3 ảnh.

## Lỗi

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
    console.log(error.retryAfter); // giây, khi có header Retry-After
  }
  if (error instanceof UnprocessableEntityError) {
    console.log(error.code, error.message);
  }
}
```

Lỗi validate có dạng `{ statusCode, message: string | string[], error }`. Khi `message` là mảng, `error.message` nối bằng `"; "` và `error.messages` giữ mảng gốc. Lỗi kênh có dạng `{ code, message }` và vẫn mang HTTP status. `error.body` là payload thô. `error.headers` là map chữ thường.

Status khác:

- `401` — thiếu key, sai key, hoặc key đã thu hồi
- `403` — Page không hoạt động, AI tắt, gói hoặc chủ không đủ điều kiện, hoặc hết hạn mức danh mục
- `400` với `IDEMPOTENCY_KEY_INVALID` — idempotency key không phải 1–255 ký tự ASCII in được
- `409` `IDEMPOTENCY_REQUEST_IN_PROGRESS` — request đầu với key đó vẫn đang chạy
- `422` `IDEMPOTENCY_KEY_REUSED` — cùng key được gửi với path hoặc body khác

## Thử lại và idempotency

SDK thử lại lỗi mạng, timeout, `429` và `502` / `503` / `504` cho `GET`, `PUT` và `DELETE`. `500` không được thử lại.

Mọi `POST` nhận `Idempotency-Key` (một UUID) trừ khi bạn truyền key trong `headers` hoặc `defaultHeaders`. Cùng key được dùng lại khi thử lại lần gọi đó. Khi có key, `POST` được thử lại với lỗi mạng, timeout, `429` và `502` / `503` / `504`. `409` `IDEMPOTENCY_REQUEST_IN_PROGRESS` chờ rồi thử lại cùng key. `422` không bao giờ được thử lại.

Lần thành công phát lại gồm `Idempotency-Replayed: true` và body gốc. API lưu 24 giờ cho mỗi key.

Backoff là hàm mũ có jitter, và header `Retry-After` thay backoff. Thời gian chờ tối đa 60 giây. Truyền `signal` để huỷ một lần thử và thời gian chờ. Request đã abort không được thử lại.

Đừng tắt idempotency key cho `POST /v1/chat/messages` hoặc `POST /v1/conversations/:id/messages`. POST thử lại không có key sẽ tạo câu trả lời AI thứ hai (và trừ credit hai lần) hoặc gửi tin nhắn shop thứ hai. SDK không thử lại các lần gọi đó trừ khi đã gửi key.

## Webhook

Cấu hình `webhookUrl` và `webhookSecret` trên API token trong dashboard ChatPilot. ChatPilot `POST` JSON với `User-Agent: ChatPilot-Webhook/1.0`, `X-Webhook-Id` và `X-Webhook-Attempt`. Trả `2xx` trong 10 giây. Server thử lại tối đa 3 lần. Cùng một `id` có thể đến hơn một lần; bỏ qua id bạn đã xử lý.

Khi có secret, header chữ ký là:

```text
X-ChatPilot-Signature: t=<unix seconds>,v1=<hex hmac>
```

`v1` là HMAC-SHA256 của `t + "." + rawBody`, khoá bằng secret. `t` là thời điểm của lần giao đó, không phải `timestamp` trong body. Xác minh đúng byte thô. Parse rồi stringify JSON có thể đổi byte và làm chữ ký sai. Header cũ `X-Webhook-Signature: sha256=<hmac của raw body>` vẫn được gửi. SDK này kiểm tra header mới.

```ts
import { constructWebhookEvent, verifyWebhookSignature } from "@chatpilot/sdk/webhooks";

const ok = await verifyWebhookSignature({
  payload: rawBody, // string hoặc Uint8Array
  signature: header, // t=<unix>,v1=<hex>
  secret,
  tolerance: 300, // giây, mặc định 300. Từ chối khi |now - t| > tolerance
});

const event = await constructWebhookEvent({ payload: rawBody, signature: header, secret });
```

`constructWebhookEvent` ném `WebhookSignatureError` khi chữ ký thiếu, sai định dạng, hết hạn hoặc không khớp, và khi body không phải phong bì JSON với `id`, `event` và `timestamp` kiểu chuỗi. Tên sự kiện chưa biết được trả về và không ném lỗi.

```ts
import { isMessageReceivedEvent, isOrderCreatedEvent } from "@chatpilot/sdk/webhooks";

if (isMessageReceivedEvent(event)) {
  event.data.role; // "user"
}
if (isOrderCreatedEvent(event)) {
  event.data.bookingId;
}
```

| Sự kiện            | Khi nào                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `message.received` | Tin nhắn khách trên mọi kênh. `data.role` là `"user"`.                                                              |
| `message.sent`     | Tin nhắn shop hoặc AI, gồm câu trả lời từ `chat.send` và `conversations.sendMessage`. `data.role` là `"assistant"`. |
| `order.created`    | Một booking hoặc đơn được tạo. Dùng `event.id` để khử trùng. `bookingId` là id đơn.                                 |

### Express

Dùng `express.raw` để body không bị parse trước. [Bộ nhận webhook](./examples/webhook-receiver) còn khử trùng `event.id` và chỉ ghi log id cùng tên sự kiện.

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

Đọc body bằng `request.text()` trước khi làm việc khác. [examples/nextjs](./examples/nextjs) gồm route này và một trang chat.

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

## Ví dụ

| Ví dụ                                               | Nội dung                                                  | Runtime         |
| --------------------------------------------------- | --------------------------------------------------------- | --------------- |
| [nodejs](./examples/nodejs)                         | Chat, phân trang hội thoại, lỗi có kiểu                   | Node.js 18+     |
| [nextjs](./examples/nextjs)                         | Giao diện chat, key chỉ ở server, kèm route webhook       | Node.js, Vercel |
| [nestjs](./examples/nestjs)                         | Client injectable, cấu hình, bộ lọc lỗi, webhook raw body | Node.js 18+     |
| [webhook-receiver](./examples/webhook-receiver)     | Chữ ký, khử trùng, xử lý tin nhắn và đơn                  | Node.js 18+     |
| [crm-integration](./examples/crm-integration)       | Ánh xạ trường khách đã xác minh và xác nhận đơn một lần   | Node.js 18+     |
| [product-sync](./examples/product-sync)             | Upsert danh mục theo SKU, gồm nguồn có phân trang         | Node.js 18+     |
| [cloudflare-workers](./examples/cloudflare-workers) | Xác minh webhook và chat trên Workers                     | workerd         |
| [n8n](./examples/n8n)                               | Workflow import được cho đơn, sheet, chat và CRM          | n8n             |

## Bảo mật

- Giữ API key và webhook secret trên server. Đừng đặt tiền tố `NEXT_PUBLIC_` hay tên biến nào lộ ra client. Client và helper webhook ném lỗi khi chạy trong trình duyệt.
- Đọc body webhook một lần, dạng text hoặc byte thô, và xác minh trước `JSON.parse`.
- So sánh chữ ký bằng Web Crypto (`crypto.subtle.verify`), đúng như SDK này làm.
- Khử trùng theo `event.id`. Trả `2xx` trước việc chậm để ChatPilot không gửi lại lần giao bạn đã nhận.
- Chỉ ghi log id và tên sự kiện. Đừng ghi body thô, API key, webhook secret, hoặc nội dung tin nhắn khách.
- SDK không theo redirect, nên API key không bị chuyển sang host khác.
- SDK không gửi telemetry.
- Báo lỗ hổng theo [SECURITY.md](./SECURITY.md). Đừng mở issue công khai có key hoặc payload khách hàng.

## Câu hỏi thường gặp

**Tôi import package này trong trình duyệt hoặc app mobile được không?**
Không. API key là bí mật của Page. Đặt SDK sau route server của bạn và chỉ đưa session của bạn cho trình duyệt.

**Cài SDK đã gồm quyền dùng API chưa?**
Chưa. Package theo MIT và miễn phí. Câu trả lời chat và lần ghi danh mục dùng gói ChatPilot của shop. `chat.send` có thể tốn credit AI. `npm run smoke` và `conversations.list` thì không.

**Vì sao một tin nhắn khách tạo hai câu trả lời?**
Route chat và tin nhắn shop không idempotent nếu request không có `Idempotency-Key`. SDK gửi một key cho mọi POST và dùng lại khi thử lại. Nếu bạn tự gọi `chat.send` hai lần, đó là hai câu trả lời. Truyền key của bạn khi webhook gửi lại không được gửi tin nhắn shop lần thứ hai. Xem [examples/crm-integration](./examples/crm-integration).

**Làm sao bỏ qua webhook ChatPilot giao hai lần?**
Lưu `event.id` trước side effect. Bên gửi thử lại tối đa 3 lần khi bạn chậm hoặc không trả `2xx`. Tên sự kiện lạ vẫn nên xác nhận; `constructWebhookEvent` không ném lỗi với tên mới.

**429 nghĩa là gì?**
Giới hạn trong tài liệu là 60 request mỗi 60 giây cho mỗi IP client, dùng chung mọi key từ IP đó. `RateLimitError.retryAfter` có giá trị khi response có `Retry-After`. SDK thử lại `429` trong `maxRetries`.

**Node nào chạy được trên edge?**
Node 20 trở lên, Bun, Deno và edge runtime có `globalThis.crypto`. Node 18 có Web Crypto ở `node:crypto`.webcrypto. SDK nạp phần đó khi cần, không import tĩnh `node:`, nên bundle edge không phụ thuộc vào nó.

## Ghi chú tương thích

Vitest chạy test trong VM không dynamic-import được builtin của Node. Trên Node 18, gắn Web Crypto trong file setup của Vitest:

```ts
import { webcrypto } from "node:crypto";

if (!globalThis.crypto) {
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
}
```

Node 20 trở lên đã có global, kể cả khi chạy Vitest.

## Phát triển

```bash
npm install
npm test
npm run lint
npm run typecheck
npm run build
```

`npm test` chạy trên Node và trên môi trường edge-runtime của Vitest. Các ví dụ chạy qua `npm run check:examples` sau `npm run build`. Xem [CONTRIBUTING.md](./CONTRIBUTING.md).

## Trạng thái hợp đồng API

Đối chiếu với [tài liệu API công khai](https://chatpilot.vn/docs/api-integration) khi SDK này được viết:

- Base URL production là `https://api.chatpilot.vn`. Tài liệu đó không có URL staging. Đặt `baseUrl` khi bạn có.
- `lastMessage` và `counts` trên `GET /v1/conversations` vẫn chưa có schema cố định. SDK kiểu hoá lỏng và không bỏ field thêm.
- Tài liệu OpenAPI chính thức là [chatpilot.vn/openapi.json](https://chatpilot.vn/openapi.json). `npm run check:contract` báo method hoặc field request lệch khỏi `contract/sdk-operations.json`.

## Giấy phép

MIT. Xem [LICENSE](./LICENSE).
