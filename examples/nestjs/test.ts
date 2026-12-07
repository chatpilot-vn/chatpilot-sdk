import "reflect-metadata";
import { createHmac } from "node:crypto";
import assert from "node:assert/strict";
import { test } from "node:test";
import { ConfigService } from "@nestjs/config";
import { RateLimitError } from "@chatpilot/sdk";
import { ChatController } from "./src/chat.controller.js";
import { ChatPilotExceptionFilter } from "./src/chatpilot.filter.js";
import { ChatPilotService } from "./src/chatpilot.service.js";
import { WebhookController } from "./src/webhook.controller.js";

const secret = "test-webhook-secret";

function config(values: Record<string, string>): ConfigService {
  return { get: (key: string) => values[key] } as ConfigService;
}

function sign(body: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const digest = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

test("builds a client from configuration", () => {
  const service = new ChatPilotService(config({ CHATPILOT_API_KEY: "test-key" }));
  assert.equal(typeof service.client.chat.send, "function");
});

test("filter returns the status without the upstream body", () => {
  const filter = new ChatPilotExceptionFilter();
  let status = 0;
  let payload: unknown;
  filter.catch(
    new RateLimitError({
      status: 429,
      message: "Too many requests.",
      body: { secret: "do-not-leak" },
      headers: {},
      retryAfter: 2,
    }),
    {
      switchToHttp: () => ({
        getResponse: () => ({
          status(code: number) {
            status = code;
            return {
              json(body: unknown) {
                payload = body;
              },
            };
          },
        }),
      }),
    } as never,
  );
  assert.equal(status, 429);
  assert.equal(JSON.stringify(payload).includes("do-not-leak"), false);
});

test("webhook controller checks the raw body", async () => {
  const controller = new WebhookController(config({ CHATPILOT_WEBHOOK_SECRET: secret }));
  const payload = JSON.stringify({
    id: "evt_nest",
    event: "message.sent",
    timestamp: "2026-01-01T00:00:00.000Z",
    data: {
      conversationId: "conv_1",
      senderId: "user_1",
      source: "api",
      role: "assistant",
      content: "ok",
    },
  });
  const accepted = await controller.receive(
    { rawBody: Buffer.from(payload) } as never,
    sign(payload),
  );
  assert.equal(accepted.id, "evt_nest");
  await assert.rejects(() =>
    controller.receive({ rawBody: Buffer.from(payload) } as never, "t=1,v1=abcd"),
  );
});

test("boots and reads configuration", async () => {
  const previousKey = process.env.CHATPILOT_API_KEY;
  const previousSecret = process.env.CHATPILOT_WEBHOOK_SECRET;
  process.env.CHATPILOT_API_KEY = "test-key";
  process.env.CHATPILOT_WEBHOOK_SECRET = secret;
  const { NestFactory } = await import("@nestjs/core");
  const { AppModule } = await import("./src/app.module.js");
  let app: Awaited<ReturnType<typeof NestFactory.create>> | undefined;
  try {
    app = await NestFactory.create(AppModule, { rawBody: true, logger: false });
    await app.init();
    const service = app.get(ChatPilotService);
    assert.equal(typeof service.client.chat.send, "function");

    const payload = JSON.stringify({
      id: "evt_boot",
      event: "message.sent",
      timestamp: "2026-01-01T00:00:00.000Z",
      data: {
        conversationId: "conv_1",
        senderId: "user_1",
        source: "api",
        role: "assistant",
        content: "ok",
      },
    });
    const accepted = await app
      .get(WebhookController)
      .receive({ rawBody: Buffer.from(payload) } as never, sign(payload));
    assert.equal(accepted.id, "evt_boot");

    const chat = app.get(ChatController);
    const injected = (chat as unknown as { chatpilot?: ChatPilotService }).chatpilot;
    assert.ok(injected instanceof ChatPilotService);
  } finally {
    await app?.close();
    if (previousKey === undefined) delete process.env.CHATPILOT_API_KEY;
    else process.env.CHATPILOT_API_KEY = previousKey;
    if (previousSecret === undefined) delete process.env.CHATPILOT_WEBHOOK_SECRET;
    else process.env.CHATPILOT_WEBHOOK_SECRET = previousSecret;
  }
});
