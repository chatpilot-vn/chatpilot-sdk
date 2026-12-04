import { readFileSync } from "node:fs";
import ChatPilot from "@chatpilot/sdk";
import { parseCatalog, syncProducts } from "./sync.ts";

const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const file = args.find((arg) => arg.endsWith(".json") || arg.endsWith(".csv"));

if (!file) {
  console.error("Usage: tsx index.ts [--dry-run] catalog.json");
  process.exit(1);
}

const apiKey = process.env.CHATPILOT_API_KEY;
if (!apiKey) {
  console.error("Set CHATPILOT_API_KEY.");
  process.exit(1);
}

const rows = parseCatalog(readFileSync(file, "utf8"), file);
const summary = await syncProducts(
  new ChatPilot({ apiKey, baseUrl: process.env.CHATPILOT_BASE_URL }),
  rows,
  { dryRun },
);
console.log(
  `${dryRun ? "dry-run " : ""}created=${summary.created} updated=${summary.updated} unchanged=${summary.unchanged} skipped=${summary.skipped} errors=${summary.errors}`,
);
if (summary.errors > 0) process.exit(1);
