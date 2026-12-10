import { expect, reseed, test } from "./fixtures";

// SC1: start Accountable, open it in a browser and land on the dashboard, with sample data on every screen.

test.beforeAll(() => reseed());

test("opens on the dashboard with sample data on every screen, all from this computer", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (r) => {
    const host = new URL(r.url()).hostname;
    if (!["127.0.0.1", "localhost"].includes(host) && !r.url().startsWith("data:")) outside.push(r.url());
  });

  await page.goto("/");
  await expect(page.getByTestId("greeting")).toContainText(/Good (morning|afternoon|evening)\./);
  await expect(page.getByRole("link", { name: "Dashboard" })).toHaveClass(/bg-ink/);
  await expect(page.getByTestId("follow-ups").getByRole("listitem")).not.toHaveCount(0);
  await expect(page.getByTestId("recent-activity").getByRole("listitem")).toHaveCount(6);

  await page.getByRole("link", { name: "Organizations" }).click();
  await expect(page.getByRole("heading", { name: "Organizations" })).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(13);

  await page.getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByRole("row")).toHaveCount(41);

  await page.getByRole("link", { name: "Deals", exact: true }).click();
  await expect(page.getByRole("row")).toHaveCount(31);

  await page.getByRole("link", { name: "Pipeline" }).click();
  await expect(page.locator("li [role=button]")).toHaveCount(30);

  expect(outside, "requests that left this computer").toEqual([]);
});

test("unknown addresses show Page not found with a way back", async ({ page }) => {
  await page.goto("/no-such-page");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await page.getByRole("link", { name: "Go to the dashboard" }).click();
  await expect(page.getByTestId("greeting")).toBeVisible();
});

test.describe("a deleted or missing record", () => {
  test.use({ allowedConsoleErrors: [/404/] });

  test("shows not found", async ({ page }) => {
    await page.goto("/deals/9999");
    await expect(page.getByRole("heading", { name: "Deal not found" })).toBeVisible();
  });
});
