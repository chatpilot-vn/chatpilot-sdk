# n8n workflows for ChatPilot

Importable workflows for the [ChatPilot External API](https://chatpilot.vn/docs/api-integration). They use the public REST API and the webhook events this SDK verifies: `message.received`, `message.sent`, and `order.created`. This is not an n8n community node.

| File                          | What it does                                                                         |
| ----------------------------- | ------------------------------------------------------------------------------------ |
| `receive-webhook.json`        | Verifies `X-ChatPilot-Signature`, remembers `event.id`, and answers 200 or 401.      |
| `order-to-google-sheets.json` | Appends a new `order.created` event to a Google Sheet.                               |
| `order-notification.json`     | Posts that order to Slack and Telegram. Disable the branch you do not use.           |
| `product-sync.json`           | Reads an external catalog, then creates or updates ChatPilot products by SKU.        |
| `crm-integration.json`        | Upserts a CRM contact from a message or order, and sends one shop message per order. |

## Import

In n8n: **Workflows → Import from file**. Then attach credentials. The JSON files contain no API keys, webhook secrets, or account ids.

## Credentials

Create a Header Auth credential:

- Name: `X-API-Key`
- Value: the ChatPilot API key (`cpk_` plus 48 hex characters)

Attach it to every **HTTP Request** node whose URL is `https://api.chatpilot.vn`. Do not attach it to `https://crm.example.com` or `https://example.com`.

Google Sheets, Slack, and Telegram use their own n8n credentials. Set these environment variables on the n8n host:

| Variable                   | Used by                                                                       |
| -------------------------- | ----------------------------------------------------------------------------- |
| `CHATPILOT_WEBHOOK_SECRET` | Signature check. The same secret as the API token in the ChatPilot dashboard. |
| `GOOGLE_SHEET_ID`          | Order sheet. The first row needs the column names in the workflow.            |
| `SLACK_CHANNEL`            | Channel name, without a secret.                                               |
| `TELEGRAM_CHAT_ID`         | Chat id, without a bot token. The token stays in the Telegram credential.     |

## Webhook security

ChatPilot signs the raw body. The Webhook node enables **Raw body**. The Code node verifies HMAC-SHA256 over `t + "." + rawBody`, with a tolerance of 300 seconds, which is the same input `@chatpilot/sdk/webhooks` uses.

Self-hosted n8n must be started with:

```bash
export NODE_FUNCTION_ALLOW_BUILTIN=crypto
```

n8n Cloud blocks `require("crypto")`. On Cloud, verify the webhook in [examples/webhook-receiver](../webhook-receiver) and forward only events that passed.

A failed check responds **401** and does not continue. A valid event responds **200** before the sheet, Slack, or CRM call, so a slow downstream system does not make ChatPilot retry. Duplicate `event.id` values are stored in the workflow static data and skipped. That memory is per n8n process. Use an external store if more than one n8n instance receives the same webhook.

Point the ChatPilot token's webhook URL at the production URL n8n shows on the Webhook node.

## Product sync

`GET /v1/products` returns an array, not pages. The external catalog is `https://example.com/catalog/products`. Replace that URL with your source. The source may be a JSON array or `{ "items": [] }`.

The diff skips products whose `source` is not `"local"` (those are owned by Sapo or another sync), skips unchanged rows, and sends `Idempotency-Key: product-<sku>` on create. Run it when the catalog changes. It does not delete products that disappeared from the source.

## Errors

Header Auth and the ChatPilot key stay in n8n credentials, not in the workflow JSON. A `429` from ChatPilot is the documented limit of 60 requests per 60 seconds per IP. Re-run the manual product sync after it clears. Do not turn off the idempotency header: a second `POST` without it can send a second shop message.

## Regenerate

The JSON files are generated from `build-workflows.mjs` so the signature function stays identical to `verify-signature.js`.

```bash
node examples/n8n/build-workflows.mjs
```
