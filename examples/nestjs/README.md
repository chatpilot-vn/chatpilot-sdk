# NestJS

A module you can drop into a NestJS API that already serves a shop. `ChatPilotModule.forRootAsync()` reads `CHATPILOT_API_KEY` and the optional `CHATPILOT_BASE_URL` through `ConfigModule`. `ChatPilotService` is injectable and holds one `ChatPilot` client.

`POST /api/chat` expects `{ senderId, message }`. `ChatPilotExceptionFilter` maps `ChatPilotAPIError` to the same HTTP status and returns the SDK message, not `error.body`, so a key echoed by a proxy is not copied into your response.

`POST /webhooks/chatpilot` needs the raw body. `main.ts` starts Nest with `{ rawBody: true }`. The controller passes `request.rawBody` to `constructWebhookEvent`. A bad signature is HTTP 400.

Runtime: Node.js 18 or newer.

## Setup

Build the SDK in the repository root, then:

```bash
cd examples/nestjs
npm install
cp .env.example .env
npm test
CHATPILOT_API_KEY=... CHATPILOT_WEBHOOK_SECRET=... npm start
```

`npm test` does not boot a listening server and does not call ChatPilot. The chat route can spend AI credit when you call it with a real key.

- REST API: [chatpilot.vn/docs/api-integration](https://chatpilot.vn/docs/api-integration)
- Product: [chatpilot.vn](https://chatpilot.vn)
