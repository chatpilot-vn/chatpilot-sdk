import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const root = new URL("..", import.meta.url);

const esm = await import(new URL("../dist/index.js", import.meta.url));
if (typeof esm.default !== "function" || esm.default !== esm.ChatPilot) {
  throw new Error("ESM entry must default-export the ChatPilot class.");
}
if (typeof esm.BadRequestError !== "function" || typeof esm.VERSION !== "string") {
  throw new Error("ESM entry is missing error classes or VERSION.");
}

const webhooks = await import(new URL("../dist/webhooks/index.js", import.meta.url));
if (typeof webhooks.verifyWebhookSignature !== "function") {
  throw new Error("ESM webhooks entry is missing verifyWebhookSignature.");
}
if (typeof webhooks.constructWebhookEvent !== "function") {
  throw new Error("ESM webhooks entry is missing constructWebhookEvent.");
}

const cjs = require(fileURLToPath(new URL("../dist/index.cjs", import.meta.url)));
const CjsClient = cjs.default ?? cjs.ChatPilot;
if (typeof CjsClient !== "function") {
  throw new Error("CJS entry is missing the ChatPilot class.");
}

const cjsWebhooks = require(fileURLToPath(new URL("../dist/webhooks/index.cjs", import.meta.url)));
const verify = cjsWebhooks.verifyWebhookSignature ?? cjsWebhooks.default?.verifyWebhookSignature;
if (typeof verify !== "function") {
  throw new Error("CJS webhooks entry is missing verifyWebhookSignature.");
}

const webhookSource = readFileSync(new URL("../dist/webhooks/index.js", import.meta.url), "utf8");
if (webhookSource.includes("node:crypto") || webhookSource.includes('require("crypto")')) {
  throw new Error("The webhooks bundle must not reference node:crypto.");
}

const client = new esm.default({ apiKey: "cpk_pack_check" });
if (!client.chat || !client.faqs) {
  throw new Error("ChatPilot instance is missing resources.");
}

console.log(`exports ok (${esm.VERSION}) from ${root.pathname}`);
