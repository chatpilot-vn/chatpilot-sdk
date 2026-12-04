# Webhook receiver

Receives ChatPilot webhooks for a shop that wants orders and messages in its own system. The route reads the raw body with `express.raw`, checks `X-ChatPilot-Signature`, and handles the three events this SDK knows: `message.received`, `message.sent`, and `order.created`. Unknown event names are acknowledged and not treated as errors.

ChatPilot retries a delivery that is slow or not `2xx`, up to 3 times. The route stores `event.id` and responds `200` before the log line, so the retry of a delivery you already accepted is a duplicate. `MemoryEventStore` keeps ids for 24 hours in this process. Swap it for Redis when you run more than one instance. The interface is `seen` / `remember`.

Logs contain the event id and, for an order, `bookingId`. They do not contain the raw body, the webhook secret, message text, or the customer phone.

Runtime: Node.js 18 or newer.

## Setup

Build the SDK in the repository root, then:

```bash
cd examples/webhook-receiver
npm install
cp .env.example .env
npm test
CHATPILOT_WEBHOOK_SECRET=... npm start
```

`npm test` signs fake events locally. It does not call ChatPilot. Point the token's webhook URL at `https://<your host>/webhooks/chatpilot`. The secret is the one saved on that token in the ChatPilot dashboard.

Configure the token from the [API integration docs](https://chatpilot.vn/docs/api-integration). The product is [ChatPilot](https://chatpilot.vn).
