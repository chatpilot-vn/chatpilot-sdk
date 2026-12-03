export { ChatPilot, default } from "./client.js";
export { VERSION } from "./version.js";
export {
  AuthenticationError,
  BadRequestError,
  ChatPilotAPIError,
  ChatPilotConnectionError,
  ChatPilotError,
  ChatPilotTimeoutError,
  ConflictError,
  InternalServerError,
  NotFoundError,
  PermissionDeniedError,
  RateLimitError,
  UnprocessableEntityError,
} from "./core/errors.js";
export type { APIErrorInit } from "./core/errors.js";
export { ChatResource } from "./resources/chat.js";
export { ConversationsResource } from "./resources/conversations.js";
export { CustomersResource } from "./resources/customers.js";
export { FaqsResource } from "./resources/faqs.js";
export { ProductsResource } from "./resources/products.js";
export { ServicesResource } from "./resources/services.js";
export type {
  AssistantMessage,
  ChatPilotOptions,
  ChatSendParams,
  ChatSendResponse,
  Conversation,
  ConversationList,
  ConversationMessage,
  ConversationSource,
  ConversationSummary,
  Customer,
  CustomerList,
  DeleteResult,
  Faq,
  FaqCreateParams,
  FaqUpdateParams,
  FetchLike,
  ListConversationsParams,
  ListCustomersParams,
  ListMessagesParams,
  MessageList,
  Product,
  ProductCreateParams,
  ProductUpdateParams,
  RequestOptions,
  SendConversationMessageParams,
  SendConversationMessageResponse,
  SenderInfo,
  Service,
  ServiceCreateParams,
  ServiceUpdateParams,
  ThreadMessage,
  WebhookEvent,
  WebhookMessageData,
  WebhookMessageReceivedEvent,
  WebhookMessageSentEvent,
  WebhookOrderCreatedData,
  WebhookOrderCreatedEvent,
  WebhookUnknownEvent,
} from "./types.js";
