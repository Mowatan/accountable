// Shared by test.mjs and check.mjs: runs each step, even when an earlier one fails, then prints a summary.

import { spawnSync } from "node:child_process";

// The e2e servers' ports, as in e2e/env.ts.
const E2E_PORTS = [8765, 5765];

/** Process ids listening on a port, with their command lines. */
function listeners(port) {
  if (process.platform === "win32") {
    const ps = `Get-NetTCPConnection -LocalPort ${port} -State Listen -ErrorAction SilentlyContinue | ForEach-Object { $p = Get-CimInstance Win32_Process -Filter "ProcessId=$($_.OwningProcess)"; "$($_.OwningProcess)\`t$($p.CommandLine)" }`;
    const out = spawnSync("powershell", ["-NoProfile", "-Command", ps], { encoding: "utf8" }).stdout ?? "";
    return out
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => line.split("\t"));
  }
  const pids = (
    spawnSync("lsof", ["-nP", `-iTCP:${port}`, "-sTCP:LISTEN", "-t"], { encoding: "utf8" }).stdout ?? ""
  )
    .split("\n")
    .filter(Boolean);
  return pids.map((pid) => [
    pid,
    spawnSync("ps", ["-o", "command=", "-p", pid], { encoding: "utf8" }).stdout?.trim() ?? "",
  ]);
}

/**
 * An interrupted test run (Ctrl+C on Windows, say) can leave its servers running, and the next run
 * would fail because the port is taken. Stop leftovers from this repo; refuse to touch anything else.
 */
export function freeE2ePorts() {
  for (const port of E2E_PORTS) {
    for (const [pid, command] of listeners(port)) {
      if (!command.toLowerCase().includes("accountable")) {
        console.error(
          `Port ${port} is used by another program (process ${pid}: ${command}). Stop it, then run the tests again.`,
        );
        return false;
      }
      console.log(`Stopping a leftover test server on port ${port} (process ${pid}).`);
      if (process.platform === "win32") spawnSync("taskkill", ["/PID", pid, "/T", "/F"], { stdio: "ignore" });
      else spawnSync("kill", [pid]);
    }
  }
  return true;
}

/** The test suites, as steps. The unit tests also fail if their coverage is under 80%. */
export const TEST_SUITES = {
  web: { name: "Frontend unit tests (Vitest, coverage)", command: "npm run test:web" },
  api: { name: "Backend unit tests (pytest, coverage)", command: "npm run test:api" },
  e2e: { name: "End-to-end tests (Playwright, Chrome)", command: "npm run test:e2e", before: freeE2ePorts },
};

/**
 * Runs each step's shell command in turn, then prints PASS or FAIL for each and exits with 1 if any failed.
 * A step's `before` runs first and can fail the step by returning false.
 */
export function runSteps(steps) {
  const results = [];
  for (const step of steps) {
    console.log(`\n=== ${step.name} ===\n`);
    if (step.before && !step.before()) {
      results.push({ ...step, passed: false });
      continue;
    }
    const { status } = spawnSync(step.command, { stdio: "inherit", shell: true });
    results.push({ ...step, passed: status === 0 });
  }

  console.log("\n=== Summary ===");
  for (const r of results) console.log(`${r.passed ? "PASS" : "FAIL"}  ${r.name}`);
  const failed = results.filter((r) => !r.passed).length;
  console.log(
    failed ? `\n${failed} of ${results.length} steps failed.` : `\nAll ${results.length} steps passed.`,
  );
  process.exit(failed ? 1 : 0);
}
