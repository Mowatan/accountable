import { defineConfig } from "@playwright/test";
import { API_PORT, BASE_URL, E2E_DB, REPO_ROOT, WEB_PORT } from "./env";

const env = {
  ACCOUNTABLE_DB: E2E_DB,
  ACCOUNTABLE_API_PORT: String(API_PORT),
  ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
};

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  // The tests share one database and reseed it, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  // The HTML report, with a trace of each failed test, is what CI uploads when a run fails.
  // To open it here: npx playwright show-report playwright-report
  reporter: [["list"], ["html", { outputFolder: "../playwright-report", open: "never" }]],
  outputDir: "../test-results",
  use: {
    baseURL: BASE_URL,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: `uv run python -m accountable.seed && uv run uvicorn accountable.main:app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: REPO_ROOT,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: "npm run dev --workspace frontend -- --bypass-lock",
      cwd: REPO_ROOT,
      url: BASE_URL,
      env,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});
