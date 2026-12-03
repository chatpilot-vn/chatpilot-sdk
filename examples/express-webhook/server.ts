import express from "express";
import { constructWebhookEvent } from "@chatpilot/sdk/webhooks";

const secret = process.env.CHATPILOT_WEBHOOK_SECRET ?? "whsec_test";

export function createApp(webhookSecret = secret): express.Express {
  const app = express();

  app.post("/webhooks/chatpilot", express.raw({ type: "application/json" }), async (req, res) => {
    try {
      const event = await constructWebhookEvent({
        payload: req.body as Buffer,
        signature: req.header("x-chatpilot-signature"),
        secret: webhookSecret,
      });
      // The same event id can be delivered more than once. Skip ids you have already handled.
      res.status(200).json({ received: true, id: event.id, event: event.event });
    } catch {
      res.status(400).json({ error: "Invalid signature" });
    }
  });

  return app;
}

if (process.env.CHATPILOT_EXAMPLE_LISTEN === "1") {
  const port = Number(process.env.PORT ?? 4317);
  createApp().listen(port, () => {
    console.log(`ChatPilot webhook listening on ${port}`);
  });
}
