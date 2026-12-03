# Next.js App Router webhook

The route handler reads the raw body with `await request.text()` and verifies `X-ChatPilot-Signature`. It runs on the Edge runtime.

```bash
npm install
CHATPILOT_WEBHOOK_SECRET=whsec_... npm run dev
```

Build the SDK in the repository root before installing this example.
