import { execFileSync } from "node:child_process";

const MAX_PACK_BYTES = 750_000;
const MAX_MAP_BYTES = 200_000;

const raw = execFileSync("npm", ["pack", "--json", "--dry-run"], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "pipe"],
});
const start = raw.indexOf("[");
if (start === -1) {
  console.error(raw);
  throw new Error("npm pack did not return JSON.");
}

const packed = JSON.parse(raw.slice(start));
const entry = packed[0];
const files = entry.files.map((file) => file.path);

function allowed(path) {
  return (
    path === "package.json" ||
    path === "README.md" ||
    path === "README.vi.md" ||
    path === "LICENSE" ||
    path.startsWith("dist/")
  );
}

const rejected = files.filter((path) => {
  if (!allowed(path)) return true;
  if (path.includes(".env") || path.split("/").includes("test") || path.startsWith("examples/")) {
    return true;
  }
  return false;
});

if (rejected.length > 0) {
  console.error("Unexpected files in the npm tarball:");
  for (const path of rejected) console.error(`  ${path}`);
  process.exit(1);
}

const oversizedMaps = entry.files.filter(
  (file) => file.path.endsWith(".map") && file.size > MAX_MAP_BYTES,
);
if (oversizedMaps.length > 0) {
  console.error("Sourcemaps over the size budget:");
  for (const file of oversizedMaps) console.error(`  ${file.path} ${file.size}`);
  process.exit(1);
}

if (entry.size > MAX_PACK_BYTES) {
  console.error(`Packed size ${entry.size} exceeds ${MAX_PACK_BYTES} bytes.`);
  process.exit(1);
}

console.log(`pack ok files=${files.length} bytes=${entry.size}`);
