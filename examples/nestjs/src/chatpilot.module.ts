import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import type { DynamicModule } from "@nestjs/common";
import { ChatController } from "./chat.controller.js";
import { ChatPilotService } from "./chatpilot.service.js";
import { WebhookController } from "./webhook.controller.js";

@Module({})
export class ChatPilotModule {
  static forRootAsync(): DynamicModule {
    return {
      module: ChatPilotModule,
      imports: [ConfigModule.forRoot()],
      providers: [ChatPilotService],
      controllers: [ChatController, WebhookController],
      exports: [ChatPilotService],
    };
  }
}
