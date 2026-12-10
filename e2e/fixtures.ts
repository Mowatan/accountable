import { execSync, spawn } from "node:child_process";
import { test as base, expect, type Locator, type Page } from "@playwright/test";
import { E2E_DB, REPO_ROOT } from "./env";

/**
 * Every test fails if the browser console shows an error or a page throws. A test that causes an
 * error on purpose (a rejected move, say) lists it in `allowedConsoleErrors`.
 */
export const test = base.extend<{ allowedConsoleErrors: RegExp[]; consoleErrors: string[] }>({
  allowedConsoleErrors: [[], { option: true }],
  consoleErrors: [
    async ({ page, allowedConsoleErrors }, use) => {
      const errors: string[] = [];
      page.on("console", (msg) => {
        if (msg.type() === "error") errors.push(msg.text());
      });
      page.on("pageerror", (err) => errors.push(err.message));
      await use(errors);
      const unexpected = errors.filter((e) => !allowedConsoleErrors.some((re) => re.test(e)));
      expect(unexpected, "browser console errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };

/** Replace the e2e database's data with fresh sample data, as `npm run seed` does. */
export function reseed(): string {
  return execSync("uv run python -m accountable.seed", {
    cwd: REPO_ROOT,
    env: { ...process.env, ACCOUNTABLE_DB: E2E_DB },
    encoding: "utf8",
  });
}

export async function apiGet<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(`/api${path}`);
  expect(response.ok()).toBeTruthy();
  return (await response.json()) as T;
}

export interface ApiDeal {
  id: number;
  name: string;
  stage: string;
  value_cents: number;
  probability: number;
  expected_cents: number;
  close_date: string | null;
  position: number;
  late: boolean;
  organization_name: string | null;
}

/** Today in the computer's local time, as the app sees it. */
export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function money(cents: number): string {
  return "US$" + Math.round(cents / 100).toLocaleString("en-US");
}

/**
 * Starts a second backend on the same database file and asks it something, then stops it.
 * Proves the data is on disk, not held in the running server's memory.
 */
export async function askFreshBackend<T>(path: string): Promise<T> {
  const port = 8799;
  const child = spawn("uv", ["run", "uvicorn", "accountable.main:app", "--host", "127.0.0.1", "--port", String(port)], {
    cwd: REPO_ROOT,
    env: { ...process.env, ACCOUNTABLE_DB: E2E_DB },
    stdio: "ignore",
  });
  try {
    for (let i = 0; i < 120; i++) {
      try {
        const r = await fetch(`http://127.0.0.1:${port}/api${path}`);
        if (r.ok) return (await r.json()) as T;
      } catch {
        // not up yet
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    throw new Error("The second backend didn't start");
  } finally {
    if (process.platform === "win32") execSync(`taskkill /pid ${child.pid} /T /F`, { stdio: "ignore" });
    else child.kill();
  }
}

/** Drag with the mouse in small steps, the way a person would. */
export async function dragWithMouse(page: Page, from: Locator, to: Locator, offsetY = 0) {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + 16);
  await page.mouse.down();
  await page.mouse.move(a.x + a.width / 2 + 8, a.y + 30, { steps: 4 });
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2 + offsetY, { steps: 20 });
  await page.waitForTimeout(150);
  await page.mouse.up();
}

export function column(page: Page, stage: string): Locator {
  return page.getByRole("region", { name: `${stage} column` });
}

export async function cardNames(page: Page, stage: string): Promise<string[]> {
  await page.getByTestId("board-open").waitFor();
  await page.locator("li [role=button]").first().waitFor();
  return column(page, stage).locator("li a").allTextContents();
}
