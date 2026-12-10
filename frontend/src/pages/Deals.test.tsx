import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { renderApp } from "../test/app";
import { fakeApi } from "../test/fakeApi";

afterEach(() => vi.unstubAllGlobals());

test("lists deals, open ones first, with late deals and closed ones marked", async () => {
  fakeApi();
  renderApp("/deals");
  const rows = await screen.findAllByRole("row");
  const names = rows.slice(1).map((r) => within(r).getAllByRole("cell")[0].textContent);
  expect(names).toEqual(["Orphan deal", "Annual contract", "Renewal", "Pilot"]);

  expect(screen.getByRole("row", { name: /Renewal/ })).toHaveTextContent("Late");
  expect(screen.getByRole("row", { name: /Pilot/ })).toHaveTextContent("Closed");
  const orphan = screen.getByRole("row", { name: /Orphan deal/ });
  expect(orphan).toHaveTextContent("No organization");
  expect(orphan).toHaveTextContent("None");
  expect(
    within(screen.getByRole("row", { name: /Annual contract/ })).getByRole("link", { name: "Jo Park" }),
  ).toHaveAttribute("href", "/contacts/1");
});

test("sorts by a column heading, and reverses on a second click", async () => {
  fakeApi();
  renderApp("/deals");
  await screen.findAllByRole("row");
  const firstName = () => within(screen.getAllByRole("row")[1]).getAllByRole("cell")[0].textContent;
  await userEvent.click(screen.getByRole("button", { name: "Value" }));
  expect(firstName()).toBe("Annual contract");
  await userEvent.click(screen.getByRole("button", { name: /Value/ }));
  expect(firstName()).toBe("Orphan deal");
});

test("a new deal takes its stage's probability unless one is typed", async () => {
  const api = fakeApi();
  renderApp("/deals");
  await userEvent.click(await screen.findByRole("button", { name: "Add deal" }));
  const dialog = screen.getByRole("dialog", { name: "Add deal" });
  await userEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
  expect(await within(dialog).findByText("Enter a name")).toBeInTheDocument();
  expect(within(dialog).getByText("Choose an organization", { selector: "p" })).toBeInTheDocument();

  await userEvent.type(within(dialog).getByLabelText("Name"), "Expansion");
  await waitFor(() => expect(within(dialog).getByLabelText("Organization")).toBeEnabled());
  await userEvent.selectOptions(within(dialog).getByLabelText("Organization"), "1");
  // The organization's own contacts come first.
  const contactPicker = within(dialog).getByLabelText("Main contact");
  expect(within(contactPicker).getByRole("group", { name: "At Acme Corp" })).toHaveTextContent("Jo Park");
  expect(within(contactPicker).getByRole("group", { name: "Everyone else" })).toHaveTextContent("Sam Lee (Globex)");

  await userEvent.selectOptions(within(dialog).getByLabelText("Stage"), "negotiation");
  expect(within(dialog).getByLabelText("Probability (%)")).toHaveValue("75");
  await userEvent.selectOptions(within(dialog).getByLabelText("Stage"), "won");
  expect(within(dialog).getByLabelText("Close date")).toBeInTheDocument();
  expect(within(dialog).getByText("Leave empty to use today")).toBeInTheDocument();
  await userEvent.type(within(dialog).getByLabelText("Value (US$)"), "12,500");
  await userEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));

  await waitFor(() => expect(api.sent("POST", "/api/deals")).toHaveLength(1));
  expect(api.sent("POST", "/api/deals")[0].body).toEqual({
    name: "Expansion",
    organization_id: 1,
    contact_id: null,
    stage: "won",
    value_cents: 1_250_000,
    close_date: null,
  });
});

test("a probability typed by hand is sent, and checked first", async () => {
  const api = fakeApi();
  renderApp("/deals");
  await userEvent.click(await screen.findByRole("button", { name: "Add deal" }));
  const dialog = screen.getByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Name"), "Expansion");
  await waitFor(() => expect(within(dialog).getByLabelText("Organization")).toBeEnabled());
  await userEvent.selectOptions(within(dialog).getByLabelText("Organization"), "2");
  const probability = within(dialog).getByLabelText("Probability (%)");
  await userEvent.clear(probability);
  await userEvent.type(probability, "120");
  await userEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
  expect(await within(dialog).findByText("Enter a whole number from 0 to 100")).toBeInTheDocument();

  await userEvent.clear(probability);
  await userEvent.type(probability, "40");
  await userEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
  await waitFor(() => expect(api.sent("POST", "/api/deals")).toHaveLength(1));
  expect(api.sent("POST", "/api/deals")[0].body).toMatchObject({ probability: 40, value_cents: 0 });
});

test("editing a deal sends only what changed, plus its organization", async () => {
  const api = fakeApi();
  renderApp("/deals");
  await userEvent.click(await screen.findByRole("button", { name: "Edit Annual contract" }));
  const dialog = screen.getByRole("dialog", { name: "Edit deal" });
  expect(within(dialog).getByLabelText("Value (US$)")).toHaveValue("25000");
  await userEvent.clear(within(dialog).getByLabelText("Value (US$)"));
  await userEvent.type(within(dialog).getByLabelText("Value (US$)"), "30000");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(api.sent("PATCH", "/api/deals/1")).toHaveLength(1));
  expect(api.sent("PATCH", "/api/deals/1")[0].body).toEqual({ value_cents: 3_000_000, organization_id: 1 });
});

test("a server error on the value shows under the value field", async () => {
  const api = fakeApi();
  api.respond("PATCH /api/deals/1", 422, { detail: [{ field: "value_cents", msg: "Too large" }] });
  renderApp("/deals");
  await userEvent.click(await screen.findByRole("button", { name: "Edit Annual contract" }));
  const dialog = screen.getByRole("dialog");
  await userEvent.type(within(dialog).getByLabelText("Value (US$)"), "0");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  expect(await within(dialog).findByText("Too large")).toBeInTheDocument();
});

test("closing a changed form asks first", async () => {
  fakeApi();
  renderApp("/deals");
  await userEvent.click(await screen.findByRole("button", { name: "Add deal" }));
  const dialog = screen.getByRole("dialog");
  await waitFor(() => expect(within(dialog).getByLabelText("Name")).toHaveFocus());
  await userEvent.type(within(dialog).getByLabelText("Name"), "Draft");
  await userEvent.keyboard("{Escape}");
  expect(within(dialog).getByRole("button", { name: "Keep editing" })).toHaveFocus();
  await userEvent.click(within(dialog).getByRole("button", { name: "Discard" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
});

test("deletes a deal from the table", async () => {
  const api = fakeApi();
  renderApp("/deals");
  await userEvent.click(await screen.findByRole("button", { name: "Delete Annual contract" }));
  const confirm = screen.getByRole("dialog", { name: "Delete Annual contract?" });
  expect(
    await within(confirm).findByText("Its 2 activities will be kept, unlinked, and still show in recent activity."),
  ).toBeInTheDocument();
  await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(api.sent("DELETE", "/api/deals/1")).toHaveLength(1));
});

test("a deal's page shows its details, linked records, stage and timeline", async () => {
  fakeApi();
  renderApp("/deals/1");
  expect(await screen.findByRole("heading", { level: 1, name: "Annual contract" })).toBeInTheDocument();
  expect(screen.getByText("Expected close")).toBeInTheDocument();
  expect(screen.getByText("US$12,500")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /^Acme Corp Organization/ })).toHaveAttribute("href", "/organizations/1");
  expect(screen.getByRole("link", { name: /^Jo Park Main contact/ })).toHaveAttribute("href", "/contacts/1");
  const stepper = screen.getByRole("list", { name: "Stage" });
  expect(within(stepper).getByRole("button", { name: /Proposal/ })).toHaveAttribute("aria-current", "step");

  const timeline = screen.getByRole("list", { name: "Timeline" });
  expect(within(timeline).getAllByRole("listitem")).toHaveLength(2);
  // Stage changes are written by the app, so they can't be edited.
  expect(within(timeline).getAllByRole("button", { name: "Edit activity" })).toHaveLength(1);
});

test("a closed deal with no organization says so, and has no Mark won button", async () => {
  const api = fakeApi();
  Object.assign(api.data.deals[1], { organization_id: null, organization_name: null, contact_id: null });
  renderApp("/deals/2");
  expect(await screen.findByText("This deal's organization was deleted. Edit the deal to give it one.")).toBeVisible();
  expect(screen.getByText("Closed on")).toBeInTheDocument();
  expect(screen.getByText("Closed")).toBeInTheDocument();
  expect(screen.getByText("No organization or main contact. Edit the deal to add them.")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Mark won" })).not.toBeInTheDocument();
});

test("the stage stepper and Mark won and Mark lost move the deal", async () => {
  const api = fakeApi();
  renderApp("/deals/1");
  const stepper = await screen.findByRole("list", { name: "Stage" });
  await userEvent.click(within(stepper).getByRole("button", { name: /Proposal/ }));
  expect(api.sent("POST", "/api/deals/1/move")).toHaveLength(0);

  await userEvent.click(within(stepper).getByRole("button", { name: /Negotiation/ }));
  expect(await screen.findByText("Moved Annual contract to Negotiation")).toBeInTheDocument();
  expect(api.sent("POST", "/api/deals/1/move")[0].body).toEqual({ stage: "negotiation", index: 0 });

  await userEvent.click(screen.getByRole("button", { name: "Mark won" }));
  await waitFor(() => expect(api.sent("POST", "/api/deals/1/move")).toHaveLength(2));
  expect(await screen.findByRole("button", { name: "Mark lost" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Mark lost" }));
  await waitFor(() => expect(api.sent("POST", "/api/deals/1/move")).toHaveLength(3));
  expect(api.sent("POST", "/api/deals/1/move")[2].body).toEqual({ stage: "lost", index: 0 });
});

test("a stage change the server refuses says so", async () => {
  const api = fakeApi();
  api.respond("POST /api/deals/1/move", 500, { detail: "No" });
  renderApp("/deals/1");
  await userEvent.click(await screen.findByRole("button", { name: "Mark won" }));
  expect(await screen.findByText("Couldn't change the stage. Try again.")).toBeInTheDocument();
});

test("logs an activity from a deal's page, with its main contact filled in", async () => {
  const api = fakeApi();
  renderApp("/deals/1");
  await userEvent.click(await screen.findByRole("button", { name: "Log activity" }));
  const dialog = screen.getByRole("dialog", { name: "Log activity" });
  await waitFor(() => expect(within(dialog).getByLabelText("Deal")).toHaveValue("1"));
  expect(within(dialog).getByLabelText("Contact")).toHaveValue("1");
  await userEvent.type(within(dialog).getByLabelText("What happened"), "Sent the revised scope");
  await userEvent.click(within(dialog).getByRole("button", { name: "Log activity" }));
  await waitFor(() => expect(api.sent("POST", "/api/activities")).toHaveLength(1));
  expect(api.sent("POST", "/api/activities")[0].body).toMatchObject({ deal_id: 1, contact_id: 1, type: "note" });
});

test("edits a deal from its page, and deleting it goes back to the list", async () => {
  const api = fakeApi();
  const { router } = renderApp("/deals/1");
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const dialog = screen.getByRole("dialog", { name: "Edit deal" });
  await userEvent.selectOptions(within(dialog).getByLabelText("Stage"), "qualified");
  expect(within(dialog).getByLabelText("Probability (%)")).toHaveValue("25");
  await userEvent.selectOptions(within(dialog).getByLabelText("Stage"), "proposal");
  expect(within(dialog).getByLabelText("Probability (%)")).toHaveValue("50");
  await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await userEvent.click(within(dialog).getByRole("button", { name: "Discard" }));

  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/deals"));
  expect(api.sent("DELETE", "/api/deals/1")).toHaveLength(1);
});

test("an unknown deal shows a not-found page, and other errors show their message", async () => {
  const api = fakeApi();
  renderApp("/deals/999");
  expect(await screen.findByRole("heading", { name: "Deal not found" })).toBeInTheDocument();
  api.respond("GET /api/deals/1", 500, { detail: "Database is locked" });
  renderApp("/deals/1");
  expect(await screen.findByText("Database is locked")).toBeInTheDocument();
});

test("changing the stage away and back keeps the deal's own probability, and doesn't send one", async () => {
  const api = fakeApi();
  renderApp("/deals/1");
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const dialog = screen.getByRole("dialog", { name: "Edit deal" });
  await userEvent.selectOptions(within(dialog).getByLabelText("Stage"), "qualified");
  await userEvent.selectOptions(within(dialog).getByLabelText("Stage"), "proposal");
  expect(within(dialog).getByLabelText("Probability (%)")).toHaveValue("50");
  await userEvent.type(within(dialog).getByLabelText("Name"), " 2027");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(api.sent("PATCH", "/api/deals/1")).toHaveLength(1));
  expect(api.sent("PATCH", "/api/deals/1")[0].body).toEqual({ name: "Annual contract 2027", organization_id: 1 });
});
