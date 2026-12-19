// Looks for secrets across the repo with gitleaks, in two passes:
//  1. every commit on every branch, including branches fetched from remotes;
//  2. the files on disk, so a secret is caught before it's committed.
// The second pass leaves out what git ignores, such as .env, node_modules and .venv: git never commits
// those, so .env is where local keys belong. Exits with 1 if gitleaks finds anything.
//
//   node scripts/gitleaks.mjs            both passes, for npm run check
//   node scripts/gitleaks.mjs --staged   only what's staged, for the pre-commit hook

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const INSTALL = `gitleaks isn't installed. Install it once, then run this again:
  Mac:     brew install gitleaks
  Windows: winget install -e --id Gitleaks.Gitleaks
  Linux:   https://github.com/gitleaks/gitleaks/releases`;

const OPTIONS = ["--no-banner", "--redact", "--verbose", "--log-level", "warn"];

function gitleaks(args) {
  const { status, error } = spawnSync("gitleaks", [...args, ...OPTIONS], { stdio: "inherit" });
  if (error) {
    console.error(INSTALL);
    process.exit(1);
  }
  return status === 0;
}

/** What git ignores, as gitleaks path patterns: a folder covers everything in it. */
function ignoredPaths() {
  const out = spawnSync("git", ["ls-files", "--others", "--ignored", "--exclude-standard", "--directory", "-z"], {
    encoding: "utf8",
  }).stdout;
  return out
    .split("\0")
    .filter(Boolean)
    .map((path) => {
      const escaped = path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return path.endsWith("/") ? `^${escaped}` : `^${escaped}$`;
    });
}

/** gitleaks' own rules, or the repo's .gitleaks.toml if it has one, plus the ignored paths. */
function configFile(dir) {
  const own = resolve(".gitleaks.toml");
  const base = existsSync(own) ? `path = ${JSON.stringify(own)}` : "useDefault = true";
  const paths = ignoredPaths().map((p) => `  '''${p}''',`);
  // gitleaks rejects an allowlist with no paths, which happens on a fresh checkout such as CI's
  const allowlist = paths.length
    ? `\n[[allowlists]]\ndescription = "Ignored by git"\npaths = [\n${paths.join("\n")}\n]\n`
    : "";
  const file = join(dir, "gitleaks.toml");
  writeFileSync(file, `[extend]\n${base}\n${allowlist}`);
  return file;
}

if (process.argv.includes("--staged")) {
  const staged = gitleaks(["git", ".", "--pre-commit", "--staged"]);
  process.exit(staged ? 0 : 1);
}

console.log("Every commit on every branch:");
const history = gitleaks(["git", ".", "--log-opts=--all"]);

console.log("\nThe files on disk, leaving out what git ignores:");
const dir = mkdtempSync(join(tmpdir(), "accountable-gitleaks-"));
let files;
try {
  files = gitleaks(["dir", ".", "--config", configFile(dir)]);
} finally {
  rmSync(dir, { recursive: true, force: true });
}

if (history && files) console.log("\nNo secrets found.");
process.exit(history && files ? 0 : 1);
