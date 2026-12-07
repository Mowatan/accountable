import { apiGet, expect, reseed, test } from "./fixtures";

// SC3: contacts can be filtered by status, and each record's page shows the records it's linked to.

test.beforeAll(() => reseed());

interface ApiContact {
  id: number;
  name: string;
  status: string;
  organization_id: number | null;
  organization_name: string | null;
}

test("contacts filter by status, with a count on each option", async ({ page }) => {
  const contacts = await apiGet<ApiContact[]>(page, "/contacts");
  const count = (status: string) => contacts.filter((c) => c.status === status).length;
  await page.goto("/contacts");

  const filters = page.getByRole("radiogroup", { name: "Filter by status" });
  await expect(filters.getByRole("radio", { name: `All ${contacts.length}` })).toBeChecked();
  for (const [label, status, badge] of [
    ["Leads", "lead", "Lead"],
    ["Qualified", "qualified", "Qualified"],
    ["Customers", "customer", "Customer"],
  ]) {
    await filters.getByRole("radio", { name: `${label} ${count(status)}` }).click();
    const rows = page.locator("tbody tr");
    await expect(rows).toHaveCount(count(status));
    for (const text of await rows.locator("td:nth-child(2)").allTextContents()) expect(text).toBe(badge);
  }
  // The filter is in the address, so refresh keeps it.
  await page.reload();
  await expect(filters.getByRole("radio", { name: /Customers/ })).toBeChecked();
  await filters.getByRole("radio", { name: /All/ }).click();
  await expect(page.locator("tbody tr")).toHaveCount(contacts.length);
});

test("an organization's page shows its contacts and deals, each one a link", async ({ page }) => {
  const orgs = await apiGet<{ id: number; name: string }[]>(page, "/organizations");
  const org = orgs.find((o) => o.name === "Brightpath Health")!;
  const detail = await apiGet<{ contacts: { id: number; name: string }[]; deals: { id: number; name: string }[] }>(page, `/organizations/${org.id}`);

  await page.goto("/organizations");
  await page.getByRole("row", { name: /Brightpath Health/ }).getByRole("cell").first().click();
  await expect(page.getByRole("heading", { name: "Brightpath Health", level: 1 })).toBeVisible();
  for (const c of detail.contacts) await expect(page.getByRole("link", { name: new RegExp(c.name) }).first()).toBeVisible();
  for (const d of detail.deals) await expect(page.getByRole("link", { name: new RegExp(d.name) }).first()).toBeVisible();

  // Follow a contact, then its organization link back.
  await page.getByRole("link", { name: new RegExp(detail.contacts[0].name) }).first().click();
  await expect(page.getByRole("heading", { name: detail.contacts[0].name, level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Brightpath Health" }).first().click();
  await expect(page).toHaveURL(new RegExp(`/organizations/${org.id}$`));

  // Follow a deal, and its organization and main contact are links.
  await page.getByRole("link", { name: new RegExp(detail.deals[0].name) }).first().click();
  await expect(page.getByRole("heading", { name: detail.deals[0].name, level: 1 })).toBeVisible();
  await expect(page.getByRole("link", { name: "Brightpath Health" }).first()).toBeVisible();
  await page.getByRole("link", { name: "← Deals" }).click();
  await expect(page).toHaveURL(/\/deals$/);
});

test("adding a contact or deal from an organization's page links it to that organization", async ({ page }) => {
  const orgs = await apiGet<{ id: number; name: string }[]>(page, "/organizations");
  const org = orgs.find((o) => o.name === "Sablewood Hotels")!;
  await page.goto(`/organizations/${org.id}`);
  await page.getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByRole("dialog").getByLabel("Organization")).toHaveValue(String(org.id));
  await page.getByRole("dialog").getByLabel("Name").fill("Rhea Castell");
  await page.getByRole("dialog").getByRole("button", { name: "Add contact" }).click();
  await expect(page.getByRole("link", { name: /Rhea Castell/ })).toBeVisible();

  await page.getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("dialog").getByLabel("Organization")).toHaveValue(String(org.id));
  // The organization's own contacts are listed first in the contact picker.
  await expect(page.getByRole("dialog").locator("optgroup").first()).toHaveAttribute("label", "At Sablewood Hotels");
  await page.getByRole("dialog").getByLabel("Name").fill("Spa booking system");
  await page.getByRole("dialog").getByLabel("Main contact").selectOption({ label: "Rhea Castell" });
  await page.getByRole("dialog").getByRole("button", { name: "Add deal" }).click();
  await expect(page.getByRole("link", { name: /Spa booking system/ })).toBeVisible();
});
