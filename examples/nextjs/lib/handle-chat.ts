import {
  AuthenticationError,
  BadRequestError,
  ChatPilotTimeoutError,
  PermissionDeniedError,
  RateLimitError,
  type ChatPilot,
} from "@chatpilot/sdk";

export interface ChatResult {
  status: number;
  body: {
    error?: string;
    conversationId?: string;
    messages?: { role: "assistant"; content: string }[];
  };
}

export async function handleChat(input: {
  message: unknown;
  senderId: string;
  client: ChatPilot;
}): Promise<ChatResult> {
  if (
    typeof input.message !== "string" ||
    input.message.trim().length === 0 ||
    input.message.length > 32_000
  ) {
    return { status: 400, body: { error: "Enter a message up to 32,000 characters." } };
  }
  try {
    const reply = await input.client.chat.send({
      senderId: input.senderId,
      message: input.message,
    });
    return {
      status: 200,
      body: {
        conversationId: reply.conversationId,
        messages: reply.messages.map((item) => ({ role: item.role, content: item.content })),
      },
    };
  } catch (error) {
    if (error instanceof RateLimitError) {
      return { status: 429, body: { error: "Too many requests. Try again shortly." } };
    }
    if (error instanceof ChatPilotTimeoutError) {
      return { status: 504, body: { error: "The assistant took too long." } };
    }
    if (error instanceof BadRequestError) {
      return { status: 400, body: { error: "The message was rejected." } };
    }
    if (error instanceof AuthenticationError || error instanceof PermissionDeniedError) {
      return { status: 502, body: { error: "Chat is unavailable." } };
    }
    return { status: 502, body: { error: "Chat is unavailable." } };
  }
}
