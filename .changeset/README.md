# Changesets

Every pull request that changes the public API needs a changeset:

```bash
npx changeset
```

Before `1.0.0`, choose **minor** for a breaking change and **patch** for a compatible fix. A new feature is a minor. See `CONTRIBUTING.md`.

Commit `config.json`, this note, and the changeset markdown files.
