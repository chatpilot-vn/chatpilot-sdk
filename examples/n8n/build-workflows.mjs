import { readFileSync, writeFileSync } from "node:fs";

const verifyFn = readFileSync(new URL("./verify-signature.js", import.meta.url), "utf8").trim();

const verifyCode = `const crypto = require("crypto");
${verifyFn}

const item = $input.first();
const headers = item.json.headers || {};
const signature = headers["x-chatpilot-signature"] || headers["X-ChatPilot-Signature"] || "";
let payload = "";
if (typeof item.json.body === "string") payload = item.json.body;
else if (typeof item.json.rawBody === "string") payload = item.json.rawBody;
else if (item.binary && item.binary.data && item.binary.data.data) {
  payload = Buffer.from(item.binary.data.data, "base64").toString("utf8");
}
const secret = $env.CHATPILOT_WEBHOOK_SECRET || "";
const verified =
  payload.length > 0 &&
  verifyChatPilotSignature(payload, signature, secret, Math.floor(Date.now() / 1000));
if (!verified) return [{ json: { verified: "false" } }];
let event;
try {
  event = JSON.parse(payload);
} catch {
  return [{ json: { verified: "false" } }];
}
if (!event || typeof event.id !== "string" || typeof event.event !== "string") {
  return [{ json: { verified: "false" } }];
}
return [{ json: { verified: "true", event } }];`;

const dedupeCode = `const staticData = $getWorkflowStaticData("global");
staticData.seen = staticData.seen || {};
const event = $json.event;
if (!event || typeof event.id !== "string") return [{ json: { duplicate: true } }];
if (staticData.seen[event.id]) return [{ json: { duplicate: true, event } }];
staticData.seen[event.id] = Date.now();
return [{ json: { duplicate: false, event } }];`;

const orderFilterCode = `const event = $json.event;
if ($json.duplicate || !event || event.event !== "order.created") {
  return [{ json: { handle: "false", event } }];
}
return [{ json: { handle: "true", event } }];`;

const crmMapCode = `const event = $json.event;
if ($json.duplicate || !event) return [];
if (event.event === "message.received") {
  return [{
    json: {
      kind: "message",
      crm: { externalId: event.data.senderId, source: event.data.source },
      event,
    },
  }];
}
if (event.event === "order.created") {
  return [{
    json: {
      kind: "order",
      crm: {
        externalId: event.data.senderId,
        name: event.data.customerName,
        phone: event.data.customerPhone,
        address: event.data.customerAddress,
      },
      message: {
        conversationId: event.data.conversationId,
        content: "Shop đã nhận đơn " + event.data.itemName + ".",
        idempotencyKey: "order-" + event.id,
      },
      event,
    },
  }];
}
return [];`;

const productDiffCode = `function rows(items) {
  const out = [];
  for (const item of items) {
    if (Array.isArray(item.json)) out.push(...item.json);
    else if (item.json && Array.isArray(item.json.items)) out.push(...item.json.items);
    else if (item.json && item.json.sku) out.push(item.json);
  }
  return out;
}

const remote = rows($("External catalog").all());
const local = rows($input.all());
const bySku = new Map(local.filter((product) => product.sku).map((product) => [product.sku, product]));
const changes = [];

for (const row of remote) {
  if (!row || typeof row.sku !== "string" || typeof row.name !== "string" || typeof row.price !== "number") {
    continue;
  }
  const current = bySku.get(row.sku);
  if (current && current.source && current.source !== "local") continue;
  if (!current) {
    changes.push({
      action: "create",
      idempotencyKey: "product-" + row.sku,
      body: { name: row.name, price: row.price, sku: row.sku, description: row.description },
    });
    continue;
  }
  const body = {};
  if (current.name !== row.name) body.name = row.name;
  if (current.price !== row.price) body.price = row.price;
  if ((current.description || "") !== (row.description || "")) body.description = row.description || "";
  if (Object.keys(body).length === 0) continue;
  changes.push({ action: "update", id: current.id, idempotencyKey: "product-" + row.sku, body });
}

return changes.map((change) => ({ json: change }));`;

function webhookNode(name, path, position) {
  return base(name, "n8n-nodes-base.webhook", 2, position, {
    httpMethod: "POST",
    path,
    responseMode: "responseNode",
    options: { rawBody: true },
  });
}

function codeNode(name, jsCode, position) {
  return base(name, "n8n-nodes-base.code", 2, position, {
    mode: "runOnceForAllItems",
    language: "javaScript",
    jsCode,
  });
}

function ifNode(name, left, right, position) {
  return base(name, "n8n-nodes-base.if", 2.2, position, {
    conditions: {
      options: { caseSensitive: true, leftValue: "", typeValidation: "strict", version: 2 },
      conditions: [
        {
          id: `${name}-condition`,
          leftValue: left,
          rightValue: right,
          operator: { type: "string", operation: "equals" },
        },
      ],
      combinator: "and",
    },
    options: {},
  });
}

function respondNode(name, statusCode, body, position) {
  return base(name, "n8n-nodes-base.respondToWebhook", 1.1, position, {
    respondWith: "json",
    responseBody: body,
    options: { responseCode: statusCode },
  });
}

function httpNode(name, method, url, position, { body, idempotency, auth = true } = {}) {
  const parameters = { method, url, options: {} };
  if (auth) {
    parameters.authentication = "genericCredentialType";
    parameters.genericAuthType = "httpHeaderAuth";
  }
  if (idempotency) {
    parameters.sendHeaders = true;
    parameters.headerParameters = {
      parameters: [{ name: "Idempotency-Key", value: idempotency }],
    };
  }
  if (body) {
    parameters.sendBody = true;
    parameters.specifyBody = "json";
    parameters.jsonBody = body;
  }
  return base(name, "n8n-nodes-base.httpRequest", 4.2, position, parameters);
}

function base(name, type, typeVersion, position, parameters) {
  return { id: name, name, type, typeVersion, position, parameters };
}

function workflow(name, nodes, connections) {
  return {
    name,
    nodes,
    connections,
    pinData: {},
    settings: { executionOrder: "v1" },
    meta: { templateCredsSetupCompleted: false },
  };
}

function link(connections, from, to, output = 0) {
  connections[from] ??= { main: [] };
  connections[from].main[output] ??= [];
  connections[from].main[output].push({ node: to, type: "main", index: 0 });
}

function write(filename, value) {
  writeFileSync(new URL(filename, import.meta.url), `${JSON.stringify(value, null, 2)}\n`);
}

const receiveConnections = {};
link(receiveConnections, "ChatPilot webhook", "Verify signature");
link(receiveConnections, "Verify signature", "Signature ok?");
link(receiveConnections, "Signature ok?", "Remember event id", 0);
link(receiveConnections, "Signature ok?", "Reject signature", 1);
link(receiveConnections, "Remember event id", "Accept event");
write(
  "./receive-webhook.json",
  workflow(
    "ChatPilot receive webhook",
    [
      webhookNode("ChatPilot webhook", "chatpilot", [240, 300]),
      codeNode("Verify signature", verifyCode, [480, 300]),
      ifNode("Signature ok?", "={{ $json.verified }}", "true", [720, 300]),
      codeNode("Remember event id", dedupeCode, [960, 180]),
      respondNode(
        "Accept event",
        200,
        "={{ JSON.stringify({ received: true, duplicate: $json.duplicate, id: $json.event && $json.event.id }) }}",
        [1200, 180],
      ),
      respondNode(
        "Reject signature",
        401,
        '={{ JSON.stringify({ error: "Invalid signature" }) }}',
        [960, 460],
      ),
    ],
    receiveConnections,
  ),
);

const orderSheetConnections = {};
link(orderSheetConnections, "ChatPilot webhook", "Verify signature");
link(orderSheetConnections, "Verify signature", "Signature ok?");
link(orderSheetConnections, "Signature ok?", "Remember event id", 0);
link(orderSheetConnections, "Signature ok?", "Reject signature", 1);
link(orderSheetConnections, "Remember event id", "Order only");
link(orderSheetConnections, "Order only", "Is new order?", 0);
link(orderSheetConnections, "Is new order?", "Append order row", 0);
link(orderSheetConnections, "Is new order?", "Accept event", 0);
link(orderSheetConnections, "Is new order?", "Accept event", 1);
write(
  "./order-to-google-sheets.json",
  workflow(
    "ChatPilot order to Google Sheets",
    [
      webhookNode("ChatPilot webhook", "chatpilot-orders", [240, 300]),
      codeNode("Verify signature", verifyCode, [460, 300]),
      ifNode("Signature ok?", "={{ $json.verified }}", "true", [700, 300]),
      codeNode("Remember event id", dedupeCode, [940, 180]),
      codeNode("Order only", orderFilterCode, [1160, 180]),
      ifNode("Is new order?", "={{ $json.handle }}", "true", [1380, 180]),
      {
        ...base("Append order row", "n8n-nodes-base.googleSheets", 4.5, [1600, 80], {
          operation: "append",
          documentId: { __rl: true, mode: "id", value: "={{ $env.GOOGLE_SHEET_ID }}" },
          sheetName: { __rl: true, mode: "name", value: "Orders" },
          columns: {
            mappingMode: "defineBelow",
            value: {
              eventId: "={{ $json.event.id }}",
              bookingId: "={{ $json.event.data.bookingId }}",
              itemName: "={{ $json.event.data.itemName }}",
              quantity: "={{ $json.event.data.quantity }}",
              unitPrice: "={{ $json.event.data.unitPrice }}",
              customerName: "={{ $json.event.data.customerName }}",
              customerPhone: "={{ $json.event.data.customerPhone }}",
              status: "={{ $json.event.data.status }}",
              createdAt: "={{ $json.event.data.createdAt }}",
            },
          },
        }),
      },
      respondNode("Accept event", 200, "={{ JSON.stringify({ received: true }) }}", [1820, 300]),
      respondNode(
        "Reject signature",
        401,
        '={{ JSON.stringify({ error: "Invalid signature" }) }}',
        [940, 480],
      ),
    ],
    orderSheetConnections,
  ),
);

const notifyConnections = {};
link(notifyConnections, "ChatPilot webhook", "Verify signature");
link(notifyConnections, "Verify signature", "Signature ok?");
link(notifyConnections, "Signature ok?", "Remember event id", 0);
link(notifyConnections, "Signature ok?", "Reject signature", 1);
link(notifyConnections, "Remember event id", "Order only");
link(notifyConnections, "Order only", "Is new order?");
link(notifyConnections, "Is new order?", "Slack", 0);
link(notifyConnections, "Is new order?", "Telegram", 0);
link(notifyConnections, "Is new order?", "Accept event", 0);
link(notifyConnections, "Is new order?", "Accept event", 1);
write(
  "./order-notification.json",
  workflow(
    "ChatPilot order notification",
    [
      webhookNode("ChatPilot webhook", "chatpilot-order-notify", [240, 300]),
      codeNode("Verify signature", verifyCode, [460, 300]),
      ifNode("Signature ok?", "={{ $json.verified }}", "true", [700, 300]),
      codeNode("Remember event id", dedupeCode, [940, 180]),
      codeNode("Order only", orderFilterCode, [1160, 180]),
      ifNode("Is new order?", "={{ $json.handle }}", "true", [1380, 180]),
      base("Slack", "n8n-nodes-base.slack", 2.2, [1600, 40], {
        select: "channel",
        channelId: { __rl: true, mode: "name", value: "={{ $env.SLACK_CHANNEL }}" },
        text: "=ChatPilot order {{ $json.event.data.bookingId }}: {{ $json.event.data.itemName }} x {{ $json.event.data.quantity }}",
      }),
      base("Telegram", "n8n-nodes-base.telegram", 1.2, [1600, 280], {
        chatId: "={{ $env.TELEGRAM_CHAT_ID }}",
        text: "=ChatPilot order {{ $json.event.data.bookingId }}: {{ $json.event.data.itemName }}",
      }),
      respondNode("Accept event", 200, "={{ JSON.stringify({ received: true }) }}", [1840, 420]),
      respondNode(
        "Reject signature",
        401,
        '={{ JSON.stringify({ error: "Invalid signature" }) }}',
        [940, 480],
      ),
    ],
    notifyConnections,
  ),
);

const crmConnections = {};
link(crmConnections, "ChatPilot webhook", "Verify signature");
link(crmConnections, "Verify signature", "Signature ok?");
link(crmConnections, "Signature ok?", "Remember event id", 0);
link(crmConnections, "Signature ok?", "Reject signature", 1);
link(crmConnections, "Remember event id", "Accept event");
link(crmConnections, "Remember event id", "Map customer");
link(crmConnections, "Map customer", "Upsert CRM");
link(crmConnections, "Map customer", "Has conversation?");
link(crmConnections, "Has conversation?", "Send shop message", 0);
write(
  "./crm-integration.json",
  workflow(
    "ChatPilot CRM integration",
    [
      webhookNode("ChatPilot webhook", "chatpilot-crm", [200, 300]),
      codeNode("Verify signature", verifyCode, [420, 300]),
      ifNode("Signature ok?", "={{ $json.verified }}", "true", [660, 300]),
      codeNode("Remember event id", dedupeCode, [900, 180]),
      codeNode("Map customer", crmMapCode, [1120, 180]),
      httpNode("Upsert CRM", "POST", "https://crm.example.com/customers", [1340, 180], {
        auth: false,
        body: "={{ JSON.stringify($json.crm) }}",
      }),
      ifNode(
        "Has conversation?",
        '={{ $json.kind === "order" && $json.message && $json.message.conversationId ? "yes" : "no" }}',
        "yes",
        [1560, 320],
      ),
      httpNode(
        "Send shop message",
        "POST",
        "https://api.chatpilot.vn/v1/conversations/{{ $json.message.conversationId }}/messages",
        [1780, 80],
        {
          idempotency: "={{ $json.message.idempotencyKey }}",
          body: "={{ JSON.stringify({ content: $json.message.content }) }}",
        },
      ),
      respondNode("Accept event", 200, "={{ JSON.stringify({ received: true }) }}", [2000, 300]),
      respondNode(
        "Reject signature",
        401,
        '={{ JSON.stringify({ error: "Invalid signature" }) }}',
        [900, 480],
      ),
    ],
    crmConnections,
  ),
);

const productConnections = {};
link(productConnections, "Manual", "External catalog");
link(productConnections, "External catalog", "ChatPilot products");
link(productConnections, "ChatPilot products", "Diff by SKU");
link(productConnections, "Diff by SKU", "Create?");
link(productConnections, "Create?", "Create product", 0);
link(productConnections, "Create?", "Update?", 1);
link(productConnections, "Update?", "Update product", 0);
write(
  "./product-sync.json",
  workflow(
    "ChatPilot product sync",
    [
      base("Manual", "n8n-nodes-base.manualTrigger", 1, [200, 300], {}),
      httpNode("External catalog", "GET", "https://example.com/catalog/products", [420, 300], {
        auth: false,
      }),
      httpNode("ChatPilot products", "GET", "https://api.chatpilot.vn/v1/products", [660, 300]),
      codeNode("Diff by SKU", productDiffCode, [900, 300]),
      ifNode("Create?", "={{ $json.action }}", "create", [1140, 300]),
      httpNode("Create product", "POST", "https://api.chatpilot.vn/v1/products", [1380, 180], {
        idempotency: "={{ $json.idempotencyKey }}",
        body: "={{ JSON.stringify($json.body) }}",
      }),
      ifNode("Update?", "={{ $json.action }}", "update", [1380, 420]),
      httpNode(
        "Update product",
        "PUT",
        "https://api.chatpilot.vn/v1/products/{{ $json.id }}",
        [1620, 420],
        { body: "={{ JSON.stringify($json.body) }}" },
      ),
    ],
    productConnections,
  ),
);

console.log("wrote n8n workflows");
