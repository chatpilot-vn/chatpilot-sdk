import { createHmac, timingSafeEqual } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const directory = join(root, "examples", "n8n");
const manifest = JSON.parse(readFileSync(join(root, "contract", "sdk-operations.json"), "utf8"));
const verifySource = readFileSync(join(directory, "verify-signature.js"), "utf8").trim();
const marker = "// end verifyChatPilotSignature";
const forbidden = [
  /cpk_[0-9a-f]{48}/i,
  /whsec_[A-Za-z0-9]/,
  /sk_live_/,
  /xox[baprs]-/,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN [A-Z ]+KEY-----/,
];

const allowed = new Set(
  manifest.operations.map(
    (operation) => `${operation.httpMethod} ${normalizePath(operation.path)}`,
  ),
);
const files = readdirSync(directory)
  .filter((name) => name.endsWith(".json"))
  .sort();
if (files.length === 0) throw new Error("No n8n workflows found.");

const webhookWorkflows = new Set([
  "receive-webhook.json",
  "order-to-google-sheets.json",
  "order-notification.json",
  "crm-integration.json",
]);
let verifiedParity = false;

for (const file of files) {
  const text = readFileSync(join(directory, file), "utf8");
  for (const pattern of forbidden) {
    if (pattern.test(text)) throw new Error(`${file} matches forbidden pattern ${pattern}`);
  }
  const workflow = JSON.parse(text);
  if (!Array.isArray(workflow.nodes) || workflow.nodes.length === 0) {
    throw new Error(`${file} has no nodes.`);
  }
  assertChatPilotUrls(file, workflow);
  const code = workflow.nodes
    .filter((node) => typeof node.parameters?.jsCode === "string")
    .map((node) => node.parameters.jsCode)
    .join("\n");
  const extracted = extractVerify(code);
  if (webhookWorkflows.has(file)) {
    if (extracted !== verifySource) {
      throw new Error(`${file} signature helper does not match verify-signature.js.`);
    }
    if (!verifiedParity) {
      await assertParity(extracted);
      verifiedParity = true;
    }
  } else if (extracted) {
    throw new Error(`${file} should not embed the webhook verifier.`);
  }
}

if (!verifiedParity) throw new Error("No webhook workflow was checked.");
console.log(`n8n ok (${files.join(", ")})`);

function assertChatPilotUrls(file, workflow) {
  const text = JSON.stringify(workflow.nodes);
  const urls = text.match(/https:\/\/api\.chatpilot\.vn[^"\\]*/g) ?? [];
  if (urls.length === 0 && file === "product-sync.json") {
    throw new Error("product-sync.json should call the ChatPilot API.");
  }
  for (const url of urls) {
    const parsed = new URL(url.replace(/\{\{[^}]+\}\}/g, "id"));
    if (parsed.username || parsed.password) throw new Error(`${file} has credentials in a URL.`);
    const node = workflow.nodes.find((item) => JSON.stringify(item).includes(url));
    const method = node?.parameters?.method ?? "GET";
    const key = `${method} ${normalizePath(parsed.pathname)}`;
    if (!allowed.has(key)) throw new Error(`${file} calls unsupported ${key}`);
  }
}

function normalizePath(path) {
  return path
    .split("/")
    .map((segment) => {
      if (segment.startsWith("{") || segment.includes("{{") || segment === "id") return "{}";
      return segment;
    })
    .join("/");
}

function extractVerify(code) {
  const start = code.indexOf("function verifyChatPilotSignature");
  const end = code.indexOf(marker);
  if (start === -1 || end === -1) return undefined;
  return code.slice(start, end + marker.length).trim();
}

async function assertParity(source) {
  const webhooks = await import(new URL("../dist/webhooks/index.js", import.meta.url));
  const payload = JSON.stringify({
    id: "evt_1",
    event: "order.created",
    timestamp: "2026-01-01T00:00:00.000Z",
    data: { bookingId: "book_1" },
  });
  const secret = "test-webhook-secret";
  const now = 1_700_000_000;
  const digest = createHmac("sha256", secret).update(`${now}.${payload}`).digest("hex");
  const signature = `t=${now},v1=${digest}`;
  const sdkOk = await webhooks.verifyWebhookSignature({ payload, signature, secret, now });
  const helperOk = run(source, payload, signature, secret, now);
  const expired = run(source, payload, signature, secret, now + 301);
  const wrong = run(
    source,
    payload,
    signature.replace(/.$/, signature.endsWith("a") ? "b" : "a"),
    secret,
    now,
  );
  if (!sdkOk || !helperOk || expired || wrong) {
    throw new Error(
      `Signature parity failed sdk=${sdkOk} helper=${helperOk} expired=${expired} wrong=${wrong}`,
    );
  }
}

function run(source, payload, signature, secret, nowSeconds) {
  const sandbox = {
    crypto: { createHmac, timingSafeEqual },
    Buffer,
    Math,
    Number,
    Date,
    payload,
    signature,
    secret,
    nowSeconds,
    result: false,
  };
  vm.runInNewContext(
    `${source}\nresult = verifyChatPilotSignature(payload, signature, secret, nowSeconds);`,
    sandbox,
  );
  return sandbox.result;
}
