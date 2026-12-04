import ChatPilot from "@chatpilot/sdk";
import { ask, listConversations } from "./lib.ts";

const apiKey = process.env.CHATPILOT_API_KEY;
if (!apiKey) {
  console.log("CHATPILOT_API_KEY is not set. The package loaded. Set the key to call the API.");
  process.exit(0);
}

const client = new ChatPilot({
  apiKey,
  baseUrl: process.env.CHATPILOT_BASE_URL,
});

const conversations = await listConversations(client);
console.log(`Conversations on this Page: ${conversations.length}`);

const message = process.env.CHATPILOT_CHAT_MESSAGE;
if (message) {
  const result = await ask(client, process.env.CHATPILOT_SENDER_ID || "user_123", message);
  if (!result.ok) {
    console.error(result.kind === "rate_limit" ? "Rate limited." : "API key was rejected.");
    process.exit(1);
  }
  console.log(result.conversationId);
  for (const reply of result.replies) console.log(reply);
}
