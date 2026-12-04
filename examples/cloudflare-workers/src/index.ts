import ChatPilot from "@chatpilot/sdk";
import { constructWebhookEvent } from "@chatpilot/sdk/webhooks";

export interface Env {
  CHATPILOT_API_KEY: string;
  CHATPILOT_WEBHOOK_SECRET: string;
  CHATPILOT_BASE_URL?: string;
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },
};

export async function handleRequest(
  request: Request,
  env: Env,
  fetchImpl?: typeof fetch,
): Promise<Response> {
  const url = new URL(request.url);
  if (url.pathname === "/webhooks/chatpilot" && request.method === "POST") {
    const payload = await request.text();
    try {
      const event = await constructWebhookEvent({
        payload,
        signature: request.headers.get("x-chatpilot-signature"),
        secret: env.CHATPILOT_WEBHOOK_SECRET,
      });
      return Response.json({ received: true, id: event.id });
    } catch {
      return new Response("Invalid signature", { status: 400 });
    }
  }

  if (url.pathname === "/api/chat" && request.method === "POST") {
    let message = "";
    let senderId = "";
    try {
      const body = (await request.json()) as { message?: unknown; senderId?: unknown };
      message = typeof body.message === "string" ? body.message : "";
      senderId = typeof body.senderId === "string" ? body.senderId : "";
    } catch {
      return Response.json({ error: "Send a JSON body." }, { status: 400 });
    }
    if (!message || !senderId) {
      return Response.json({ error: "senderId and message are required." }, { status: 400 });
    }
    try {
      const client = new ChatPilot({
        apiKey: env.CHATPILOT_API_KEY,
        baseUrl: env.CHATPILOT_BASE_URL,
        fetch: fetchImpl,
      });
      const reply = await client.chat.send({ senderId, message });
      return Response.json({ conversationId: reply.conversationId, messages: reply.messages });
    } catch {
      return Response.json({ error: "Chat is unavailable." }, { status: 502 });
    }
  }

  return new Response("Not found", { status: 404 });
}
