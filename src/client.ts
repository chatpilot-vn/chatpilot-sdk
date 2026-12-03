import { DEFAULT_BASE_URL, DEFAULT_MAX_RETRIES, DEFAULT_TIMEOUT_MS } from "./core/constants.js";
import { ChatPilotError } from "./core/errors.js";
import { HttpClient } from "./core/http.js";
import { ChatResource } from "./resources/chat.js";
import { ConversationsResource } from "./resources/conversations.js";
import { CustomersResource } from "./resources/customers.js";
import { FaqsResource } from "./resources/faqs.js";
import { ProductsResource } from "./resources/products.js";
import { ServicesResource } from "./resources/services.js";
import { assertServerRuntime } from "./runtime/environment.js";
import type { ChatPilotOptions } from "./types.js";

interface ProcessLike {
  env?: Record<string, string | undefined> | undefined;
}

/**
 * Server-side client for the ChatPilot External API.
 *
 * The API key is a secret. Do not construct this client in a browser or mobile app.
 * One key is scoped to a single Page, so methods do not take a `pageId`.
 *
 * @example
 * import ChatPilot from "@chatpilot/sdk";
 *
 * const client = new ChatPilot({ apiKey: process.env.CHATPILOT_API_KEY });
 * const reply = await client.chat.send({
 *   senderId: "user_123",
 *   message: "Shop còn size M không?",
 * });
 */
export class ChatPilot {
  readonly chat: ChatResource;
  readonly conversations: ConversationsResource;
  readonly customers: CustomersResource;
  readonly products: ProductsResource;
  readonly services: ServicesResource;
  readonly faqs: FaqsResource;

  constructor(options: ChatPilotOptions = {}) {
    assertServerRuntime();
    const apiKey = resolveApiKey(options.apiKey);
    const http = new HttpClient({
      apiKey,
      baseUrl: options.baseUrl ?? DEFAULT_BASE_URL,
      timeout: options.timeout ?? DEFAULT_TIMEOUT_MS,
      maxRetries: options.maxRetries ?? DEFAULT_MAX_RETRIES,
      fetch: options.fetch,
      defaultHeaders: options.defaultHeaders,
    });
    this.chat = new ChatResource(http);
    this.conversations = new ConversationsResource(http);
    this.customers = new CustomersResource(http);
    this.products = new ProductsResource(http);
    this.services = new ServicesResource(http);
    this.faqs = new FaqsResource(http);
  }
}

export default ChatPilot;

function resolveApiKey(apiKey: string | undefined): string {
  const value = (apiKey === undefined ? readEnv("CHATPILOT_API_KEY") : apiKey)?.trim();
  if (!value) {
    throw new ChatPilotError(
      "Missing API key. Pass apiKey to the ChatPilot constructor or set CHATPILOT_API_KEY.",
    );
  }
  return value;
}

function readEnv(name: string): string | undefined {
  const env = (globalThis as { process?: ProcessLike }).process?.env;
  const value = env?.[name];
  return typeof value === "string" ? value : undefined;
}
