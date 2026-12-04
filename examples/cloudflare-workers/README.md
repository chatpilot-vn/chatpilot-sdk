# Cloudflare Workers

Verifies a ChatPilot webhook and proxies one chat call from a Worker. The API key and webhook secret are Worker secrets. The browser calls your Worker, not `api.chatpilot.vn`.

Webhook verification uses Web Crypto, which Workers provide. `chat.send` waits for a model, so give the route enough time in the Workers plan you use. The default SDK timeout is 60 seconds.

Runtime: Cloudflare Workers (`workerd`). Local tests run on Node.js 18+ by calling `handleRequest` directly.

## Setup

Build the SDK in the repository root, then:

```bash
cd examples/cloudflare-workers
npm install
npm test
npx wrangler secret put CHATPILOT_API_KEY
npx wrangler secret put CHATPILOT_WEBHOOK_SECRET
npm run dev
```

`npm test` does not call ChatPilot. Deploy with `npx wrangler deploy` when the Worker should receive the token's webhook URL at `https://<worker>/webhooks/chatpilot`.

Chat: `POST /api/chat` with `{ "senderId", "message" }`. The Worker returns the assistant messages or a generic error. It does not return the upstream body.

- REST API: [chatpilot.vn/docs/api-integration](https://chatpilot.vn/docs/api-integration)
- Product: [chatpilot.vn](https://chatpilot.vn)
