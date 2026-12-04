# Node.js: list conversations and ask the assistant

A server-side script for a shop that wants ChatPilot's assistant inside its own backend. It pages through conversations with `listAll`, and it sends one chat message only when you set `CHATPILOT_CHAT_MESSAGE`. That call can spend AI credit. Listing conversations does not.

Runtime: Node.js 18 or newer. The same client runs on Bun.

## Setup

Build the SDK in the repository root (`npm run build`), then:

```bash
cd examples/nodejs
npm install
cp .env.example .env
npm test
npm start
```

`npm test` uses a mock `fetch` and does not call [the ChatPilot API](https://chatpilot.vn/docs/api-integration). `npm start` without `CHATPILOT_API_KEY` loads the package and exits.

Set the key in the environment, not in source:

```bash
CHATPILOT_API_KEY=cpk_... npm start
CHATPILOT_API_KEY=cpk_... CHATPILOT_CHAT_MESSAGE="Shop còn size M không?" npm start
```

`ask` turns `RateLimitError` and `AuthenticationError` into a result the script can print. Other errors propagate. The public limit is 60 requests per 60 seconds per client IP.

## Docs

- REST API: [chatpilot.vn/docs/api-integration](https://chatpilot.vn/docs/api-integration)
- Product: [chatpilot.vn](https://chatpilot.vn)
