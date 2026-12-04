import { AuthenticationError, RateLimitError, type ChatPilot } from "@chatpilot/sdk";
import type { ConversationSource } from "@chatpilot/sdk";

export interface ListedConversation {
  id: string;
  source: ConversationSource;
}

export async function listConversations(
  client: ChatPilot,
  source?: ConversationSource,
): Promise<ListedConversation[]> {
  const found: ListedConversation[] = [];
  for await (const conversation of client.conversations.listAll(source ? { source } : {})) {
    found.push({ id: conversation.id, source: conversation.source });
  }
  return found;
}

export type AskResult =
  | { ok: true; conversationId: string; replies: string[] }
  | { ok: false; kind: "rate_limit"; retryAfter?: number }
  | { ok: false; kind: "auth" };

export async function ask(
  client: ChatPilot,
  senderId: string,
  message: string,
): Promise<AskResult> {
  try {
    const reply = await client.chat.send({ senderId, message });
    return {
      ok: true,
      conversationId: reply.conversationId,
      replies: reply.messages.map((item) => item.content),
    };
  } catch (error) {
    if (error instanceof RateLimitError) {
      return { ok: false, kind: "rate_limit", retryAfter: error.retryAfter };
    }
    if (error instanceof AuthenticationError) return { ok: false, kind: "auth" };
    throw error;
  }
}
