import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { renderApp } from "../test/app";
import { fakeApi } from "../test/fakeApi";

afterEach(() => vi.unstubAllGlobals());

test("lists organizations with their figures, and a dash of muted text where details are missing", async () => {
  fakeApi();
  renderApp("/organizations");
  const acme = await screen.findByRole("row", { name: /Acme Corp/ });
  expect(within(acme).getByRole("link", { name: "acme.example" })).toHaveAttribute("href", "https://www.acme.example");
  expect(acme).toHaveTextContent("US$45,000");
  const globex = screen.getByRole("row", { name: /Globex/ });
  expect(within(globex).getAllByText("None")).toHaveLength(2);
});

test("adds an organization, adding https:// to its website", async () => {
  const api = fakeApi();
  renderApp("/organizations");
  await userEvent.click(await screen.findByRole("button", { name: "Add organization" }));
  const dialog = screen.getByRole("dialog", { name: "Add organization" });
  await userEvent.type(within(dialog).getByLabelText("Name"), "Initech");
  await userEvent.type(within(dialog).getByLabelText("Website"), "initech.example");
  await userEvent.type(within(dialog).getByLabelText("Industry"), "Consulting");
  await userEvent.click(within(dialog).getByRole("button", { name: "Add organization" }));

  expect(await screen.findByRole("row", { name: /Initech/ })).toBeInTheDocument();
  expect(api.sent("POST", "/api/organizations")[0].body).toEqual({
    name: "Initech",
    website: "https://initech.example",
    industry: "Consulting",
    notes: null,
  });
});

test("a form shows the server's field errors under the field", async () => {
  const api = fakeApi();
  api.respond("POST /api/organizations", 422, { detail: [{ field: "name", msg: "That name is taken" }] });
  renderApp("/organizations");
  await userEvent.click(await screen.findByRole("button", { name: "Add organization" }));
  const dialog = screen.getByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Name"), "Acme Corp");
  await userEvent.click(within(dialog).getByRole("button", { name: "Add organization" }));
  expect(await within(dialog).findByText("That name is taken")).toBeInTheDocument();
});

test("edits an organization from its row", async () => {
  const api = fakeApi();
  renderApp("/organizations");
  await userEvent.click(await screen.findByRole("button", { name: "Edit Globex" }));
  const dialog = screen.getByRole("dialog", { name: "Edit organization" });
  await userEvent.type(within(dialog).getByLabelText("Industry"), "Energy");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(api.sent("PATCH", "/api/organizations/2")).toHaveLength(1));
  expect(api.sent("PATCH", "/api/organizations/2")[0].body).toMatchObject({ name: "Globex", industry: "Energy" });
});

test("deletes an organization from its row, after saying what happens to what's linked", async () => {
  const api = fakeApi();
  renderApp("/organizations");
  await userEvent.click(await screen.findByRole("button", { name: "Delete Acme Corp" }));
  const dialog = screen.getByRole("dialog", { name: "Delete Acme Corp?" });
  expect(
    await within(dialog).findByText("Its 1 contact and 2 deals will be kept but no longer linked to an organization."),
  ).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(screen.queryByRole("row", { name: /Acme Corp/ })).not.toBeInTheDocument());
  expect(api.sent("DELETE", "/api/organizations/1")).toHaveLength(1);
});

test("clicking a row opens the organization's page, with its contacts, deals and notes", async () => {
  fakeApi();
  const { router } = renderApp("/organizations");
  await userEvent.click(await screen.findByRole("cell", { name: "Acme Corp" }));
  expect(router.state.location.pathname).toBe("/organizations/1");

  expect(await screen.findByRole("heading", { level: 1, name: "Acme Corp" })).toBeInTheDocument();
  expect(screen.getByText("Key account")).toBeInTheDocument();
  expect(screen.getByText("1 person")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /^Jo Park/ })).toHaveTextContent("CFO · jo@acme.example");
  // Deals in stage order: Proposal before Negotiation.
  const deals = screen.getAllByRole("link", { name: /Annual contract|Renewal/ }).map((l) => l.textContent);
  expect(deals[0]).toContain("Annual contract");
  expect(deals[1]).toContain("Renewal");
  expect(deals[1]).toContain("Late");
});

test("an organization with no details or links says so", async () => {
  const api = fakeApi();
  api.data.contacts = api.data.contacts.filter((c) => c.organization_id !== 2);
  api.data.deals = api.data.deals.filter((d) => d.organization_id !== 2);
  renderApp("/organizations/2");
  expect(await screen.findByText("No contacts yet.")).toBeInTheDocument();
  expect(screen.getByText("No deals yet.")).toBeInTheDocument();
  expect(screen.getByText("0 people")).toBeInTheDocument();
});

test("from an organization's page, adds a contact and a deal already linked to it", async () => {
  const api = fakeApi();
  renderApp("/organizations/1");
  await userEvent.click(await screen.findByRole("button", { name: "Add contact" }));
  let dialog = screen.getByRole("dialog", { name: "Add contact" });
  await waitFor(() => expect(within(dialog).getByLabelText("Organization")).toHaveValue("1"));
  await userEvent.type(within(dialog).getByLabelText("Name"), "Lee Chan");
  await userEvent.click(within(dialog).getByRole("button", { name: "Add contact" }));
  await waitFor(() => expect(api.sent("POST", "/api/contacts")).toHaveLength(1));
  expect(api.sent("POST", "/api/contacts")[0].body).toMatchObject({ name: "Lee Chan", organization_id: 1 });

  await userEvent.click(screen.getByRole("button", { name: "Add deal" }));
  dialog = screen.getByRole("dialog", { name: "Add deal" });
  await waitFor(() => expect(within(dialog).getByLabelText("Organization")).toHaveValue("1"));
  await userEvent.type(within(dialog).getByLabelText("Name"), "Expansion");
  await userEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
  await waitFor(() => expect(api.sent("POST", "/api/deals")).toHaveLength(1));
  expect(api.sent("POST", "/api/deals")[0].body).toMatchObject({ name: "Expansion", organization_id: 1 });
});

test("edits an organization from its page, and deleting it goes back to the list", async () => {
  const api = fakeApi();
  const { router } = renderApp("/organizations/1");
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const dialog = screen.getByRole("dialog", { name: "Edit organization" });
  expect(within(dialog).getByLabelText("Notes")).toHaveValue("Key account");
  await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));

  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/organizations"));
  expect(api.sent("DELETE", "/api/organizations/1")).toHaveLength(1);
});

test("an unknown organization shows a not-found page", async () => {
  fakeApi();
  renderApp("/organizations/999");
  expect(await screen.findByRole("heading", { name: "Organization not found" })).toBeInTheDocument();
});

test("the list says so when the server can't be reached", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    }),
  );
  renderApp("/organizations");
  expect(await screen.findByText("Can't reach Accountable's server. Check that it's running.")).toBeInTheDocument();
});
