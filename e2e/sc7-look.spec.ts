import path from "node:path";
import { apiGet, expect, reseed, test } from "./fixtures";
import { REPO_ROOT } from "./env";

// SC7: every screen follows the brand, and the dashboard has a line chart, a bar chart and a visual of
// the pipeline. Full-page screenshots are saved for checking by eye against mockup C.

test.beforeAll(() => reseed());

const SHOTS = path.join(REPO_ROOT, "test-results", "screens");

test("the brand fonts and colors are in use, loaded from this computer", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  const fonts = await page.evaluate(() => ({
    sans: document.fonts.check('14px "Instrument Sans"'),
    serif: document.fonts.check('44px "Instrument Serif"'),
    mono: document.fonts.check('14px "JetBrains Mono"'),
  }));
  expect(fonts).toEqual({ sans: true, serif: true, mono: true });

  const styles = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    const greeting = getComputedStyle(document.querySelector("[data-testid=greeting]")!);
    const figure = getComputedStyle(document.querySelector("[data-testid=open-pipeline]")!);
    return { background: body.backgroundColor, ink: body.color, greeting: greeting.fontFamily, figure: figure.fontFamily, body: body.fontFamily };
  });
  expect(styles.background).toBe("rgb(240, 244, 245)");
  expect(styles.ink).toBe("rgb(7, 59, 76)");
  expect(styles.body).toContain("Instrument Sans");
  expect(styles.greeting).toContain("Instrument Serif");
  expect(styles.figure).toContain("JetBrains Mono");
});

test("the dashboard has a line chart, a bar chart and a visual of the pipeline", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("revenue-chart").locator("path.recharts-area-curve").first()).toBeVisible();
  await expect(page.getByTestId("won-lost-chart").locator(".recharts-bar-rectangle").first()).toBeVisible();
  await expect(page.getByTestId("pipeline-donut").locator(".recharts-pie-sector").first()).toBeVisible();
  await expect(page.getByTestId("funnel").getByRole("listitem")).toHaveCount(5);

  // Hovering on a chart shows exact figures.
  const chart = page.getByTestId("revenue-chart");
  const box = (await chart.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await expect(chart.locator(".recharts-tooltip-wrapper")).toContainText(/US\$[\d,]+/);
});

test("every screen renders cleanly, saved for review against mockup C", async ({ page }) => {
  const deals = await apiGet<{ id: number }[]>(page, "/deals");
  const contacts = await apiGet<{ id: number }[]>(page, "/contacts");
  const orgs = await apiGet<{ id: number }[]>(page, "/organizations");
  const screens: [string, string][] = [
    ["dashboard", "/"],
    ["organizations", "/organizations"],
    ["organization", `/organizations/${orgs[0].id}`],
    ["contacts", "/contacts"],
    ["contact", `/contacts/${contacts[0].id}`],
    ["deals", "/deals"],
    ["deal", `/deals/${deals[0].id}`],
    ["pipeline", "/pipeline"],
    ["not-found", "/nowhere"],
  ];
  for (const [name, url] of screens) {
    await page.goto(url);
    await expect(page.locator("main")).not.toContainText("Loading…");
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
  }
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
  await page.screenshot({ path: path.join(SHOTS, "deal-form-errors.png") });
});

test("the layout still works at 1024px wide", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  for (const url of ["/", "/organizations", "/contacts", "/deals", "/pipeline"]) {
    await page.goto(url);
    await expect(page.locator("main")).not.toContainText("Loading…");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${url} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});
