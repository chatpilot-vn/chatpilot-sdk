# CRM integration

When a customer writes in, or places an order, copy the fields ChatPilot actually sends into your CRM and confirm the order in the thread.

`message.received` has `senderId` and `source`. It does not include a name or phone. `order.created` adds `customerName`, `customerPhone`, and `customerAddress` when the shop collected them. `backfillCustomers` walks `customers.listAll` for the fields on the customer record. The API does not return internal notes or `pageId`, and this example does not invent them.

The order confirmation uses `Idempotency-Key: order-<event.id>`. A redelivery that arrives before the first call finishes, or after a crash, does not send a second shop message. The in-memory id set skips the work once the first call has succeeded. If the CRM or the send fails, the handler returns 500 and does not remember the id, so ChatPilot's retry can try again.

`MemoryCrm` is the stand-in. `HttpCrm` posts the same object to `CRM_URL`. That request does not include the ChatPilot API key.

Runtime: Node.js 18 or newer.

## Setup

Build the SDK in the repository root, then:

```bash
cd examples/crm-integration
npm install
cp .env.example .env
npm test
CHATPILOT_EXAMPLE_LISTEN=1 CHATPILOT_API_KEY=... CHATPILOT_WEBHOOK_SECRET=... npm start
```

`npm test` does not call ChatPilot or a real CRM. The webhook path is `POST /webhooks/chatpilot`.

- REST API: [chatpilot.vn/docs/api-integration](https://chatpilot.vn/docs/api-integration)
- Product: [chatpilot.vn](https://chatpilot.vn)
