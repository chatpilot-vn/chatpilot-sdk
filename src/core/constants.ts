/** Production API origin documented at https://chatpilot.vn/docs/api-integration. */
export const DEFAULT_BASE_URL = "https://api.chatpilot.vn";

/** Chat calls an LLM, so the default is intentionally generous. */
export const DEFAULT_TIMEOUT_MS = 60_000;

/** Retries after the first attempt. `2` means three attempts in total. */
export const DEFAULT_MAX_RETRIES = 2;

export const SDK_NAME = "chatpilot-sdk";

/** Sent on every request so ChatPilot can see which SDK version is calling. */
export const SDK_HEADER = "X-ChatPilot-SDK";

export const API_KEY_HEADER = "X-API-Key";

export const IDEMPOTENCY_HEADER = "Idempotency-Key";

/** Caps a `Retry-After` wait so a bad header cannot stall the process for hours. */
export const MAX_RETRY_AFTER_MS = 60_000;

export const MAX_BACKOFF_MS = 10_000;
