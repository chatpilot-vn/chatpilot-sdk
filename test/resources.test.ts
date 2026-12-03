import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type { ChatSendParams, ListConversationsParams } from "../src/types.js";
import { BASE_URL, createClient } from "./helpers.js";
import { server } from "./server.js";

describe("resources", () => {
  it("sends only declared chat fields", async () => {
    let body: unknown;
    server.use(
      http.post(`${BASE_URL}/v1/chat/messages`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(
          {
            conversationId: "conv_1",
            messages: [{ role: "assistant", content: "Còn size M." }],
          },
          { status: 201 },
        );
      }),
    );

    const imageUrls = ["https://cdn.example.com/a.jpg"];
    const params = {
      senderId: "user_123",
      message: "Shop còn size M không?",
      imageUrls,
      senderInfo: { name: "Ada", unused: "nope" },
      extra: "drop-me",
    } as ChatSendParams;
    const pending = createClient().chat.send(params);
    imageUrls.push("https://cdn.example.com/b.jpg");
    const reply = await pending;

    expect(reply.messages[0]?.content).toBe("Còn size M.");
    expect(body).toEqual({
      senderId: "user_123",
      message: "Shop còn size M không?",
      imageUrls: ["https://cdn.example.com/a.jpg"],
      senderInfo: { name: "Ada" },
    });
  });

  it("omits an empty senderInfo object", async () => {
    let body: unknown;
    server.use(
      http.post(`${BASE_URL}/v1/chat/messages`, async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ conversationId: "conv_1", messages: [] }, { status: 201 });
      }),
    );

    await createClient().chat.send({
      senderId: "user_123",
      message: "Xin chào",
      senderInfo: {},
    });
    expect(body).toEqual({ senderId: "user_123", message: "Xin chào" });
  });

  it("lists conversations with encoded query params and paginates", async () => {
    const queries: string[] = [];
    server.use(
      http.get(`${BASE_URL}/v1/conversations`, ({ request }) => {
        const url = new URL(request.url);
        queries.push(url.search);
        const page = Number(url.searchParams.get("page") ?? "1");
        return HttpResponse.json({
          conversations: [
            {
              id: `conv_${page}`,
              senderId: "user_1",
              source: "api",
              aiEnabled: true,
              aiPausedUntil: null,
              lastMessage: { unexpected: true },
              createdAt: "2026-01-01T00:00:00.000Z",
              updatedAt: "2026-01-01T00:00:00.000Z",
            },
          ],
          total: 2,
          page,
          limit: 1,
          totalPages: 2,
          counts: { api: 2 },
        });
      }),
    );

    const client = createClient();
    const params = { source: "api", page: 1, limit: 1, foo: "bar" } as ListConversationsParams;
    const first = await client.conversations.list(params);
    expect(first.conversations[0]?.lastMessage).toEqual({ unexpected: true });
    expect(first.counts.api).toBe(2);
    expect(queries[0]).toContain("source=api");
    expect(queries[0]).not.toContain("foo");

    const ids = [];
    for await (const conversation of client.conversations.listAll({ source: "api", limit: 1 })) {
      ids.push(conversation.id);
    }
    expect(ids).toEqual(["conv_1", "conv_2"]);
  });

  it("encodes conversation ids and sends only declared message fields", async () => {
    let path = "";
    let body: unknown;
    server.use(
      http.post(`${BASE_URL}/v1/conversations/:id/messages`, async ({ request }) => {
        path = new URL(request.url).pathname;
        body = await request.json();
        return HttpResponse.json(
          {
            message: {
              id: "msg_1",
              conversationId: "a/b c",
              source: "api",
              senderId: "shop",
              role: "assistant",
              content: "Đã nhận",
              createdAt: "2026-01-01T00:00:00.000Z",
            },
          },
          { status: 201 },
        );
      }),
      http.get(`${BASE_URL}/v1/conversations/:id/messages`, ({ request }) => {
        const url = new URL(request.url);
        return HttpResponse.json({
          conversation: {
            id: "conv_1",
            senderId: "user_1",
            source: "zalo",
            aiEnabled: false,
            aiPausedUntil: null,
          },
          messages:
            url.searchParams.get("page") === "2"
              ? []
              : [
                  {
                    id: "msg_1",
                    senderId: "user_1",
                    role: "user",
                    content: "Hi",
                    createdAt: "2026-01-01T00:00:00.000Z",
                  },
                ],
          total: 1,
          page: Number(url.searchParams.get("page") ?? "1"),
          limit: 50,
          totalPages: 1,
        });
      }),
    );

    const client = createClient();
    await client.conversations.sendMessage("a/b c", {
      content: "Đã nhận",
      imageUrls: ["https://cdn.example.com/a.jpg"],
      note: "nope",
    } as never);
    expect(path).toBe("/v1/conversations/a%2Fb%20c/messages");
    expect(body).toEqual({
      content: "Đã nhận",
      imageUrls: ["https://cdn.example.com/a.jpg"],
    });

    const messages = [];
    for await (const message of client.conversations.listAllMessages("conv_1")) {
      messages.push(message.id);
    }
    expect(messages).toEqual(["msg_1"]);
    expect(() => client.conversations.sendMessage("", { content: "x" })).toThrow(/conversationId/);
  });

  it("filters customers without sending unknown query fields", async () => {
    let search = "";
    server.use(
      http.get(`${BASE_URL}/v1/customers`, ({ request }) => {
        const url = new URL(request.url);
        search = url.search;
        const page = Number(url.searchParams.get("page") ?? "1");
        return HttpResponse.json({
          customers:
            page === 1
              ? [
                  {
                    id: "cus_1",
                    senderId: "user_1",
                    source: "web",
                    totalBookings: 1,
                    totalCompletedBookings: 0,
                    firstContactAt: "2026-01-01T00:00:00.000Z",
                    lastContactAt: "2026-01-02T00:00:00.000Z",
                    createdAt: "2026-01-01T00:00:00.000Z",
                    updatedAt: "2026-01-02T00:00:00.000Z",
                  },
                ]
              : [],
          total: 1,
          page,
          limit: 20,
          totalPages: 1,
        });
      }),
    );

    const client = createClient();
    const page = await client.customers.list({
      search: "Nguyễn",
      tag: "vip",
      pageId: "drop",
    } as never);
    expect(page.customers).toHaveLength(1);
    expect(search).toContain("search=Nguy");
    expect(search).toContain("tag=vip");
    expect(search).not.toContain("pageId");

    const ids = [];
    for await (const customer of client.customers.listAll({ tag: "vip" })) ids.push(customer.id);
    expect(ids).toEqual(["cus_1"]);
  });

  it("creates, updates, and deletes catalog records without extra fields", async () => {
    const seen: Array<{ method: string; path: string; body: unknown }> = [];
    const record = () =>
      http.all(`${BASE_URL}/v1/:collection`, async ({ request, params }) => {
        seen.push({
          method: request.method,
          path: new URL(request.url).pathname,
          body:
            request.method === "GET" || request.method === "DELETE"
              ? undefined
              : await request.json(),
        });
        if (request.method === "GET") return HttpResponse.json([]);
        if (request.method === "DELETE") return HttpResponse.json({ success: true });
        return HttpResponse.json(
          {
            id: `${params.collection}_1`,
            name: "Áo",
            price: 0,
            imageUrls: [],
            isActive: true,
            source: "local",
            question: "Q",
            answer: "A",
            createdAt: "2026-01-01T00:00:00.000Z",
            updatedAt: "2026-01-01T00:00:00.000Z",
            futureField: "keep",
          },
          { status: request.method === "POST" ? 201 : 200 },
        );
      });

    server.use(
      record(),
      http.all(`${BASE_URL}/v1/:collection/:id`, async ({ request }) => {
        seen.push({
          method: request.method,
          path: new URL(request.url).pathname,
          body:
            request.method === "GET" || request.method === "DELETE"
              ? undefined
              : await request.json(),
        });
        if (request.method === "DELETE") return HttpResponse.json({ success: true });
        return HttpResponse.json({
          id: "item_1",
          name: "Áo",
          price: 10,
          imageUrls: [],
          isActive: false,
          source: "sapo",
          question: "Q",
          answer: "A",
          order: 0,
          createdAt: "2026-01-01T00:00:00.000Z",
          updatedAt: "2026-01-01T00:00:00.000Z",
          futureField: "keep",
        });
      }),
    );

    const client = createClient();
    const created = await client.products.create({
      name: "Áo",
      price: 0,
      internalNote: "nope",
    } as never);
    expect(created).toMatchObject({ id: "products_1", futureField: "keep", price: 0 });

    await client.products.update("prod/1", { price: 10, isActive: false });
    await client.products.retrieve("prod/1");
    await expect(client.products.delete("prod/1")).resolves.toEqual({ success: true });

    await client.services.create({ name: "Cắt tóc" });
    await client.services.update("svc_1", { description: "45 phút" });
    await client.services.list();
    await client.services.delete("svc_1");

    await client.faqs.create({ question: "Ship?", answer: "1–2 ngày.", order: 0 });
    await client.faqs.update("faq_1", { order: 0, isActive: false });
    const faqs = await client.faqs.list();
    expect(faqs).toEqual([]);

    expect(seen).toEqual(
      expect.arrayContaining([
        { method: "POST", path: "/v1/products", body: { name: "Áo", price: 0 } },
        { method: "PUT", path: "/v1/products/prod%2F1", body: { price: 10, isActive: false } },
        { method: "GET", path: "/v1/products/prod%2F1", body: undefined },
        { method: "DELETE", path: "/v1/products/prod%2F1", body: undefined },
        { method: "POST", path: "/v1/services", body: { name: "Cắt tóc" } },
        { method: "PUT", path: "/v1/services/svc_1", body: { description: "45 phút" } },
        {
          method: "POST",
          path: "/v1/faqs",
          body: { question: "Ship?", answer: "1–2 ngày.", order: 0 },
        },
        { method: "PUT", path: "/v1/faqs/faq_1", body: { order: 0, isActive: false } },
      ]),
    );
  });
});
