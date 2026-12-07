import { Inject, Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import ChatPilot from "@chatpilot/sdk";

@Injectable()
export class ChatPilotService {
  readonly client: ChatPilot;

  constructor(@Inject(ConfigService) config: ConfigService) {
    const baseUrl = config.get<string>("CHATPILOT_BASE_URL");
    this.client = new ChatPilot({
      apiKey: config.get<string>("CHATPILOT_API_KEY"),
      ...(baseUrl ? { baseUrl } : {}),
    });
  }
}
