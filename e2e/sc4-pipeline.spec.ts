import { apiGet, cardNames, column, dragWithMouse, expect, money, reseed, test, todayIso, type ApiDeal } from "./fixtures";

// SC4: dragging a deal changes its stage and probability; Won and Lost set the close date to today; a
// card stays where it's dropped after a refresh; the figures change as soon as the card moves; a deal
// added in a column starts at that stage; late deals stand out.

test.beforeEach(() => reseed());

function fullDate(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).replace("Sept", "Sep");
}

test("drag to another column with the mouse: stage and probability change, and the deals list shows both", async ({ page }) => {
  await page.goto("/pipeline");
  const [first] = await cardNames(page, "New");
  const card = column(page, "New").locator("li", { hasText: first });
  await dragWithMouse(page, card, column(page, "Proposal").locator("li").first());

  await expect.poll(() => cardNames(page, "Proposal")).toContain(first);
  await expect(page.getByText(`Moved ${first} to Proposal`)).toBeVisible();
  await expect(column(page, "Proposal").locator("li", { hasText: first }).getByRole("img", { name: "50% probability" })).toBeVisible();

  await page.getByRole("link", { name: "Deals", exact: true }).click();
  const row = page.getByRole("row", { name: new RegExp(first) });
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("50%");

  await row.getByRole("cell").first().click();
  await expect(page.getByRole("list", { name: "Timeline" }).getByRole("listitem").first()).toContainText("Moved from New to Proposal");
});

test("drag with the keyboard", async ({ page }) => {
  await page.goto("/pipeline");
  const [first] = await cardNames(page, "Qualified");
  const card = column(page, "Qualified").locator("li", { hasText: first });
  await card.locator("[role=button]").focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(150);
  await page.keyboard.press("Space");

  await expect.poll(() => cardNames(page, "Proposal")).toContain(first);
  const deal = (await apiGet<ApiDeal[]>(page, "/deals")).find((d) => d.name === first)!;
  expect([deal.stage, deal.probability]).toEqual(["proposal", 50]);
});

test("dragging to Won sets the close date to today", async ({ page }) => {
  await page.goto("/pipeline");
  const [first] = await cardNames(page, "Negotiation");
  await dragWithMouse(page, column(page, "Negotiation").locator("li", { hasText: first }), column(page, "Won").locator("li").first());
  await expect.poll(() => cardNames(page, "Won")).toContain(first);

  const deal = (await apiGet<ApiDeal[]>(page, "/deals")).find((d) => d.name === first)!;
  expect([deal.stage, deal.probability, deal.close_date]).toEqual(["won", 100, todayIso()]);
  await page.getByRole("link", { name: "Deals", exact: true }).click();
  await expect(page.getByRole("row", { name: new RegExp(first) })).toContainText(fullDate(todayIso()));
});

test("a card dropped higher or lower in its own column stays there after a refresh", async ({ page }) => {
  await page.goto("/pipeline");
  const before = await cardNames(page, "Won");
  const fourth = before[3];
  await dragWithMouse(page, column(page, "Won").locator("li", { hasText: fourth }), column(page, "Won").locator("li").first(), -20);
  await expect.poll(async () => (await cardNames(page, "Won"))[0]).toBe(fourth);
  const after = await cardNames(page, "Won");
  expect(after).toEqual([fourth, ...before.filter((n) => n !== fourth)]);

  await page.reload();
  await expect.poll(() => cardNames(page, "Won")).toEqual(after);

  // And back down again.
  const top = after[0];
  await dragWithMouse(page, column(page, "Won").locator("li", { hasText: top }), column(page, "Won").locator("li").nth(2), 20);
  await expect.poll(async () => (await cardNames(page, "Won")).indexOf(top)).toBe(2);
  const moved = await cardNames(page, "Won");
  await page.reload();
  await expect.poll(() => cardNames(page, "Won")).toEqual(moved);
});

test("the figures change as soon as the card moves, before the server replies", async ({ page }) => {
  const deals = await apiGet<ApiDeal[]>(page, "/deals");
  const open = deals.filter((d) => ["new", "qualified", "proposal", "negotiation"].includes(d.stage));
  const openTotal = open.reduce((s, d) => s + d.value_cents, 0);

  let release: () => void = () => {};
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });

  await page.goto("/pipeline");
  await expect(page.getByTestId("board-open")).toHaveText(money(openTotal));
  const [first] = await cardNames(page, "New");
  const deal = open.find((d) => d.name === first)!;
  const newColumnBefore = open.filter((d) => d.stage === "new").reduce((s, d) => s + d.value_cents, 0);

  await dragWithMouse(page, column(page, "New").locator("li", { hasText: first }), column(page, "Won").locator("li").first());

  // The server hasn't answered yet.
  await expect(page.getByTestId("board-open")).toHaveText(money(openTotal - deal.value_cents));
  await expect(column(page, "New").getByTestId("column-value")).toHaveText(money(newColumnBefore - deal.value_cents));
  await expect(column(page, "New").getByTestId("column-count")).toHaveText("2");
  release();
  await expect(page.getByText(`Moved ${first} to Won`)).toBeVisible();
});

test.describe("when the server rejects a move", () => {
  test.use({ allowedConsoleErrors: [/500/] });

  test("the card goes back and an error appears", async ({ page }) => {
    await page.route("**/api/deals/*/move", (route) => route.fulfill({ status: 500, body: "{}" }));
    await page.goto("/pipeline");
    const before = await cardNames(page, "New");
    await dragWithMouse(page, column(page, "New").locator("li").first(), column(page, "Lost").locator("li").first());
    await expect(page.getByText(`Couldn't move ${before[0]}. It's back where it was.`)).toBeVisible();
    await expect.poll(() => cardNames(page, "New")).toEqual(before);
  });
});

test("a deal added in a column starts at that stage", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "New deal in Negotiation" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await expect(dialog.getByLabel("Stage")).toHaveValue("negotiation");
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("75");
  await dialog.getByLabel("Name").fill("Rooftop solar survey");
  await dialog.getByLabel("Organization").selectOption({ label: "Saltmarsh Energy" });
  await dialog.getByLabel("Value (US$)").fill("30000");
  await dialog.getByRole("button", { name: "Add deal" }).click();

  await expect.poll(async () => (await cardNames(page, "Negotiation"))[0]).toBe("Rooftop solar survey");
  await expect(column(page, "Negotiation").getByTestId("column-count")).toHaveText("4");
  const deal = (await apiGet<ApiDeal[]>(page, "/deals")).find((d) => d.name === "Rooftop solar survey")!;
  expect([deal.stage, deal.probability, deal.position]).toEqual(["negotiation", 75, 0]);
});

test("late deals stand out on the board and in the deals table", async ({ page }) => {
  const late = (await apiGet<ApiDeal[]>(page, "/deals")).filter((d) => d.late);
  expect(late.length).toBeGreaterThanOrEqual(3);
  await page.goto("/pipeline");
  await expect(page.getByTestId("board-late")).toHaveText(String(late.length));
  for (const d of late) {
    await expect(page.locator("li", { hasText: d.name })).toContainText("Late · was due");
  }
  await page.getByRole("link", { name: "Deals", exact: true }).click();
  for (const d of late) {
    await expect(page.getByRole("row", { name: new RegExp(d.name) })).toContainText("Late");
  }
});

test("search hides the cards that don't match, and the columns still count every deal", async ({ page }) => {
  await page.goto("/pipeline");
  const [first] = await cardNames(page, "New");
  await page.getByRole("searchbox", { name: "Search the pipeline" }).fill(first);
  await expect(column(page, "New").getByTestId("column-count")).toHaveText("1 of 3 shown");
  await expect(column(page, "New").locator("li")).toHaveCount(1);
});
