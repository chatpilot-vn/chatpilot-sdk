import type { ChatPilot, Product, ProductUpdateParams } from "@chatpilot/sdk";

export interface SourceProduct {
  sku: string;
  name: string;
  price: number;
  description?: string;
}

export interface SyncSummary {
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  errors: number;
}

export interface SourcePage {
  items: SourceProduct[];
  totalPages: number;
}

const empty = (): SyncSummary => ({ created: 0, updated: 0, unchanged: 0, skipped: 0, errors: 0 });

export function parseCatalog(text: string, filename: string): SourceProduct[] {
  if (filename.endsWith(".csv")) return parseCsv(text);
  const parsed: unknown = JSON.parse(text);
  const rows = Array.isArray(parsed)
    ? parsed
    : isRecord(parsed) && Array.isArray(parsed.items)
      ? parsed.items
      : undefined;
  if (!rows) throw new Error("Catalog must be a JSON array, { items }, or a CSV file.");
  return rows.map((row, index) => validateRow(row, index));
}

export async function collectPages(
  load: (page: number) => Promise<SourcePage>,
): Promise<SourceProduct[]> {
  const rows: SourceProduct[] = [];
  for (let page = 1; page <= 100; page += 1) {
    const result = await load(page);
    rows.push(...result.items);
    if (
      result.items.length === 0 ||
      !Number.isFinite(result.totalPages) ||
      page >= result.totalPages
    ) {
      return rows;
    }
  }
  throw new Error("Stopped after 100 source pages.");
}

export async function syncProducts(
  client: ChatPilot,
  rows: readonly SourceProduct[],
  options: { dryRun?: boolean } = {},
): Promise<SyncSummary> {
  const summary = empty();
  const existing = await client.products.list();
  const bySku = new Map<string, Product>();
  for (const product of existing) {
    if (product.sku) bySku.set(product.sku, product);
  }

  for (const row of rows) {
    try {
      const current = bySku.get(row.sku);
      if (current && current.source !== "local") {
        summary.skipped += 1;
        continue;
      }
      if (!current) {
        summary.created += 1;
        if (!options.dryRun) {
          const created = await client.products.create({
            name: row.name,
            price: row.price,
            sku: row.sku,
            description: row.description,
          });
          bySku.set(row.sku, created);
        } else {
          bySku.set(row.sku, placeholder(row));
        }
        continue;
      }
      const patch = diff(current, row);
      if (!patch) {
        summary.unchanged += 1;
        continue;
      }
      summary.updated += 1;
      if (!options.dryRun) {
        bySku.set(row.sku, await client.products.update(current.id, patch));
      }
    } catch {
      summary.errors += 1;
    }
  }
  return summary;
}

function diff(current: Product, row: SourceProduct): ProductUpdateParams | undefined {
  const patch: ProductUpdateParams = {};
  if (current.name !== row.name) patch.name = row.name;
  if (current.price !== row.price) patch.price = row.price;
  if ((current.description ?? "") !== (row.description ?? ""))
    patch.description = row.description ?? "";
  return Object.keys(patch).length > 0 ? patch : undefined;
}

function placeholder(row: SourceProduct): Product {
  return {
    id: `pending-${row.sku}`,
    name: row.name,
    price: row.price,
    description: row.description,
    imageUrls: [],
    sku: row.sku,
    isActive: true,
    source: "local",
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

function parseCsv(text: string): SourceProduct[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const header = lines[0]?.split(",").map((cell) => cell.trim());
  if (!header || header[0] !== "sku")
    throw new Error("CSV header must start with sku,name,price,description.");
  return lines.slice(1).map((line, index) => {
    const cells = line.split(",").map((cell) => cell.trim());
    return validateRow(
      {
        sku: cells[0],
        name: cells[1],
        price: cells[2] === undefined ? undefined : Number(cells[2]),
        description: cells[3],
      },
      index,
    );
  });
}

function validateRow(row: unknown, index: number): SourceProduct {
  if (!isRecord(row) || typeof row.sku !== "string" || typeof row.name !== "string") {
    throw new Error(`Row ${index + 1} needs sku and name.`);
  }
  if (typeof row.price !== "number" || !Number.isFinite(row.price)) {
    throw new Error(`Row ${index + 1} needs a numeric price.`);
  }
  const product: SourceProduct = { sku: row.sku, name: row.name, price: row.price };
  if (typeof row.description === "string" && row.description.length > 0)
    product.description = row.description;
  return product;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
