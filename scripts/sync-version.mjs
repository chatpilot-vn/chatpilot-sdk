import { readFileSync, writeFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const contents = `// Keep this in sync with package.json. \`scripts/sync-version.mjs\` rewrites it during \`changeset version\`.
export const VERSION = ${JSON.stringify(pkg.version)};
`;

writeFileSync(new URL("../src/version.ts", import.meta.url), contents);
console.log(`src/version.ts -> ${pkg.version}`);
