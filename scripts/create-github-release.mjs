import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const isDirectRun =
  process.argv[1] !== undefined && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun && process.argv.includes("--self-test")) {
  const sample = "# @chatpilot/sdk\n\n## 0.1.0\n\n- Initial\n\n## 0.2.0\n\n- Next\n";
  const section = extractChangelogSection(sample, "0.1.0");
  if (section !== "## 0.1.0\n\n- Initial") {
    throw new Error(`Changelog section mismatch:\n${section}`);
  }
  const missing = extractChangelogSection(sample, "9.9.9");
  if (!missing.includes("## 0.2.0")) {
    throw new Error("Missing version should fall back to the full changelog.");
  }
  console.log("release notes ok");
  process.exit(0);
}

if (isDirectRun) {
  const published = JSON.parse(process.env.PUBLISHED || "[]");
  if (!Array.isArray(published) || published.length === 0) {
    console.log("No published packages to release.");
    process.exit(0);
  }
  const changelog = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8");
  for (const pkg of published) {
    const tag = `v${pkg.version}`;
    const notesPath = writeNotes(pkg, changelog);
    const title = `${pkg.name} ${tag}`;
    // changesets only pushes the tag when it also opens the GitHub Release.
    // This workflow creates the release itself, so the tag has to be published first.
    pushTag(tag, process.env.GITHUB_SHA ?? "HEAD");
    if (githubReleaseExists(tag)) {
      execFileSync("gh", ["release", "edit", tag, "--title", title, "--notes-file", notesPath], {
        stdio: "inherit",
      });
      continue;
    }
    execFileSync(
      "gh",
      [
        "release",
        "create",
        tag,
        "--title",
        title,
        "--notes-file",
        notesPath,
        "--target",
        process.env.GITHUB_SHA ?? "HEAD",
        "--verify-tag",
      ],
      { stdio: "inherit" },
    );
  }
}

function pushTag(tag, target) {
  try {
    execFileSync("git", ["rev-parse", "--verify", "--quiet", `refs/tags/${tag}`], {
      stdio: "ignore",
    });
  } catch {
    execFileSync("git", ["tag", tag, target], { stdio: "inherit" });
  }
  execFileSync("git", ["push", "origin", `refs/tags/${tag}`], { stdio: "inherit" });
}

function githubReleaseExists(tag) {
  try {
    execFileSync("gh", ["release", "view", tag], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
}

function writeNotes(pkg, source) {
  const section = extractChangelogSection(source, pkg.version);
  const body = [
    section.trim(),
    "",
    `npm: https://www.npmjs.com/package/${pkg.name}`,
    "API documentation: https://chatpilot.vn/docs/api-integration",
    "",
  ].join("\n");
  const dir = mkdtempSync(join(tmpdir(), "chatpilot-release-"));
  const notesPath = join(dir, "notes.md");
  writeFileSync(notesPath, body);
  return notesPath;
}

export function extractChangelogSection(source, version) {
  const lines = source.split(/\r?\n/);
  const header = `## ${version}`;
  const start = lines.findIndex((line) => line.trim() === header);
  if (start === -1) return source.trim();
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (lines[index].startsWith("## ")) {
      end = index;
      break;
    }
  }
  return lines.slice(start, end).join("\n").trim();
}
