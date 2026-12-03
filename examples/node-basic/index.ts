import ChatPilot from "@chatpilot/sdk";

const apiKey = process.env.CHATPILOT_API_KEY;
if (!apiKey) {
  console.log(
    "CHATPILOT_API_KEY is not set. The package loaded. Set the key to list one page of conversations.",
  );
  process.exit(0);
}

const client = new ChatPilot({
  apiKey,
  baseUrl: process.env.CHATPILOT_BASE_URL,
});

const page = await client.conversations.list({ limit: 1 });
console.log(`Conversations on this Page: ${page.total}`);
