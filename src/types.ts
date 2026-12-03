/**
 * Channel a conversation belongs to.
 * An API-created thread uses `"api"` and is keyed by `senderId`.
 */
export type ConversationSource = "facebook" | "instagram" | "zalo" | "tiktok" | "web" | "api";

export type FetchLike = typeof fetch;

/** Per-call overrides. Every resource method accepts this as its last argument. */
export interface RequestOptions {
  /** Milliseconds before the attempt is aborted. Overrides the client timeout. */
  timeout?: number;
  /** Cancels the attempt and any retry wait. An aborted request is not retried. */
  signal?: AbortSignal;
  /** Retries after the first attempt. Overrides the client value. */
  maxRetries?: number;
  /** Extra headers. `X-API-Key` is always the key from the client. */
  headers?: Record<string, string>;
}

export interface ChatPilotOptions {
  /**
   * API key for one Page (`cpk_` + 48 hex characters).
   * When omitted, the SDK reads `CHATPILOT_API_KEY` if `process` exists.
   * The key is a secret. Use this SDK on a server, worker, or edge runtime, never in a browser.
   */
  apiKey?: string;
  /**
   * Override the API origin. Defaults to `https://api.chatpilot.vn`.
   * A staging origin was not published in the public docs; pass it here when the team provides one.
   */
  baseUrl?: string;
  /** Default timeout in milliseconds. Defaults to 60 seconds. */
  timeout?: number;
  /** Default retries after the first attempt. Defaults to 2. */
  maxRetries?: number;
  /** `fetch` implementation. Useful for tests and proxies. */
  fetch?: FetchLike;
  /** Headers sent on every request, underneath per-call headers. */
  defaultHeaders?: Record<string, string>;
}

export interface SenderInfo {
  name?: string;
  phone?: string;
  email?: string;
}

export interface ChatSendParams {
  /** Your system's user id. Max 512 characters. The same id reuses one `source: "api"` thread. */
  senderId: string;
  /** Max 32,000 characters. */
  message: string;
  /** Up to 20 public http(s) URLs. The public API docs require https. Each URL max 2,048 characters. */
  imageUrls?: string[];
  senderInfo?: SenderInfo;
}

export interface AssistantMessage {
  role: "assistant";
  content: string;
  imageUrls?: string[];
}

export interface ChatSendResponse {
  conversationId: string;
  /** Empty when the AI chooses not to reply. The AI may return several messages. */
  messages: AssistantMessage[];
}

export interface SendConversationMessageParams {
  /** Max 32,000 characters. */
  content: string;
  /** Only delivered when the conversation `source` is `"api"`. */
  imageUrls?: string[];
}

export interface ConversationMessage {
  id: string;
  conversationId: string;
  source: ConversationSource;
  senderId: string;
  role: "assistant";
  content: string;
  imageUrls?: string[];
  createdAt: string;
}

export interface SendConversationMessageResponse {
  message: ConversationMessage;
}

export interface Conversation {
  id: string;
  senderId: string;
  source: ConversationSource;
  aiEnabled: boolean;
  aiPausedUntil?: string | null;
  /**
   * The latest message on the thread.
   * The payload shape is not stable in the public API yet. Treat it as untyped.
   */
  lastMessage?: unknown;
  createdAt: string;
  updatedAt: string;
}

export interface ListConversationsParams {
  /** Page number, starting at 1. The server default is 1. */
  page?: number;
  /** Page size. The server default is 20 and the maximum is 100. */
  limit?: number;
  source?: ConversationSource;
}

export interface ConversationList {
  conversations: Conversation[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  /**
   * Conversation totals keyed by source.
   * The exact key set is not stable in the public API yet.
   */
  counts: Record<string, number>;
}

export interface ConversationSummary {
  id: string;
  senderId: string;
  source: ConversationSource;
  aiEnabled: boolean;
  aiPausedUntil?: string | null;
}

export interface ThreadMessage {
  id: string;
  senderId: string;
  role: "user" | "assistant";
  content: string;
  imageUrls?: string[];
  createdAt: string;
}

export interface ListMessagesParams {
  /**
   * Page number, starting at 1.
   * Page 1 is the newest page. Messages within a page are ordered newest first.
   */
  page?: number;
  /** Page size. The server default is 50 and the maximum is 100. */
  limit?: number;
}

export interface MessageList {
  conversation: ConversationSummary;
  messages: ThreadMessage[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ListCustomersParams {
  /** Match a name or phone number. */
  search?: string;
  source?: ConversationSource;
  tag?: string;
  /** Integer greater than or equal to 1. */
  page?: number;
  /** Integer greater than or equal to 1. The server default is 20. */
  limit?: number;
}

export interface Customer {
  id: string;
  senderId: string;
  source: ConversationSource;
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  birthday?: string;
  gender?: string;
  tags?: string[];
  totalBookings: number;
  totalCompletedBookings: number;
  firstContactAt: string;
  lastContactAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerList {
  customers: Customer[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface ProductCreateParams {
  /** Max 200 characters. */
  name: string;
  /** Greater than or equal to 0. */
  price: number;
  /** Max 2,000 characters. */
  description?: string;
  currency?: string;
  /** The server enforces the image cap for the Page plan. The SDK does not. */
  imageUrls?: string[];
  /** Max 100 characters. */
  sku?: string;
  /** At most 10 tags, each at most 50 characters. */
  tags?: string[];
}

export interface ProductUpdateParams {
  name?: string;
  price?: number;
  description?: string;
  currency?: string;
  imageUrls?: string[];
  sku?: string;
  tags?: string[];
  isActive?: boolean;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  price: number;
  currency?: string;
  imageUrls: string[];
  sku?: string;
  isActive: boolean;
  tags?: string[];
  /** `"local"`, or a sync source such as `"sapo"`. More sources may appear. */
  source: string;
  externalCode?: string;
  stockOnHand?: number;
  stockReserved?: number;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceCreateParams {
  /** Max 200 characters. */
  name: string;
  /** Max 2,000 characters. */
  description?: string;
  /** At most 3 image URLs. */
  imageUrls?: string[];
}

export interface ServiceUpdateParams {
  name?: string;
  description?: string;
  imageUrls?: string[];
  isActive?: boolean;
}

export interface Service {
  id: string;
  name: string;
  description?: string;
  imageUrls: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FaqCreateParams {
  /** 1–500 characters. Must not be empty. */
  question: string;
  /** 1–5,000 characters. Must not be empty. */
  answer: string;
  /** Max 100 characters. */
  category?: string;
  imageUrls?: string[];
  /** Display order. Greater than or equal to 0. */
  order?: number;
}

export interface FaqUpdateParams {
  question?: string;
  answer?: string;
  category?: string;
  imageUrls?: string[];
  order?: number;
  isActive?: boolean;
}

export interface Faq {
  id: string;
  question: string;
  answer: string;
  category?: string;
  imageUrls: string[];
  isActive: boolean;
  order?: number;
  createdAt: string;
  updatedAt: string;
}

export interface DeleteResult {
  success: boolean;
}

export interface WebhookMessageData {
  conversationId: string;
  senderId: string;
  source: ConversationSource;
  role: "user" | "assistant";
  content: string;
  imageUrls?: string[];
}

export interface WebhookOrderCreatedData {
  conversationId?: string;
  bookingId: string;
  type: "service" | "product";
  itemId: string;
  itemName: string;
  senderId: string;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  quantity: number;
  unitPrice?: number;
  note?: string;
  voucherCode?: string;
  status: string;
  createdAt: string;
}

export interface WebhookMessageReceivedEvent {
  id: string;
  event: "message.received";
  timestamp: string;
  data: WebhookMessageData & { role: "user" };
}

export interface WebhookMessageSentEvent {
  id: string;
  event: "message.sent";
  timestamp: string;
  data: WebhookMessageData & { role: "assistant" };
}

export interface WebhookOrderCreatedEvent {
  id: string;
  event: "order.created";
  timestamp: string;
  data: WebhookOrderCreatedData;
}

/**
 * An event name this SDK version does not know yet.
 * `constructWebhookEvent` returns this shape instead of throwing.
 */
export interface WebhookUnknownEvent {
  id: string;
  event: string;
  timestamp: string;
  data: unknown;
}

export type WebhookEvent =
  | WebhookMessageReceivedEvent
  | WebhookMessageSentEvent
  | WebhookOrderCreatedEvent
  | WebhookUnknownEvent;
