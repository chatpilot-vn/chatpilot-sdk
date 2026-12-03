# Security policy

ChatPilot API keys and webhook secrets are credentials. Do not open a public issue that contains a key, a webhook secret, a customer payload, or an internal URL.

## Report a vulnerability

Email [support@ndevation.com](mailto:support@ndevation.com) with:

- a description of the issue and the version you tested
- steps to reproduce, or a proof of concept that does not include live customer data
- the impact you believe it has

You can also use [private vulnerability reporting](https://github.com/chatpilot-vn/chatpilot-sdk/security/advisories/new) once it is enabled on [chatpilot-vn/chatpilot-sdk](https://github.com/chatpilot-vn/chatpilot-sdk). Please give the maintainers a chance to respond before any public disclosure.

## Supported versions

Security fixes are published for the current minor of `0.x` until `1.0.0`. After `1.0.0`, the current minor receives fixes.

## What belongs in this SDK

The SDK runs on a server, worker, or edge runtime. It sends `X-API-Key` and verifies webhook HMAC signatures. It does not log the API key, and error messages redact a key that the API happens to echo.
