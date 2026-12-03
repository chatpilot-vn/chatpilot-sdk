import { createHmac } from "node:crypto";
import type { Server } from "node:http";
import { createApp } from "./server.js";

const secret = "whsec_test";
const body = JSON.stringify({
  id: "evt_demo",
  event: "message.received",
  timestamp: "2026-01-01T00:00:00.000Z",
  data: {
    conversationId: "conv_demo",
    senderId: "user_demo",
    source: "api",
    role: "user",
    content: "Xin chào",
  },
});
const timestamp = Math.floor(Date.now() / 1000);
const signature = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex");

const server: Server = await new Promise((resolve) => {
  const listening = createApp(secret).listen(0, () => resolve(listening));
});
const address = server.address();
if (!address || typeof address === "string") throw new Error("Expected a TCP port.");

const url = `http://127.0.0.1:${address.port}/webhooks/chatpilot`;

const accepted = await fetch(url, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "x-chatpilot-signature": `t=${timestamp},v1=${signature}`,
  },
  body,
});
const rejected = await fetch(url, {
  method: "POST",
  headers: {
    "content-type": "application/json",
    "x-chatpilot-signature": `t=${timestamp},v1=${"0".repeat(64)}`,
  },
  body,
});

server.close();

if (accepted.status !== 200 || rejected.status !== 400) {
  throw new Error(`Expected 200 and 400, got ${accepted.status} and ${rejected.status}.`);
}
console.log("express webhook example ok");
