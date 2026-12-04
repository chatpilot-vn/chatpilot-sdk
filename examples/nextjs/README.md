# Next.js shop assistant

A small chat page for a shop that already uses [ChatPilot](https://chatpilot.vn). The browser posts to `/api/chat` on this app. The route handler calls `chat.send`. The ChatPilot API key is read from the server environment and is never sent to the client. Do not rename it to `NEXT_PUBLIC_CHATPILOT_API_KEY`.

The visitor's `senderId` is an httpOnly cookie, so the same browser keeps one `source: "api"` thread. The page shows a loading line and the error text returned by the route. That text is generic: a `429` does not include the upstream body.

`/api/chatpilot/webhook` reads the raw body with `request.text()` and verifies `X-ChatPilot-Signature` on the Edge runtime. Keep chat on the Node.js runtime (`export const runtime = "nodejs"`) because a model call can take most of the 60 second SDK timeout.

## Setup

Build the SDK in the repository root, then:

```bash
cd examples/nextjs
npm install
cp .env.example .env.local
npm test
npm run dev
```

`npm test` does not call ChatPilot. Open `http://localhost:4318`.

## Deploy

On Vercel, set `CHATPILOT_API_KEY` and `CHATPILOT_WEBHOOK_SECRET` in the project environment for Production and Preview. Leave them server-side. Set the ChatPilot token webhook URL to `https://<your domain>/api/chatpilot/webhook`.

`chat.send` can spend AI credit on the shop's ChatPilot plan. The SDK itself is free to install.

- REST API: [chatpilot.vn/docs/api-integration](https://chatpilot.vn/docs/api-integration)
- Product: [chatpilot.vn](https://chatpilot.vn)
