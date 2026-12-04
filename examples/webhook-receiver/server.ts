import express from "express";
import { constructWebhookEvent } from "@chatpilot/sdk/webhooks";
import type { WebhookEvent } from "@chatpilot/sdk";
import { summarize } from "./events.ts";
import { MemoryEventStore, type EventStore } from "./store.ts";

export interface AppOptions {
  webhookSecret: string;
  store?: EventStore;
  log?: (line: string) => void;
  onEvent?: (event: WebhookEvent) => void;
}

export function createApp(options: AppOptions): express.Express {
  const store = options.store ?? new MemoryEventStore();
  const log = options.log ?? ((line: string) => console.log(line));
  const app = express();

  app.post("/webhooks/chatpilot", express.raw({ type: "application/json" }), async (req, res) => {
    let event: WebhookEvent;
    try {
      event = await constructWebhookEvent({
        payload: req.body as Buffer,
        signature: req.header("x-chatpilot-signature"),
        secret: options.webhookSecret,
      });
    } catch {
      res.status(400).json({ error: "Invalid signature" });
      return;
    }

    if (store.seen(event.id)) {
      log(`duplicate id=${event.id}`);
      res.status(200).json({ received: true, id: event.id, duplicate: true });
      return;
    }

    store.remember(event.id);
    res.status(200).json({ received: true, id: event.id, duplicate: false });
    setImmediate(() => {
      log(summarize(event));
      options.onEvent?.(event);
    });
  });

  return app;
}

if (process.env.CHATPILOT_EXAMPLE_LISTEN === "1") {
  const secret = process.env.CHATPILOT_WEBHOOK_SECRET;
  if (!secret) {
    console.error("Set CHATPILOT_WEBHOOK_SECRET before listening.");
    process.exit(1);
  }
  const port = Number(process.env.PORT ?? 4317);
  createApp({ webhookSecret: secret }).listen(port, () => {
    console.log(`ChatPilot webhook listening on ${port}`);
  });
}
