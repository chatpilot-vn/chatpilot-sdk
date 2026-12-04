# Product synchronization

Copy a catalog you already maintain into ChatPilot without creating a second row for the same SKU.

`GET /v1/products` returns the whole array, not pages. This script matches on `sku`:

- Missing SKU: `products.create`.
- Same SKU, `source: "local"`, and a changed name, price, or description: `products.update` with only those fields.
- Same SKU and the same fields: no request.
- `source` other than `"local"` (for example `sapo`): skipped. Edit those products in the source system. A local update would be rejected or overwritten.

A repeated SKU in one file updates the row created earlier in that run instead of posting a second product. `--dry-run` counts the same actions and does not call create or update. A failure on one row increments `errors` and the next row still runs. A failure of the initial list stops the script.

The external source can be a JSON array, `{ "items": [] }`, or a CSV with the header `sku,name,price,description`. Do not put commas inside CSV cells. `collectPages` walks a paged source, up to 100 pages, when the catalog is not a single file.

Runtime: Node.js 18 or newer.

## Setup

Build the SDK in the repository root, then:

```bash
cd examples/product-sync
npm install
cp .env.example .env
npm test
CHATPILOT_API_KEY=... npm start -- catalog.example.json --dry-run
CHATPILOT_API_KEY=... npm start -- catalog.example.json
```

`npm test` uses a mock `fetch`. Creating products counts against the shop's catalog quota on a real key. See the [API docs](https://chatpilot.vn/docs/api-integration) and [ChatPilot](https://chatpilot.vn).
