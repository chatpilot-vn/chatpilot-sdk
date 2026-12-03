# Express webhook

Verifies `X-ChatPilot-Signature` with the raw body from `express.raw`.

```bash
npm install
npm run demo
CHATPILOT_WEBHOOK_SECRET=whsec_... npm start
```

`npm run demo` signs a fake event, posts it to the app, and expects HTTP 200. A bad signature expects HTTP 400.
