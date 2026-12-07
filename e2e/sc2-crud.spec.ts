import type { Page } from "@playwright/test";
import { apiGet, askFreshBackend, expect, reseed, test, type ApiDeal } from "./fixtures";

// SC2: organizations, contacts and deals can each be added, found, sorted, edited and deleted. Every
// change survives a refresh and a restart, deleting asks first and unlinks rather than deletes, forms
// reject invalid input with clear messages, and the reset command brings back the sample data.

test.beforeEach(() => reseed());

const rows = (page: Page) => page.getByRole("row").filter({ has: page.getByRole("cell") });
const firstCells = (page: Page) => page.locator("tbody tr td:first-child").allTextContents();

test("organizations: add, search, sort, edit and delete", async ({ page }) => {
  await page.goto("/organizations");

  // Add, with the form checking what's entered.
  await page.getByRole("button", { name: "Add organization" }).click();
  const dialog = page.getByRole("dialog", { name: "Add organization" });
  await dialog.getByLabel("Website").fill("not a site");
  await dialog.getByRole("button", { name: "Add organization" }).click();
  await expect(dialog.getByText("Enter a name")).toBeVisible();
  await expect(dialog.getByText("Enter a web address like www.company.com")).toBeVisible();
  await dialog.getByLabel("Name").fill("Northgate Supplies");
  await dialog.getByLabel("Website").fill("northgate.example");
  await dialog.getByLabel("Industry").fill("Wholesale");
  await dialog.getByRole("button", { name: "Add organization" }).click();
  await expect(page.getByText("Added Northgate Supplies")).toBeVisible();
  await expect(rows(page)).toHaveCount(13);

  // Search from the top bar.
  await page.getByRole("searchbox", { name: "Search organizations" }).fill("NORTHGATE");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("northgate.example");
  await page.getByRole("searchbox", { name: "Search organizations" }).fill("zzz");
  await expect(page.getByText("Nothing matches “zzz”.")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).first().click();
  await expect(rows(page)).toHaveCount(13);

  // Sort by open pipeline: by value, and numbers sort largest first on the first click.
  await page.getByRole("button", { name: "Open pipeline" }).click();
  const orgs = await apiGet<{ name: string; open_pipeline_cents: number }[]>(page, "/organizations");
  const biggest = orgs.sort((a, b) => b.open_pipeline_cents - a.open_pipeline_cents)[0].name;
  expect((await firstCells(page))[0]).toBe(biggest);

  // Edit, and it's still there after a refresh and a restart.
  await page.getByRole("button", { name: "Edit Northgate Supplies" }).click();
  const edit = page.getByRole("dialog", { name: "Edit organization" });
  await expect(edit.getByLabel("Name")).toHaveValue("Northgate Supplies");
  await edit.getByLabel("Industry").fill("Distribution");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Saved Northgate Supplies")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("row", { name: /Northgate Supplies/ })).toContainText("Distribution");
  const fresh = await askFreshBackend<{ name: string; industry: string }[]>("/organizations");
  expect(fresh.find((o) => o.name === "Northgate Supplies")?.industry).toBe("Distribution");

  // Delete asks first.
  await page.getByRole("button", { name: "Delete Northgate Supplies" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete Northgate Supplies?" });
  await expect(confirm).toContainText("Nothing else is linked to it.");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(rows(page)).toHaveCount(13);
  await page.getByRole("button", { name: "Delete Northgate Supplies" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Deleted Northgate Supplies")).toBeVisible();
  await expect(rows(page)).toHaveCount(12);
  await page.reload();
  await expect(rows(page)).toHaveCount(12);
});

test("deleting an organization keeps its contacts and deals, unlinked", async ({ page }) => {
  const orgs = await apiGet<{ id: number; name: string; contact_count: number }[]>(page, "/organizations");
  const org = orgs.find((o) => o.name === "Halden Manufacturing")!;
  const detail = await apiGet<{ deals: ApiDeal[]; contacts: { name: string }[] }>(page, `/organizations/${org.id}`);

  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(
    `Its ${detail.contacts.length} contacts and ${detail.deals.length} deals will be kept but no longer linked to an organization.`,
  );
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/organizations$/);

  await page.getByRole("link", { name: "Deals", exact: true }).click();
  const dealRow = page.getByRole("row", { name: new RegExp(detail.deals[0].name) });
  await expect(dealRow).toContainText("No organization");
  await page.getByRole("link", { name: "Contacts" }).click();
  await expect(page.getByRole("row", { name: new RegExp(detail.contacts[0].name) })).toContainText("No organization");

  // That deal's edit form asks for an organization before it can be saved.
  await page.getByRole("link", { name: "Deals", exact: true }).click();
  await page.getByRole("button", { name: `Edit ${detail.deals[0].name}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog").getByLabel("Organization")).toHaveAccessibleDescription("Choose an organization");
});

test("contacts: add, search, sort, edit and delete", async ({ page }) => {
  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const dialog = page.getByRole("dialog", { name: "Add contact" });
  await dialog.getByLabel("Name").fill("Imogen Vale");
  await dialog.getByLabel("Email").fill("imogen@");
  await dialog.getByRole("button", { name: "Add contact" }).click();
  await expect(dialog.getByText("Enter an email like name@company.com")).toBeVisible();
  await dialog.getByLabel("Email").fill("imogen.vale@kestrelfoods.example");
  await dialog.getByLabel("Organization").selectOption({ label: "Kestrel Foods" });
  await expect(dialog.getByLabel("Status")).toHaveValue("lead");
  await dialog.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByText("Added Imogen Vale")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search contacts" }).fill("imogen");
  await expect(rows(page)).toHaveCount(1);
  await expect(rows(page).first()).toContainText("Lead");
  await expect(rows(page).first()).toContainText("Kestrel Foods");
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("");

  await page.getByRole("button", { name: "Name" }).click();
  const names = await firstCells(page);
  expect(names[0] > names[1]).toBe(true);

  await page.getByRole("button", { name: "Edit Imogen Vale" }).click();
  await page.getByRole("dialog").getByLabel("Status").selectOption("customer");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await page.reload();
  await expect(page.getByRole("row", { name: /Imogen Vale/ })).toContainText("Customer");

  await page.getByRole("button", { name: "Delete Imogen Vale" }).click();
  await expect(page.getByRole("dialog")).toContainText("Nothing else is linked to them.");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("row", { name: /Imogen Vale/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("row", { name: /Imogen Vale/ })).toHaveCount(0);
});

test("deals: add, search, sort, edit and delete, with every form check", async ({ page }) => {
  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const dialog = page.getByRole("dialog", { name: "Add deal" });
  await dialog.getByLabel("Value (US$)").fill("-5");
  await dialog.getByLabel("Probability (%)").fill("150");
  await dialog.getByRole("button", { name: "Add deal" }).click();
  await expect(dialog.getByText("Enter a name")).toBeVisible();
  await expect(dialog.getByLabel("Organization")).toHaveAccessibleDescription("Choose an organization");
  await expect(dialog.getByText("Enter a value of zero or more")).toBeVisible();
  await expect(dialog.getByText("Enter a whole number from 0 to 100")).toBeVisible();

  await dialog.getByLabel("Name").fill("Cold storage upgrade");
  await dialog.getByLabel("Organization").selectOption({ label: "Kestrel Foods" });
  await dialog.getByLabel("Value (US$)").fill("42,000");
  await dialog.getByLabel("Probability (%)").fill("");
  await dialog.getByLabel("Stage").selectOption("proposal");
  await expect(dialog.getByLabel("Probability (%)")).toHaveValue("");
  await dialog.getByLabel("Probability (%)").fill("50");
  await dialog.getByLabel("Expected close date").fill("2030-03-31");
  await dialog.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByText("Added Cold storage upgrade")).toBeVisible();

  await page.getByRole("searchbox", { name: "Search deals" }).fill("cold storage");
  const row = page.getByRole("row", { name: /Cold storage upgrade/ });
  await expect(rows(page)).toHaveCount(1);
  await expect(row).toContainText("Kestrel Foods");
  await expect(row).toContainText("Proposal");
  await expect(row).toContainText("US$42,000");
  await expect(row).toContainText("US$21,000");
  await expect(row).toContainText("31 Mar 2030");
  await page.getByRole("searchbox", { name: "Search deals" }).fill("");

  // Value sorts by amount: largest first, then smallest first.
  await page.getByRole("button", { name: "Value" }).click();
  const deals = (await apiGet<ApiDeal[]>(page, "/deals")).sort((a, b) => a.value_cents - b.value_cents);
  expect((await firstCells(page))[0]).toBe(deals[deals.length - 1].name);
  await page.getByRole("button", { name: "Value" }).click();
  expect((await firstCells(page))[0]).toBe(deals[0].name);

  await page.getByRole("button", { name: "Edit Cold storage upgrade" }).click();
  await page.getByRole("dialog").getByLabel("Value (US$)").fill("50000");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await page.reload();
  await expect(page.getByRole("row", { name: /Cold storage upgrade/ })).toContainText("US$50,000");
  const fresh = await askFreshBackend<ApiDeal[]>("/deals");
  expect(fresh.find((d) => d.name === "Cold storage upgrade")?.value_cents).toBe(5_000_000);

  await page.getByRole("button", { name: "Delete Cold storage upgrade" }).click();
  await expect(page.getByRole("dialog")).toContainText("Nothing else is linked to it.");
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("row", { name: /Cold storage upgrade/ })).toHaveCount(0);
});

test("deleting a deal keeps its activities in recent activity", async ({ page }) => {
  const deals = await apiGet<ApiDeal[]>(page, "/deals");
  const deal = deals.find((d) => d.stage === "negotiation")!;
  await page.goto(`/deals/${deal.id}`);
  await page.getByRole("button", { name: "Log activity" }).click();
  await page.getByRole("dialog").getByLabel("What happened").fill("Final call before signing");
  // The deal's main contact is filled in, and can be cleared so the activity is only about the deal.
  await expect(page.getByRole("dialog").getByLabel("Contact")).not.toHaveValue("");
  await page.getByRole("dialog").getByLabel("Contact").selectOption("");
  await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("list", { name: "Timeline" })).toContainText("Final call before signing");

  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(/Its \d+ activities will be kept, unlinked/);
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page).toHaveURL(/\/deals$/);

  await page.getByRole("link", { name: "Dashboard" }).click();
  const card = page.getByTestId("recent-activity").getByRole("listitem").filter({ hasText: "Final call before signing" });
  await expect(card).toContainText(`${deal.name} (deleted)`);
});

test("the reset command brings back the sample data", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Delete Kestrel Foods" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(rows(page)).toHaveCount(11);

  expect(reseed()).toContain("fresh sample data");
  await page.reload();
  await expect(rows(page)).toHaveCount(12);
  await expect(page.getByRole("row", { name: /Kestrel Foods/ })).toBeVisible();
});
