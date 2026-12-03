import type { HttpClient } from "../core/http.js";
import { pickDefined } from "../core/pick.js";
import type { ChatSendParams, ChatSendResponse, RequestOptions, SenderInfo } from "../types.js";

const SENDER_INFO_KEYS = ["name", "phone", "email"] as const;

/**
 * Send an end-user message and wait for the AI reply.
 *
 * The SDK generates an `Idempotency-Key` for this POST and reuses it if the call is retried.
 */
export class ChatResource {
  constructor(private readonly http: HttpClient) {}

  /**
   * `POST /v1/chat/messages`.
   *
   * A thread with `source: "api"` is created for `senderId` when one does not exist yet.
   * `messages` is empty when the AI decides not to answer.
   *
   * @example
   * const reply = await client.chat.send({
   *   senderId: "user_123",
   *   message: "Shop còn size M không?",
   * });
   */
  send(params: ChatSendParams, options?: RequestOptions): Promise<ChatSendResponse> {
    return this.http.request({
      method: "POST",
      path: "/v1/chat/messages",
      body: buildChatBody(params),
      options,
      idempotency: "auto",
    });
  }
}

function buildChatBody(params: ChatSendParams): Record<string, unknown> {
  const body: Record<string, unknown> = {
    senderId: params.senderId,
    message: params.message,
  };
  if (params.imageUrls !== undefined) body.imageUrls = [...params.imageUrls];
  if (params.senderInfo !== undefined) {
    const senderInfo = pickDefined<SenderInfo, (typeof SENDER_INFO_KEYS)[number]>(
      params.senderInfo,
      SENDER_INFO_KEYS,
    );
    if (Object.keys(senderInfo).length > 0) body.senderInfo = senderInfo;
  }
  return body;
}
