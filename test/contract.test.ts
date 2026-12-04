import { readFileSync } from "node:fs";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { ChatPilot } from "../src/client.js";
import { BASE_URL, createClient } from "./helpers.js";
import { server } from "./server.js";

interface Operation {
  sdk: string;
  httpMethod: string;
  path: string;
}

const manifest = JSON.parse(
  readFileSync(new URL("../contract/sdk-operations.json", import.meta.url), "utf8"),
) as { operations: Operation[] };

const responseBody = {
  conversationId: "conv_1",
  messages: [],
  conversations: [],
  customers: [],
  total: 0,
  page: 1,
  limit: 1,
  totalPages: 1,
  counts: {},
  success: true,
  id: "id_1",
  name: "Name",
  price: 1,
  imageUrls: [],
  isActive: true,
  source: "local",
  question: "Question",
  answer: "Answer",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  senderId: "user_1",
  firstContactAt: "2026-01-01T00:00:00.000Z",
  lastContactAt: "2026-01-01T00:00:00.000Z",
  totalBookings: 0,
  totalCompletedBookings: 0,
  message: {
    id: "msg_1",
    conversationId: "conv_1",
    source: "api",
    senderId: "user_1",
    role: "assistant",
    content: "ok",
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  conversation: {
    id: "conv_1",
    senderId: "user_1",
    source: "api",
    aiEnabled: true,
  },
};

describe("SDK operation manifest", () => {
  it("covers every public resource method once", () => {
    const names = manifest.operations.map((operation) => operation.sdk);
    expect(new Set(names).size).toBe(names.length);
    expect(names.sort()).toEqual(
      [
        "chat.send",
        "conversations.list",
        "conversations.listAll",
        "conversations.listAllMessages",
        "conversations.listMessages",
        "conversations.sendMessage",
        "customers.list",
        "customers.listAll",
        "faqs.create",
        "faqs.delete",
        "faqs.list",
        "faqs.retrieve",
        "faqs.update",
        "products.create",
        "products.delete",
        "products.list",
        "products.retrieve",
        "products.update",
        "services.create",
        "services.delete",
        "services.list",
        "services.retrieve",
        "services.update",
      ].sort(),
    );
  });

  it("calls the method and path recorded for each SDK method", async () => {
    const seen: { method: string; path: string }[] = [];
    server.use(
      http.all(
        ({ request }) => request.url.startsWith(BASE_URL),
        ({ request }) => {
          const url = new URL(request.url);
          seen.push({ method: request.method, path: url.pathname });
          const body =
            url.pathname.endsWith("/products") && request.method === "GET" ? [] : responseBody;
          const listAsArray =
            request.method === "GET" &&
            (url.pathname.endsWith("/products") ||
              url.pathname.endsWith("/services") ||
              url.pathname.endsWith("/faqs"));
          return HttpResponse.json(listAsArray ? [] : body);
        },
      ),
    );

    const client = createClient();
    for (const operation of manifest.operations) {
      seen.length = 0;
      await invoke(client, operation.sdk);
      expect(seen, operation.sdk).toEqual([
        {
          method: operation.httpMethod,
          path: operation.path.replace(/\{[^}]+\}/g, "id_1"),
        },
      ]);
    }
  });
});

async function invoke(client: ChatPilot, sdk: string): Promise<void> {
  switch (sdk) {
    case "chat.send":
      await client.chat.send({ senderId: "user_1", message: "hello" });
      return;
    case "conversations.list":
      await client.conversations.list();
      return;
    case "conversations.listAll":
      for await (const conversation of client.conversations.listAll()) {
        void conversation;
      }
      return;
    case "conversations.listMessages":
      await client.conversations.listMessages("id_1");
      return;
    case "conversations.listAllMessages":
      for await (const message of client.conversations.listAllMessages("id_1")) {
        void message;
      }
      return;
    case "conversations.sendMessage":
      await client.conversations.sendMessage("id_1", { content: "hello" });
      return;
    case "customers.list":
      await client.customers.list();
      return;
    case "customers.listAll":
      for await (const customer of client.customers.listAll()) {
        void customer;
      }
      return;
    case "products.list":
      await client.products.list();
      return;
    case "products.create":
      await client.products.create({ name: "Ao", price: 1 });
      return;
    case "products.retrieve":
      await client.products.retrieve("id_1");
      return;
    case "products.update":
      await client.products.update("id_1", { price: 2 });
      return;
    case "products.delete":
      await client.products.delete("id_1");
      return;
    case "services.list":
      await client.services.list();
      return;
    case "services.create":
      await client.services.create({ name: "Cut" });
      return;
    case "services.retrieve":
      await client.services.retrieve("id_1");
      return;
    case "services.update":
      await client.services.update("id_1", { name: "Cut" });
      return;
    case "services.delete":
      await client.services.delete("id_1");
      return;
    case "faqs.list":
      await client.faqs.list();
      return;
    case "faqs.create":
      await client.faqs.create({ question: "Q", answer: "A" });
      return;
    case "faqs.retrieve":
      await client.faqs.retrieve("id_1");
      return;
    case "faqs.update":
      await client.faqs.update("id_1", { answer: "B" });
      return;
    case "faqs.delete":
      await client.faqs.delete("id_1");
      return;
    default:
      throw new Error(`No invocation for ${sdk}`);
  }
}
