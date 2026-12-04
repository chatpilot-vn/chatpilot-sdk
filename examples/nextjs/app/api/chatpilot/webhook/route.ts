import { constructWebhookEvent } from "@chatpilot/sdk/webhooks";

export const runtime = "edge";

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.CHATPILOT_WEBHOOK_SECRET;
  if (!secret) {
    return new Response("Webhook is not configured", { status: 500 });
  }

  const payload = await request.text();
  try {
    const event = await constructWebhookEvent({
      payload,
      signature: request.headers.get("x-chatpilot-signature"),
      secret,
    });
    return Response.json({ received: true, id: event.id });
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
}
