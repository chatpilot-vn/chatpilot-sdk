import type { ChatPilot } from "@chatpilot/sdk";
import { isMessageReceivedEvent, isOrderCreatedEvent } from "@chatpilot/sdk/webhooks";
import type { WebhookEvent } from "@chatpilot/sdk";
import type { CrmAdapter } from "./crm.ts";
import type { EventStore } from "./store.ts";

export async function backfillCustomers(client: ChatPilot, crm: CrmAdapter): Promise<number> {
  let count = 0;
  for await (const customer of client.customers.listAll()) {
    await crm.upsert({
      externalId: customer.senderId,
      source: customer.source,
      name: customer.name,
      phone: customer.phone,
      address: customer.address,
    });
    count += 1;
  }
  return count;
}

export async function applyEvent(
  client: ChatPilot,
  crm: CrmAdapter,
  event: WebhookEvent,
): Promise<void> {
  if (isMessageReceivedEvent(event)) {
    await crm.upsert({
      externalId: event.data.senderId,
      source: event.data.source,
    });
    return;
  }
  if (!isOrderCreatedEvent(event)) return;

  await crm.upsert({
    externalId: event.data.senderId,
    name: event.data.customerName,
    phone: event.data.customerPhone,
    address: event.data.customerAddress,
  });
  if (!event.data.conversationId) return;
  await client.conversations.sendMessage(
    event.data.conversationId,
    { content: `Shop đã nhận đơn ${event.data.itemName}.` },
    { headers: { "Idempotency-Key": `order-${event.id}` } },
  );
}

export async function handleCrmWebhook(input: {
  payload: string;
  signature: string | null;
  secret: string;
  client: ChatPilot;
  crm: CrmAdapter;
  store: EventStore;
  constructEvent: typeof import("@chatpilot/sdk/webhooks").constructWebhookEvent;
}): Promise<{
  status: number;
  body: { received?: boolean; duplicate?: boolean; id?: string; error?: string };
}> {
  let event: WebhookEvent;
  try {
    event = await input.constructEvent({
      payload: input.payload,
      signature: input.signature,
      secret: input.secret,
    });
  } catch {
    return { status: 400, body: { error: "Invalid signature" } };
  }

  if (input.store.seen(event.id)) {
    return { status: 200, body: { received: true, duplicate: true, id: event.id } };
  }

  try {
    await applyEvent(input.client, input.crm, event);
  } catch {
    return { status: 500, body: { error: "Downstream sync failed." } };
  }
  input.store.remember(event.id);
  return { status: 200, body: { received: true, duplicate: false, id: event.id } };
}
