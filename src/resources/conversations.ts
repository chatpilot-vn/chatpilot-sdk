import type { HttpClient } from "../core/http.js";
import { paginate } from "../core/pagination.js";
import { pathId } from "../core/path.js";
import { pickDefined } from "../core/pick.js";
import type {
  Conversation,
  ConversationList,
  ListConversationsParams,
  ListMessagesParams,
  MessageList,
  RequestOptions,
  SendConversationMessageParams,
  SendConversationMessageResponse,
  ThreadMessage,
} from "../types.js";

const LIST_KEYS = ["page", "limit", "source"] as const;
const MESSAGE_KEYS = ["page", "limit"] as const;
const SEND_KEYS = ["content", "imageUrls"] as const;

/** Read threads on the Page and send a shop message without calling the AI. */
export class ConversationsResource {
  constructor(private readonly http: HttpClient) {}

  /**
   * `GET /v1/conversations`.
   *
   * `lastMessage` and `counts` are not a stable shape yet. See the type docs.
   *
   * @example
   * const page = await client.conversations.list({ source: "api", limit: 20 });
   */
  list(params: ListConversationsParams = {}, options?: RequestOptions): Promise<ConversationList> {
    return this.http.request({
      method: "GET",
      path: "/v1/conversations",
      query: pickDefined(params, LIST_KEYS),
      options,
    });
  }

  /**
   * Walk every conversation, following `page` until `totalPages`.
   * Starts at `params.page` or 1.
   *
   * @example
   * for await (const conversation of client.conversations.listAll({ source: "api" })) {
   *   console.log(conversation.id);
   * }
   */
  listAll(
    params: ListConversationsParams = {},
    options?: RequestOptions,
  ): AsyncGenerator<Conversation> {
    const start = params.page ?? 1;
    return paginate(async (page) => {
      const result = await this.list({ ...params, page }, options);
      return { items: result.conversations, totalPages: result.totalPages };
    }, start);
  }

  /**
   * `GET /v1/conversations/:conversationId/messages`.
   *
   * Page 1 is the newest page. Messages inside a page are ordered newest first.
   * A thread that belongs to another Page returns 404.
   *
   * @example
   * const history = await client.conversations.listMessages("conv_123", { limit: 50 });
   */
  listMessages(
    conversationId: string,
    params: ListMessagesParams = {},
    options?: RequestOptions,
  ): Promise<MessageList> {
    return this.http.request({
      method: "GET",
      path: `/v1/conversations/${pathId(conversationId, "conversationId")}/messages`,
      query: pickDefined(params, MESSAGE_KEYS),
      options,
    });
  }

  /**
   * Walk every message in the thread, newest page first.
   *
   * @example
   * for await (const message of client.conversations.listAllMessages("conv_123")) {
   *   console.log(message.role, message.content);
   * }
   */
  listAllMessages(
    conversationId: string,
    params: ListMessagesParams = {},
    options?: RequestOptions,
  ): AsyncGenerator<ThreadMessage> {
    const start = params.page ?? 1;
    return paginate(async (page) => {
      const result = await this.listMessages(conversationId, { ...params, page }, options);
      return { items: result.messages, totalPages: result.totalPages };
    }, start);
  }

  /**
   * `POST /v1/conversations/:conversationId/messages`.
   *
   * Sends as the shop and does not call the AI. `imageUrls` are only delivered when
   * the conversation source is `"api"`.
   *
   * A 422 from the channel (`RECIPIENT_UNREACHABLE`, `PAGE_MESSAGING_RESTRICTED`,
   * `THREAD_CONTROLLED_BY_OTHER_APP`, `CHANNEL_TOKEN_INVALID`) is not retried.
   * `CHANNEL_SEND_FAILED` (502) can be retried with the same idempotency key.
   *
   * @example
   * await client.conversations.sendMessage("conv_123", {
   *   content: "Đơn đã giao — cảm ơn bạn.",
   * });
   */
  sendMessage(
    conversationId: string,
    params: SendConversationMessageParams,
    options?: RequestOptions,
  ): Promise<SendConversationMessageResponse> {
    return this.http.request({
      method: "POST",
      path: `/v1/conversations/${pathId(conversationId, "conversationId")}/messages`,
      body: pickDefined(params, SEND_KEYS),
      options,
      idempotency: "auto",
    });
  }
}
