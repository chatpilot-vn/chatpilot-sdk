# Cross-repository contract

`chatpilot-sdk` owns the TypeScript client, this repository's docs, the npm package, and the examples. The main ChatPilot application owns the production API, the public Developer Hub, and the files below. Do not copy those files into this repository.

## Published by the main site

Checked from this repository while the SDK docs were updated. Each URL returned the ChatPilot document, not an error page.

| Resource           | URL                                                            |
| ------------------ | -------------------------------------------------------------- |
| SDK documentation  | https://chatpilot.vn/docs/sdk                                  |
| Developer hub      | https://chatpilot.vn/developers                                |
| Example gallery    | https://chatpilot.vn/developers/examples                       |
| REST API           | https://chatpilot.vn/docs/api-integration                      |
| OpenAPI            | https://chatpilot.vn/openapi.json                              |
| Postman collection | https://chatpilot.vn/postman/chatpilot.postman_collection.json |

`package.json` `homepage` is the SDK documentation. `npm run check:contract` fetches the OpenAPI URL. Pass `--strict` in a release check if a missing spec should fail the command. The weekly workflow is non-blocking.

If a URL starts returning an error page, remove it from the README rather than leaving a dead link. Do not commit a snapshot of the spec or the Postman collection here.

## What stays aligned

- Production base URL: `https://api.chatpilot.vn`.
- npm package: `@chatpilot/sdk`. The version in `package.json` is the version `src/version.ts` sends as `X-ChatPilot-SDK`.
- Runtimes: Node.js 18+, Bun, Deno, Cloudflare Workers, and Vercel. Browsers are unsupported.
- Webhook events this SDK verifies and types: `message.received`, `message.sent`, `order.created`.
- Example paths in this repository: `examples/nodejs`, `examples/nextjs`, `examples/nestjs`, `examples/webhook-receiver`, `examples/crm-integration`, `examples/product-sync`, `examples/cloudflare-workers`, `examples/n8n`.

## GitHub organization profile

The organization README lives in the [chatpilot-vn/.github](https://github.com/chatpilot-vn/.github) repository at `profile/README.md`. It does not live in this SDK repository.

GitHub has no API for pinning an organization repository. A owner opens https://github.com/chatpilot-vn, chooses **Pin**, and pins `chatpilot-vn/chatpilot-sdk`.

The social preview source is `.github/assets/social-preview.svg`. GitHub does not accept that image through the API. Export a 1280×640 PNG and upload it under the repository **Settings → General → Social preview**.
