// Runs every test suite, even when an earlier one fails, then prints a summary.
// Exits with 1 if any suite failed, so `npm test` fails if any test fails.
//
//   node scripts/test.mjs            all suites
//   node scripts/test.mjs web api    only the named ones

import { spawnSync } from "node:child_process";

const SUITES = {
  web: { name: "Frontend unit tests (Vitest)", command: "npm run test:web" },
  api: { name: "Backend unit tests (pytest)", command: "npm run test:api" },
  e2e: { name: "End-to-end tests (Playwright, Chrome)", command: "npm run test:e2e" },
};

const chosen = process.argv.slice(2);
const unknown = chosen.filter((key) => !(key in SUITES));
if (unknown.length) {
  console.error(`Unknown suite: ${unknown.join(", ")}. Choose from: ${Object.keys(SUITES).join(", ")}`);
  process.exit(2);
}

// The e2e servers' ports, as in e2e/env.ts.
const E2E_PORTS = [8765, 5765];

/** Process ids listening on a port, with their command lines. */
function listeners(port) {
  if (process.platform === "win32") {
    const ps = `Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-CimInstance Win32_Process -Filter "ProcessId=$($_.OwningProcess)"; "$($_.OwningProcess)\`t$($p.CommandLine)" }`;
    const out = spawnSync("powershell", ["-NoProfile", "-Command", ps], { encoding: "utf8" }).stdout ?? "";
    return out.split(/\r?\n/).filter(Boolean).map((line) => line.split("\t"));
  }
  const pids = (spawnSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], { encoding: "utf8" }).stdout ?? "").split("\n").filter(Boolean);
  return pids.map((pid) => [pid, spawnSync("ps", ["-o", "command=", "-p", pid], { encoding: "utf8" }).stdout?.trim() ?? ""]);
}

/**
 * An interrupted test run (Ctrl+C on Windows, say) can leave its servers running, and the next run
 * would fail because the port is taken. Stop leftovers from this repo; refuse to touch anything else.
 */
function freeE2ePorts() {
  for (const port of E2E_PORTS) {
    for (const [pid, command] of listeners(port)) {
      if (!command.toLowerCase().includes("accountable")) {
        console.error(`Port ${port} is used by another program (process ${pid}: ${command}). Stop it, then run the tests again.`);
        return false;
      }
      console.log(`Stopping a leftover test server on port ${port} (process ${pid}).`);
      if (process.platform === "win32") spawnSync("taskkill", ["/PID", pid, "/T", "/F"], { stdio: "ignore" });
      else spawnSync("kill", [pid]);
    }
  }
  return true;
}

const results = [];
for (const key of chosen.length ? chosen : Object.keys(SUITES)) {
  const suite = SUITES[key];
  console.log(`\n=== ${suite.name} ===\n`);
  if (key === "e2e" && !freeE2ePorts()) {
    results.push({ ...suite, passed: false });
    continue;
  }
  const { status } = spawnSync(suite.command, { stdio: "inherit", shell: true });
  results.push({ ...suite, passed: status === 0 });
}

console.log("\n=== Summary ===");
for (const r of results) console.log(`${r.passed ? "PASS" : "FAIL"}  ${r.name}`);
const failed = results.filter((r) => !r.passed).length;
console.log(failed ? `\n${failed} of ${results.length} suites failed.` : `\nAll ${results.length} suites passed.`);
process.exit(failed ? 1 : 0);
