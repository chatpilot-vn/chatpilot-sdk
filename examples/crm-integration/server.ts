import { createServer } from "node:http";
import ChatPilot from "@chatpilot/sdk";
import { constructWebhookEvent } from "@chatpilot/sdk/webhooks";
import { HttpCrm } from "./crm.ts";
import { handleCrmWebhook } from "./sync.ts";
import { MemoryEventStore } from "./store.ts";

const secret = process.env.CHATPILOT_WEBHOOK_SECRET;
const apiKey = process.env.CHATPILOT_API_KEY;
const crmUrl = process.env.CRM_URL ?? "https://crm.example.com/customers";

if (process.env.CHATPILOT_EXAMPLE_LISTEN === "1") {
  if (!secret || !apiKey) {
    console.error("Set CHATPILOT_API_KEY and CHATPILOT_WEBHOOK_SECRET.");
    process.exit(1);
  }
  const client = new ChatPilot({ apiKey, baseUrl: process.env.CHATPILOT_BASE_URL });
  const crm = new HttpCrm(crmUrl);
  const store = new MemoryEventStore();
  const port = Number(process.env.PORT ?? 4319);
  createServer(async (request, response) => {
    if (request.method !== "POST" || request.url !== "/webhooks/chatpilot") {
      response.writeHead(404).end();
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    const header = request.headers["x-chatpilot-signature"];
    const signature = Array.isArray(header) ? (header[0] ?? null) : (header ?? null);
    const result = await handleCrmWebhook({
      payload: Buffer.concat(chunks).toString("utf8"),
      signature,
      secret,
      client,
      crm,
      store,
      constructEvent: constructWebhookEvent,
    });
    response.writeHead(result.status, { "content-type": "application/json" });
    response.end(JSON.stringify(result.body));
  }).listen(port, () => {
    console.log(`CRM webhook listening on ${port}`);
  });
}
