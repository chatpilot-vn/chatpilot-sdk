# @chatpilot/sdk

SDK TypeScript chính thức cho [External API](https://chatpilot.vn/docs/api-integration) và webhook của ChatPilot.

Client chạy phía server. API key là bí mật, gắn với một Page (một shop hoặc fanpage), nên các method không nhận `pageId`. SDK không có dependency lúc chạy: chỉ dùng `fetch` và Web Crypto.

Mã nguồn và issue: [github.com/chatpilot-vn/chatpilot-sdk](https://github.com/chatpilot-vn/chatpilot-sdk).

```bash
npm install @chatpilot/sdk
```

Hỗ trợ Node.js 18 trở lên, Bun, Deno và edge runtime (Cloudflare Workers, Vercel Edge). Đừng import package này trong trình duyệt. Tạo client hoặc xác minh webhook sẽ ném lỗi nếu cùng lúc có `window` và `document`. Package không đặt `"browser": null`, vì Cloudflare Workers cũng khớp điều kiện export đó.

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

`ChatPilot` cũng là named export. Mọi method nhận `RequestOptions` ở tham số cuối: `{ timeout?, signal?, maxRetries?, headers? }`.

## Cấu hình

| Tuỳ chọn         | Mặc định                                         | Ý nghĩa                                                                    |
| ---------------- | ------------------------------------------------ | -------------------------------------------------------------------------- |
| `apiKey`         | `process.env.CHATPILOT_API_KEY` khi có `process` | Gửi bằng header `X-API-Key`. Server cũng nhận `Authorization: Bearer`.     |
| `baseUrl`        | `https://api.chatpilot.vn`                       | Origin production trong docs public. Truyền origin staging vào đây khi có. |
| `timeout`        | `60000`                                          | Mili-giây cho một lần gọi. Chat gọi model nên mặc định khá cao.            |
| `maxRetries`     | `2`                                              | Số lần thử lại sau lần đầu (tổng cộng ba lần).                             |
| `fetch`          | `fetch` toàn cục                                 | Dùng cho proxy hoặc test.                                                  |
| `defaultHeaders` | không                                            | Nằm dưới header của từng request. `X-API-Key` luôn là key của client.      |

Định dạng key là `cpk_` cộng 48 ký tự hex. SDK chỉ kiểm tra key có được truyền hay không. Key không bao giờ xuất hiện trong message lỗi.

Mỗi request gửi `X-ChatPilot-SDK: js/<version>`. Trên Node còn gửi `User-Agent: chatpilot-sdk/<version>`. API từ chối field lạ trong body, nên SDK chỉ copy các field đã khai báo. Field lạ trong response được giữ nguyên.

Ngày giờ trong response giữ nguyên chuỗi ISO 8601.

`ConversationSource` là `"facebook" | "instagram" | "zalo" | "tiktok" | "web" | "api"`.

Docs public mô tả giới hạn là **60 request / 60 giây / IP client**, dùng chung cho mọi key từ IP đó. Vượt hạn trả `429`.

## Chat

`POST /v1/chat/messages` gửi tin của người dùng cuối và đợi AI trả lời. Hội thoại `source: "api"` được tạo theo `senderId` khi chưa có.

```ts
const reply = await client.chat.send({
  senderId: "user_123", // bắt buộc, tối đa 512 ký tự
  message: "Bạn có sản phẩm gì?", // bắt buộc, tối đa 32.000 ký tự
  imageUrls: ["https://cdn.example.com/photo.jpg"], // tuỳ chọn, tối đa 20 URL https công khai
  senderInfo: { name: "Nguyễn Văn A", phone: "0900000000" },
});
// reply.conversationId
// reply.messages — tin assistant, có thể rỗng, có thể nhiều tin
```

Docs public yêu cầu URL ảnh **https** công khai. SDK chuyển nguyên mảng và không kiểm tra scheme.

`400` ở route này có thể là hết credit AI, hoặc AI đang tạm dừng với hội thoại đó. Body là câu thông báo, không có mã lỗi riêng.

## Hội thoại

```ts
const page = await client.conversations.list({ source: "api", page: 1, limit: 20 });

for await (const conversation of client.conversations.listAll({ source: "zalo" })) {
  console.log(conversation.id, conversation.aiEnabled);
}

const history = await client.conversations.listMessages("conv_123", { limit: 50 });
// Trang 1 là trang mới nhất. Trong một trang, tin xếp từ mới đến cũ.

await client.conversations.sendMessage("conv_123", {
  content: "Đơn đã giao — cảm ơn bạn.",
});
```

`imageUrls` của `sendMessage` chỉ gửi được khi hội thoại có source `"api"`. Lần gọi này gửi với vai trò shop và không gọi AI.

`lastMessage` và `counts` chưa có shape ổn định. `lastMessage` kiểu `unknown`. `counts` kiểu `Record<string, number>`.

Hội thoại không thuộc Page của key trả `404`.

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

API không trả `pageId` hay ghi chú nội bộ.

## Sản phẩm, dịch vụ và FAQ

List trả về **mảng**, không phân trang. Tạo, lấy một bản ghi, sửa và xoá khớp các path REST. Lệnh sửa chỉ gửi field bạn truyền. `order: 0` và `isActive: false` vẫn được gửi. `DELETE` trả `{ success: true }`.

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

Tạo bản ghi khi gói đã đầy trả `403`. Sản phẩm đồng bộ (`source` khác `"local"`, ví dụ `"sapo"`) phải sửa ở hệ thống nguồn. SDK không hard-code trần số ảnh sản phẩm; server kiểm theo gói. Dịch vụ tối đa 3 ảnh.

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

Lỗi validate có dạng `{ statusCode, message: string | string[], error }`. Khi `message` là mảng, `error.message` nối bằng `"; "` và `error.messages` giữ mảng gốc. Lỗi kênh có dạng `{ code, message }` và vẫn có HTTP status. `error.body` là payload thô. `error.headers` là map chữ thường.

Một số status khác:

- `401` — thiếu key, key sai, hoặc đã thu hồi
- `403` — Page không hoạt động, AI tắt, gói hoặc chủ Page không hợp lệ, hoặc hết slot catalog
- `400` với `IDEMPOTENCY_KEY_INVALID` — key không phải 1–255 ký tự ASCII in được
- `409` `IDEMPOTENCY_REQUEST_IN_PROGRESS` — request đầu với key đó vẫn đang chạy
- `422` `IDEMPOTENCY_KEY_REUSED` — cùng key nhưng path hoặc body khác

## Thử lại và idempotency

SDK tự thử lại khi lỗi mạng, timeout, `429`, và `502` / `503` / `504` với `GET`, `PUT`, `DELETE`. `500` không thử lại.

Mọi `POST` được gắn `Idempotency-Key` (một UUID), trừ khi bạn truyền key trong `headers` hoặc `defaultHeaders`. Lần thử lại của cùng một lần gọi dùng lại key đó. Có key thì `POST` được thử lại khi lỗi mạng, timeout, `429`, và `502` / `503` / `504`. `409` `IDEMPOTENCY_REQUEST_IN_PROGRESS` sẽ đợi rồi thử lại cùng key. `422` không bao giờ thử lại.

Response phát lại có header `Idempotency-Replayed: true` và cùng body với lần thành công trước. API lưu 24 giờ theo từng key.

Backoff là hàm mũ có jitter. Header `Retry-After` thay cho backoff. Thời gian chờ bị giới hạn ở 60 giây. Truyền `signal` để huỷ lần gọi và thời gian chờ. Request bị huỷ thì không thử lại.

Đừng tắt idempotency key với `POST /v1/chat/messages` hoặc `POST /v1/conversations/:id/messages`. POST thử lại khi không có key sẽ tạo thêm một câu trả lời AI (trừ credit lần nữa) hoặc gửi trùng tin của shop. SDK không tự thử lại các lệnh đó nếu không có key.

## Webhook

Cấu hình `webhookUrl` và `webhookSecret` trên API token trong dashboard ChatPilot. ChatPilot `POST` JSON với `User-Agent: ChatPilot-Webhook/1.0`, `X-Webhook-Id` và `X-Webhook-Attempt`. Cần trả `2xx` trong 10 giây. Server thử lại tối đa 3 lần. Cùng một `id` có thể đến nhiều lần; hãy bỏ qua `id` đã xử lý.

Khi có secret, header chữ ký là:

```text
X-ChatPilot-Signature: t=<unix giây>,v1=<hex hmac>
```

`v1` là HMAC-SHA256 của chuỗi `t + "." + rawBody`, khoá là secret. `t` là thời điểm của lần gửi đó, không phải `timestamp` trong body. Phải xác minh trên raw body. `JSON.parse` rồi stringify lại có thể đổi byte và làm sai chữ ký. Header cũ `X-Webhook-Signature: sha256=<hmac của raw body>` vẫn được gửi. SDK kiểm tra header mới.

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

`constructWebhookEvent` ném `WebhookSignatureError` khi thiếu chữ ký, chữ ký sai định dạng, quá hạn, hoặc không khớp, và khi body không phải JSON có `id`, `event`, `timestamp` kiểu string. Tên event lạ được trả về, không ném lỗi.

```ts
import { isMessageReceivedEvent, isOrderCreatedEvent } from "@chatpilot/sdk/webhooks";

if (isMessageReceivedEvent(event)) {
  event.data.role; // "user"
}
if (isOrderCreatedEvent(event)) {
  event.data.bookingId;
}
```

| Event              | Khi nào                                                                                                               |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- |
| `message.received` | Khách gửi tin trên bất kỳ kênh nào. `data.role` là `"user"`.                                                          |
| `message.sent`     | Shop hoặc AI gửi tin, gồm cả câu trả lời từ `chat.send` và `conversations.sendMessage`. `data.role` là `"assistant"`. |
| `order.created`    | Có đơn hoặc lịch hẹn mới. Dùng `event.id` để bỏ trùng. `bookingId` là id đơn.                                         |

### Express

Dùng `express.raw` để body chưa bị parse.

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

Bản chạy được nằm ở `examples/express-webhook` và `examples/nextjs-webhook`.

## Bảo mật

- Giữ API key và webhook secret trên server. Client và helper webhook ném lỗi khi chạy trong trình duyệt.
- Đọc body webhook một lần, dạng text hoặc byte thô, và xác minh trước khi `JSON.parse`.
- So sánh chữ ký bằng Web Crypto (`crypto.subtle.verify`). SDK làm việc đó.
- Bỏ trùng theo `event.id`.
- SDK không theo redirect, nên API key không bị chuyển sang host khác.
- Báo lỗ hổng theo [SECURITY.md](./SECURITY.md). Đừng mở issue công khai có chứa key hoặc dữ liệu khách.

## Tương thích

Node 20 trở lên, Bun, Deno và edge runtime có `globalThis.crypto`. Node 18 để Web Crypto ở `node:crypto`.webcrypto. SDK tải bản đó khi cần, không import tĩnh `node:`, nên bundle edge không phụ thuộc vào nó.

Vitest chạy test trong VM và không dynamic-import được builtin của Node. Trên Node 18, gắn Web Crypto trong file setup của Vitest:

```ts
import { webcrypto } from "node:crypto";

if (!globalThis.crypto) {
  Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
}
```

Node 20 trở lên đã có global này, kể cả khi chạy Vitest.

## Phát triển

```bash
npm install
npm test
npm run lint
npm run typecheck
npm run build
```

`npm test` chạy trên Node và trên môi trường edge-runtime của Vitest. `examples/node-basic` và `examples/express-webhook` chạy sau `npm run build`. Xem [CONTRIBUTING.md](./CONTRIBUTING.md).

`npm run smoke` liệt kê một trang hội thoại với `CHATPILOT_API_KEY`. Script không gọi endpoint chat nên không trừ credit AI.

## Những điểm còn mở của hợp đồng

Đã đối chiếu với [docs API public](https://chatpilot.vn/docs/api-integration) lúc viết SDK:

- Base URL production là `https://api.chatpilot.vn`. Docs đó không có URL staging. Truyền `baseUrl` khi team cung cấp.
- Scope npm `@chatpilot` chưa được đăng ký, và `@chatpilot/sdk` chưa được publish. Lần publish đầu phải tạo organization trên npm. Xem CONTRIBUTING.
- `lastMessage` và `counts` của `GET /v1/conversations` chưa có schema cố định. SDK để kiểu lỏng và không bỏ field thừa.

## Giấy phép

MIT. Xem [LICENSE](./LICENSE).
