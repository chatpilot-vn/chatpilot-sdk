import { BadRequestException, Body, Controller, Inject, Post, UseFilters } from "@nestjs/common";
import { ChatPilotExceptionFilter } from "./chatpilot.filter.js";
import { ChatPilotService } from "./chatpilot.service.js";

interface ChatBody {
  senderId?: unknown;
  message?: unknown;
}

@Controller()
@UseFilters(ChatPilotExceptionFilter)
export class ChatController {
  constructor(@Inject(ChatPilotService) private readonly chatpilot: ChatPilotService) {}

  @Post("api/chat")
  async chat(@Body() body: ChatBody) {
    const senderId = typeof body.senderId === "string" ? body.senderId : "";
    const message = typeof body.message === "string" ? body.message : "";
    if (!senderId || !message) {
      throw new BadRequestException("senderId and message are required.");
    }
    const reply = await this.chatpilot.client.chat.send({ senderId, message });
    return { conversationId: reply.conversationId, messages: reply.messages };
  }
}
