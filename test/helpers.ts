import { ChatPilot } from "../src/client.js";
import type { ChatPilotOptions } from "../src/types.js";

export const API_KEY = `cpk_${"a".repeat(48)}`;
export const BASE_URL = "https://api.chatpilot.test";

export function createClient(overrides: ChatPilotOptions = {}): ChatPilot {
  return new ChatPilot({
    apiKey: API_KEY,
    baseUrl: BASE_URL,
    maxRetries: 0,
    timeout: 5_000,
    ...overrides,
  });
}
