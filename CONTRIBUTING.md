# Contributing

Thanks for helping improve `@chatpilot/sdk`.

## Setup

```bash
npm install
npm test
npm run build
```

Node.js 18 or newer is required. CI runs lint, typecheck, tests, and the build on Node 18, 20, and 22.

## Pull requests

- Add a changeset for every change to the public API: `npx changeset`.
- Before `1.0.0`, a breaking change bumps the **minor** version. From `1.0.0`, breaking changes bump the major.
- Do not commit API keys, webhook secrets, internal URLs, or real customer data. Tests use fake fixtures.
- Keep request bodies limited to fields declared in `src/types.ts`. The API rejects unknown body fields.
- Do not strip unknown fields from responses. The API adds fields without a major version.

## Release

Merging to `main` runs `.github/workflows/release.yml`.

- If the branch contains changesets, the workflow opens a "Version Packages" pull request.
- If it does not, and the `NPM_TOKEN` secret is set, `changeset publish` publishes the current version to npm with provenance and tags `vX.Y.Z`. The workflow then creates a GitHub Release for that tag.
- If `NPM_TOKEN` is unset and there are no changesets, publish is skipped. The `@chatpilot` npm organization has to exist first; without it npm returns 404.

Publishing needs:

- an npm organization named `chatpilot` (the scope was unregistered when this repository was created)
- a repository secret `NPM_TOKEN` with permission to publish `@chatpilot/sdk`
- the public repository [chatpilot-vn/chatpilot-sdk](https://github.com/chatpilot-vn/chatpilot-sdk), which npm provenance requires

`src/version.ts` is rewritten by `scripts/sync-version.mjs` during `npm run version-packages`. Do not edit that file by hand.

## Repository settings

Maintainers should enable, outside this tree:

- secret scanning and push protection
- Dependabot (the config is in `.github/dependabot.yml`)
- branch protection on `main`: require the CI workflow, and disallow force-pushes

## Smoke test

`scripts/smoke.mjs` calls `GET /v1/conversations` with `CHATPILOT_API_KEY`. It does not send a chat message, so it does not spend AI credit. A staging base URL, when the ChatPilot team provides one, goes in `CHATPILOT_BASE_URL`. Never commit the key.
