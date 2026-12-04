import assert from "node:assert/strict";
import { test } from "node:test";
import ChatPilot from "@chatpilot/sdk";
import type { Product } from "@chatpilot/sdk";
import { collectPages, parseCatalog, syncProducts } from "./sync.ts";

function product(overrides: Partial<Product> & Pick<Product, "id" | "sku" | "source">): Product {
  return {
    name: "Old",
    price: 100,
    imageUrls: [],
    isActive: true,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

test("creates, updates, skips synced rows, and does not duplicate a SKU", async () => {
  const calls: string[] = [];
  const client = new ChatPilot({
    apiKey: "test-key",
    baseUrl: "https://api.chatpilot.test",
    maxRetries: 0,
    fetch: async (input, init) => {
      const url = new URL(String(input));
      calls.push(`${init?.method ?? "GET"} ${url.pathname}`);
      if ((init?.method ?? "GET") === "GET") {
        return Response.json([
          product({
            id: "prod_local",
            sku: "AO-01",
            source: "local",
            name: "Ao thun",
            price: 199000,
          }),
          product({ id: "prod_sapo", sku: "SAPO-1", source: "sapo", name: "Synced", price: 10 }),
        ]);
      }
      if (init?.method === "POST") {
        const body = JSON.parse(String(init.body)) as { sku: string; name: string; price: number };
        return Response.json(
          product({
            id: "prod_new",
            sku: body.sku,
            source: "local",
            name: body.name,
            price: body.price,
          }),
        );
      }
      const body = JSON.parse(String(init?.body)) as { price?: number; name?: string };
      return Response.json(
        product({
          id: "prod_local",
          sku: "AO-01",
          source: "local",
          name: body.name ?? "Ao thun",
          price: body.price ?? 179000,
        }),
      );
    },
  });

  const summary = await syncProducts(client, [
    { sku: "AO-01", name: "Ao thun", price: 179000 },
    { sku: "AO-02", name: "Ao polo", price: 249000 },
    { sku: "AO-02", name: "Ao polo", price: 259000 },
    { sku: "SAPO-1", name: "Changed in source", price: 11 },
  ]);

  assert.deepEqual(summary, { created: 1, updated: 2, unchanged: 0, skipped: 1, errors: 0 });
  assert.deepEqual(calls, [
    "GET /v1/products",
    "PUT /v1/products/prod_local",
    "POST /v1/products",
    "PUT /v1/products/prod_new",
  ]);
});

test("dry-run does not write, and a paged source is flattened", async () => {
  let writes = 0;
  const client = new ChatPilot({
    apiKey: "test-key",
    baseUrl: "https://api.chatpilot.test",
    maxRetries: 0,
    fetch: async (_input, init) => {
      if ((init?.method ?? "GET") !== "GET") writes += 1;
      return Response.json([]);
    },
  });
  const summary = await syncProducts(client, [{ sku: "AO-03", name: "Mu", price: 90000 }], {
    dryRun: true,
  });
  assert.equal(summary.created, 1);
  assert.equal(writes, 0);

  const rows = await collectPages(async (page) => ({
    items: [{ sku: `SKU-${page}`, name: "Item", price: page }],
    totalPages: 2,
  }));
  assert.deepEqual(
    rows.map((row) => row.sku),
    ["SKU-1", "SKU-2"],
  );

  const csv = parseCatalog("sku,name,price,description\nAO-04,Non,120000,Linen\n", "catalog.csv");
  assert.equal(csv[0]?.description, "Linen");
});
