import ChatPilot from "../dist/index.js";

const apiKey = process.env.CHATPILOT_API_KEY;
if (!apiKey) {
  console.error("Set CHATPILOT_API_KEY to run the smoke test. The key is not read from a file.");
  process.exit(1);
}

const client = new ChatPilot({
  apiKey,
  baseUrl: process.env.CHATPILOT_BASE_URL,
});

const page = await client.conversations.list({ limit: 1 });
console.log(
  `ok base=${process.env.CHATPILOT_BASE_URL ?? "https://api.chatpilot.vn"} conversations=${page.total}`,
);
