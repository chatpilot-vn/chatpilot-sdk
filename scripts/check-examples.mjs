import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const examplesDir = join(root, "examples");
const names = readdirSync(examplesDir)
  .filter((name) => name !== "n8n")
  .filter((name) => existsSync(join(examplesDir, name, "package.json")))
  .sort();

if (names.length === 0) {
  throw new Error("No examples with a package.json were found.");
}

for (const name of names) {
  const cwd = join(examplesDir, name);
  console.log(`\n== example ${name}`);
  execFileSync("npm", ["install"], { cwd, stdio: "inherit" });
  execFileSync("npm", ["run", "typecheck"], { cwd, stdio: "inherit" });
  execFileSync("npm", ["test"], { cwd, stdio: "inherit" });
}

console.log(`\nexamples ok (${names.join(", ")})`);
