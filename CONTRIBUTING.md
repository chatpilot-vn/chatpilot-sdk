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
- If `NPM_TOKEN` is unset and there are no changesets, publish is skipped.

[`@chatpilot/sdk`](https://www.npmjs.com/package/@chatpilot/sdk) is public. `0.1.0` is the current release. Later versions still publish from this workflow, which needs:

- a repository secret `NPM_TOKEN` with permission to publish `@chatpilot/sdk`
- the public repository [chatpilot-vn/chatpilot-sdk](https://github.com/chatpilot-vn/chatpilot-sdk), which npm provenance requires

`src/version.ts` is rewritten by `scripts/sync-version.mjs` during `npm run version-packages`. Do not edit that file by hand.

## Repository settings

Maintainers should enable, outside this tree:

- secret scanning and push protection
- Dependabot (the config is in `.github/dependabot.yml`)
- branch protection on `main`: require the CI workflow, and disallow force-pushes

## Examples

Each directory under `examples/` (except `examples/n8n`) has its own `package.json`. Build the SDK first, then:

```bash
npm run build
npm run check:examples
npm run check:n8n
```

`check:examples` installs, typechecks, and tests every example. Tests use a mock `fetch` or a locally signed webhook. They do not call `api.chatpilot.vn` and they do not need a real key.

n8n workflows are JSON templates. `check:n8n` rejects credential material and checks that ChatPilot URLs match `contract/sdk-operations.json`. It also runs the signature helper against a body signed the same way the SDK verifies.

## Trusted publishing

npm can publish this package from GitHub Actions with OIDC instead of a long-lived token. The release workflow already requests `id-token: write`, and `publishConfig.provenance` is set.

To switch, after a maintainer approves it:

1. On npmjs.com, open `@chatpilot/sdk` → Settings → Trusted Publisher.
2. Add GitHub Actions for `chatpilot-vn/chatpilot-sdk`, workflow `release.yml`.
3. Publish once that way, then delete the `NPM_TOKEN` secret.

Until that publisher exists, the workflow keeps using `NPM_TOKEN`. Do not remove the secret first.

## Smoke test

`scripts/smoke.mjs` calls `GET /v1/conversations` with `CHATPILOT_API_KEY`. It does not send a chat message, so it does not spend AI credit. A staging base URL, when the ChatPilot team provides one, goes in `CHATPILOT_BASE_URL`. Never commit the key.
