import assert from "node:assert/strict";
import { test } from "node:test";
import ChatPilot from "@chatpilot/sdk";
import { ask, listConversations } from "./lib.ts";

const conversation = {
  id: "conv_1",
  senderId: "user_1",
  source: "api",
  aiEnabled: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

function client(
  handler: (url: URL, init?: RequestInit) => Response | Promise<Response>,
): ChatPilot {
  return new ChatPilot({
    apiKey: "test-key",
    baseUrl: "https://api.chatpilot.test",
    maxRetries: 0,
    fetch: async (input, init) => handler(new URL(String(input)), init),
  });
}

test("pages through conversations", async () => {
  const seen: string[] = [];
  const sdk = client((url) => {
    seen.push(`${url.pathname}${url.search}`);
    const page = Number(url.searchParams.get("page") ?? "1");
    return Response.json({
      conversations: [{ ...conversation, id: `conv_${page}` }],
      total: 2,
      page,
      limit: 1,
      totalPages: 2,
      counts: { api: 2 },
    });
  });
  const rows = await listConversations(sdk, "api");
  assert.deepEqual(
    rows.map((row) => row.id),
    ["conv_1", "conv_2"],
  );
  assert.equal(seen[0], "/v1/conversations?page=1&source=api");
});

test("maps rate limit and authentication errors", async () => {
  const limited = client(
    () =>
      new Response(JSON.stringify({ message: "slow" }), {
        status: 429,
        headers: { "retry-after": "3" },
      }),
  );
  const limit = await ask(limited, "user_1", "Xin chào");
  assert.equal(limit.ok, false);
  if (!limit.ok) assert.equal(limit.kind, "rate_limit");

  const rejected = client(() => new Response(JSON.stringify({ message: "no" }), { status: 401 }));
  const auth = await ask(rejected, "user_1", "Xin chào");
  assert.deepEqual(auth, { ok: false, kind: "auth" });
});
