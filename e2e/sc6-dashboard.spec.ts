import { apiGet, expect, money, reseed, test, todayIso, type ApiDeal } from "./fixtures";

// SC6: the dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.

test.beforeEach(() => reseed());

const OPEN = ["new", "qualified", "proposal", "negotiation"];

test("the headline figures match the deals", async ({ page }) => {
  const deals = await apiGet<ApiDeal[]>(page, "/deals");
  const open = deals.filter((d) => OPEN.includes(d.stage));
  const thisMonth = todayIso().slice(0, 7);
  const wonThisMonth = deals.filter((d) => d.stage === "won" && d.close_date?.startsWith(thisMonth));

  await page.goto("/");
  await expect(page.getByTestId("open-pipeline")).toHaveText(money(open.reduce((s, d) => s + d.value_cents, 0)));
  await expect(page.getByTestId("expected-revenue")).toHaveText(money(open.reduce((s, d) => s + d.expected_cents, 0)));
  await expect(page.getByTestId("won-this-month")).toHaveText(money(wonThisMonth.reduce((s, d) => s + d.value_cents, 0)));
  await expect(page.getByText(`${open.length} open deals`).first()).toBeVisible();

  // The donut's legend matches each stage.
  const donut = page.getByTestId("pipeline-donut");
  for (const stage of OPEN) {
    const inStage = open.filter((d) => d.stage === stage);
    const label = stage[0].toUpperCase() + stage.slice(1);
    await expect(donut.getByRole("button", { name: new RegExp(`^${label}`) })).toContainText(money(inStage.reduce((s, d) => s + d.value_cents, 0)));
  }

  // Follow-ups: overdue first, then upcoming.
  const states = await page.getByTestId("follow-ups").getByRole("listitem").evaluateAll((items) => items.map((i) => i.getAttribute("data-state")));
  expect(states.length).toBeGreaterThanOrEqual(6);
  expect(states).toEqual([...states].sort((a, b) => (a === b ? 0 : a === "overdue" ? -1 : 1)));
  const overdue = states.filter((s) => s === "overdue").length;
  await expect(page.getByTestId("greeting")).toContainText(overdue === 1 ? "is overdue." : "are overdue.");
});

test("marking a deal won shows straight away", async ({ page }) => {
  const deals = await apiGet<ApiDeal[]>(page, "/deals");
  const deal = deals.find((d) => d.stage === "negotiation")!;
  const thisMonth = todayIso().slice(0, 7);
  const wonBefore = deals.filter((d) => d.stage === "won" && d.close_date?.startsWith(thisMonth)).reduce((s, d) => s + d.value_cents, 0);
  const openBefore = deals.filter((d) => OPEN.includes(d.stage)).reduce((s, d) => s + d.value_cents, 0);

  await page.goto("/");
  await expect(page.getByTestId("won-this-month")).toHaveText(money(wonBefore));
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Mark won" }).click();
  await expect(page.getByText(`Moved ${deal.name} to Won`)).toBeVisible();

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("won-this-month")).toHaveText(money(wonBefore + deal.value_cents));
  await expect(page.getByTestId("open-pipeline")).toHaveText(money(openBefore - deal.value_cents));
});

test("a new overdue follow-up changes the greeting and the list", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("follow-ups").getByRole("listitem").first().waitFor();
  const before = await page.getByTestId("follow-ups").locator("[data-state=overdue]").count();

  const contacts = await apiGet<{ id: number }[]>(page, "/contacts");
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const iso = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Contact").selectOption(String(contacts[0].id));
  await dialog.getByLabel("What happened").fill("Promised a call back");
  await dialog.getByLabel("Follow up on").fill(iso);
  await dialog.getByRole("button", { name: "Log activity" }).click();

  await expect(page.getByTestId("follow-ups").locator("[data-state=overdue]")).toHaveCount(before + 1);
  const words = ["Nothing", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];
  const expected = before + 1 < words.length ? words[before + 1] : String(before + 1);
  await expect(page.getByTestId("greeting")).toContainText(`${expected} follow-up`);
});

test("clicking a stage in the donut opens the pipeline", async ({ page }) => {
  await page.goto("/");
  await page.getByTestId("pipeline-donut").getByRole("button", { name: /^Proposal/ }).click();
  await expect(page).toHaveURL(/\/pipeline$/);
});
