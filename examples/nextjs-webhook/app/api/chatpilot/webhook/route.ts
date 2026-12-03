import { constructWebhookEvent } from "@chatpilot/sdk/webhooks";

export const runtime = "edge";

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.CHATPILOT_WEBHOOK_SECRET;
  if (!secret) {
    return new Response("CHATPILOT_WEBHOOK_SECRET is not configured", { status: 500 });
  }

  const payload = await request.text();
  try {
    const event = await constructWebhookEvent({
      payload,
      signature: request.headers.get("x-chatpilot-signature"),
      secret,
    });
    // Store event.id before doing slow work. ChatPilot retries when this handler is slow or not 2xx.
    return Response.json({ received: true, id: event.id });
  } catch {
    return new Response("Invalid webhook signature", { status: 400 });
  }
}
