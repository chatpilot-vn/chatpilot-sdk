import { execFileSync } from "node:child_process";

const published = JSON.parse(process.env.PUBLISHED || "[]");
if (!Array.isArray(published) || published.length === 0) {
  console.log("No published packages to release.");
  process.exit(0);
}

for (const pkg of published) {
  const tag = `v${pkg.version}`;
  execFileSync(
    "gh",
    [
      "release",
      "create",
      tag,
      "--title",
      `${pkg.name} ${tag}`,
      "--notes-file",
      "CHANGELOG.md",
      "--target",
      process.env.GITHUB_SHA ?? "HEAD",
      "--verify-tag",
    ],
    { stdio: "inherit" },
  );
}
