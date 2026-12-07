import { BadRequestException, Controller, Headers, Inject, Post, Req } from "@nestjs/common";
import type { RawBodyRequest } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { constructWebhookEvent } from "@chatpilot/sdk/webhooks";
import type { Request } from "express";

@Controller()
export class WebhookController {
  constructor(@Inject(ConfigService) private readonly config: ConfigService) {}

  @Post("webhooks/chatpilot")
  async receive(
    @Req() request: RawBodyRequest<Request>,
    @Headers("x-chatpilot-signature") signature?: string,
  ) {
    const secret = this.config.get<string>("CHATPILOT_WEBHOOK_SECRET");
    if (!secret || !request.rawBody) {
      throw new BadRequestException("Webhook is not configured.");
    }
    try {
      const event = await constructWebhookEvent({
        payload: request.rawBody,
        signature,
        secret,
      });
      return { received: true, id: event.id, event: event.event };
    } catch {
      throw new BadRequestException("Invalid signature.");
    }
  }
}
