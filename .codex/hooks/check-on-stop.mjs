// Claude Code Stop hook: runs `npm run check:quick` when Claude finishes a turn. If a check fails, it
// keeps Claude working and sends it the failures to fix. It blocks only once: Claude Code sets
// stop_hook_active when Claude is already carrying on because of this hook, and then it lets Claude
// stop, so it can't loop forever.

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MAX_LINES = 80;

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
if (input.stop_hook_active) process.exit(0);

const run = spawnSync("npm run check:quick 2>&1", {
  shell: true,
  encoding: "utf8",
  cwd: process.env.CLAUDE_PROJECT_DIR ?? process.cwd(),
  env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0" },
  maxBuffer: 64 * 1024 * 1024,
});
if (run.status === 0) process.exit(0);

// The output has a section per step, headed "=== name ===", then a summary with PASS or FAIL for each.
// Only the failed steps' sections go back, each cut to its last lines.
const output = run.stdout ?? "";
const failed = [...output.matchAll(/^FAIL {2}(.+)$/gm)].map((m) => m[1].trim());
const sections = failed.map((name) => {
  const start = output.indexOf(`=== ${name} ===`);
  const end = output.indexOf("\n=== ", start + 1);
  const lines = output.slice(start, end === -1 ? undefined : end).trim().split("\n");
  return lines.length > MAX_LINES ? [lines[0], "…", ...lines.slice(-MAX_LINES)].join("\n") : lines.join("\n");
});

const reason = [
  `npm run check:quick failed${failed.length ? `: ${failed.join(", ")}` : ""}. Fix every failure without weakening ` +
    "any rule, then run npm run check:quick again to confirm it passes.",
  ...(sections.length ? sections : [output.slice(-6000)]),
].join("\n\n");
console.log(JSON.stringify({ decision: "block", reason }));
