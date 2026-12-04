import {
  isMessageReceivedEvent,
  isMessageSentEvent,
  isOrderCreatedEvent,
} from "@chatpilot/sdk/webhooks";
import type { WebhookEvent } from "@chatpilot/sdk";

/** Id and event name only. Never the body, secret, message text, or customer phone. */
export function summarize(event: WebhookEvent): string {
  if (isMessageReceivedEvent(event) || isMessageSentEvent(event)) {
    return `event=${event.event} id=${event.id} conversation=${event.data.conversationId}`;
  }
  if (isOrderCreatedEvent(event)) {
    return `event=${event.event} id=${event.id} booking=${event.data.bookingId}`;
  }
  return `event=${event.event} id=${event.id}`;
}
