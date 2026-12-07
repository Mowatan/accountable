import { apiGet, expect, reseed, test, type ApiDeal } from "./fixtures";

// SC5: an activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so
// does an entry for each change of stage. Follow-ups show on the dashboard as upcoming or overdue until
// they're marked done.

test.beforeEach(() => reseed());

function isoDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

test("log a call with a follow-up on a contact: it tops the timeline and shows on the dashboard until done", async ({ page }) => {
  const contacts = await apiGet<{ id: number; name: string; organization_name: string | null }[]>(page, "/contacts");
  const contact = contacts.find((c) => c.organization_name)!;
  await page.goto(`/contacts/${contact.id}`);

  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await expect(dialog.getByLabel("Contact")).toHaveValue(String(contact.id));
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog.getByText("Enter a description")).toBeVisible();
  await dialog.getByText("Call", { exact: true }).click();
  await dialog.getByLabel("What happened").fill("Walked through the renewal terms");
  await dialog.getByLabel("Follow up on").fill(isoDaysFromToday(2));
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByText("Activity logged")).toBeVisible();

  const first = page.getByRole("list", { name: "Timeline" }).getByRole("listitem").first();
  await expect(first).toContainText("Call");
  await expect(first).toContainText("Walked through the renewal terms");
  await expect(first).toContainText("Just now");
  await expect(first).toContainText(/Follow up \d+ \w+/);

  await page.getByRole("link", { name: "Dashboard" }).click();
  const item = page.getByTestId("follow-ups").getByRole("listitem").filter({ hasText: "Walked through the renewal terms" });
  await expect(item).toHaveAttribute("data-state", "upcoming");
  await expect(item).toContainText(contact.name);
  await item.getByRole("checkbox").click();
  await expect(page.getByText("Follow-up marked done")).toBeVisible();
  await expect(page.getByTestId("follow-ups").getByText("Walked through the renewal terms")).toHaveCount(0);

  await page.goto(`/contacts/${contact.id}`);
  await expect(page.getByRole("list", { name: "Timeline" }).getByRole("listitem").first()).toContainText("Done");
});

test("an overdue follow-up shows as overdue, and the timeline can edit and delete it", async ({ page }) => {
  const deals = await apiGet<ApiDeal[]>(page, "/deals");
  const deal = deals.find((d) => d.stage === "qualified")!;
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByText("Email", { exact: true }).click();
  await dialog.getByLabel("What happened").fill("Sent the revised pricing");
  await dialog.getByLabel("Follow up on").fill(isoDaysFromToday(-2));
  await dialog.getByRole("button", { name: "Log activity" }).click();

  const entry = page.getByRole("list", { name: "Timeline" }).getByRole("listitem").first();
  await expect(entry).toContainText("Sent the revised pricing");
  await expect(entry).toContainText("Overdue");

  await page.getByRole("link", { name: "Dashboard" }).click();
  const item = page.getByTestId("follow-ups").getByRole("listitem").filter({ hasText: "Sent the revised pricing" });
  await expect(item).toHaveAttribute("data-state", "overdue");
  await expect(item).toContainText("Overdue");
  await expect(item).toContainText(deal.name);

  await page.goto(`/deals/${deal.id}`);
  await entry.getByRole("button", { name: "Edit activity" }).click();
  await page.getByRole("dialog").getByLabel("What happened").fill("Sent the revised pricing and terms");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(entry).toContainText("Sent the revised pricing and terms");

  await entry.getByRole("button", { name: "Delete activity" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("list", { name: "Timeline" })).not.toContainText("Sent the revised pricing and terms");
});

test("each change of stage writes a timeline entry, newest first, that can't be edited", async ({ page }) => {
  const deals = await apiGet<ApiDeal[]>(page, "/deals");
  const deal = deals.find((d) => d.stage === "proposal")!;
  await page.goto(`/deals/${deal.id}`);

  await page.getByRole("list", { name: "Stage" }).getByRole("button", { name: /Negotiation/ }).click();
  await expect(page.getByText(`Moved ${deal.name} to Negotiation`)).toBeVisible();
  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline.getByRole("listitem").first()).toContainText("Moved from Proposal to Negotiation");
  await expect(page.getByText("75%").first()).toBeVisible();

  await page.getByRole("button", { name: "Mark won" }).click();
  await expect(timeline.getByRole("listitem").first()).toContainText("Moved from Negotiation to Won");
  await expect(timeline.getByRole("listitem").nth(1)).toContainText("Moved from Proposal to Negotiation");
  await expect(timeline.getByRole("listitem").first().getByRole("button", { name: "Edit activity" })).toHaveCount(0);

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByTestId("recent-activity").getByRole("listitem").first()).toContainText("Moved from Negotiation to Won");
});

test("logging from the dashboard needs a contact or a deal", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Log activity" }).click();
  const dialog = page.getByRole("dialog", { name: "Log activity" });
  await dialog.getByLabel("What happened").fill("Met at the trade show");
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(dialog.getByLabel("Contact")).toHaveAccessibleDescription("Choose a contact or a deal");
  await dialog.getByLabel("Deal").selectOption({ index: 1 });
  await dialog.getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByTestId("recent-activity").getByRole("listitem").first()).toContainText("Met at the trade show");
});
