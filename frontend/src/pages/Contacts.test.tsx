import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, test, vi } from "vitest";
import { renderApp } from "../test/app";
import { fakeApi } from "../test/fakeApi";

afterEach(() => vi.unstubAllGlobals());

test("filters contacts by status, with a count on each option", async () => {
  fakeApi();
  const { router } = renderApp("/contacts");
  const filter = await screen.findByRole("radiogroup", { name: "Filter by status" });
  expect(within(filter).getByRole("radio", { name: /All/ })).toHaveTextContent("3");
  expect(within(filter).getByRole("radio", { name: /Customers/ })).toHaveTextContent("1");

  await userEvent.click(within(filter).getByRole("radio", { name: /Customers/ }));
  expect(router.state.location.search).toBe("?status=customer");
  expect(screen.getByRole("row", { name: /Sam Lee/ })).toBeInTheDocument();
  expect(screen.queryByRole("row", { name: /Jo Park/ })).not.toBeInTheDocument();

  await userEvent.click(within(filter).getByRole("radio", { name: /All/ }));
  expect(screen.getByRole("row", { name: /Jo Park/ })).toBeInTheDocument();
});

test("a status with no contacts names it in the empty state", async () => {
  const api = fakeApi();
  api.data.contacts = api.data.contacts.filter((c) => c.status !== "qualified");
  renderApp("/contacts?status=qualified");
  expect(await screen.findByText("No qualified yet.")).toBeInTheDocument();
});

test("the top-bar search filters the table, and offers to clear when nothing matches", async () => {
  fakeApi();
  renderApp("/contacts");
  const search = await screen.findByRole("searchbox", { name: "Search contacts" });
  await userEvent.type(search, "cfo");
  expect(screen.getByRole("row", { name: /Jo Park/ })).toBeInTheDocument();
  expect(screen.queryByRole("row", { name: /Sam Lee/ })).not.toBeInTheDocument();

  await userEvent.clear(search);
  await userEvent.type(search, "nobody");
  expect(screen.getByText("Nothing matches “nobody”.")).toBeInTheDocument();
  await userEvent.click(screen.getByText("Clear search", { selector: "button" }));
  expect(search).toHaveValue("");
});

test("a new contact's email is checked before it's sent", async () => {
  const api = fakeApi();
  renderApp("/contacts");
  await userEvent.click(await screen.findByRole("button", { name: "Add contact" }));
  const dialog = screen.getByRole("dialog", { name: "Add contact" });
  await userEvent.type(within(dialog).getByLabelText("Name"), "Lee Chan");
  await userEvent.type(within(dialog).getByLabelText("Email"), "not-an-email");
  await userEvent.click(within(dialog).getByRole("button", { name: "Add contact" }));
  expect(await within(dialog).findByText("Enter an email like name@company.com")).toBeInTheDocument();
  expect(api.sent("POST", "/api/contacts")).toHaveLength(0);

  await userEvent.clear(within(dialog).getByLabelText("Email"));
  await userEvent.type(within(dialog).getByLabelText("Email"), "lee@initech.example");
  await userEvent.selectOptions(within(dialog).getByLabelText("Status"), "qualified");
  await userEvent.click(within(dialog).getByRole("button", { name: "Add contact" }));
  await waitFor(() => expect(api.sent("POST", "/api/contacts")).toHaveLength(1));
  expect(api.sent("POST", "/api/contacts")[0].body).toEqual({
    name: "Lee Chan",
    email: "lee@initech.example",
    phone: null,
    job_title: null,
    organization_id: null,
    status: "qualified",
  });
});

test("edits and deletes a contact from the table", async () => {
  const api = fakeApi();
  renderApp("/contacts");
  await userEvent.click(await screen.findByRole("button", { name: "Edit Sam Lee" }));
  const dialog = screen.getByRole("dialog", { name: "Edit contact" });
  await userEvent.type(within(dialog).getByLabelText("Phone"), "+1 555-0199");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(api.sent("PATCH", "/api/contacts/2")).toHaveLength(1));

  await userEvent.click(screen.getByRole("button", { name: "Delete Jo Park" }));
  const confirm = screen.getByRole("dialog", { name: "Delete Jo Park?" });
  expect(
    await within(confirm).findByText("Their 1 activity will be kept, unlinked and 1 deal will lose its main contact."),
  ).toBeInTheDocument();
  await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(api.sent("DELETE", "/api/contacts/1")).toHaveLength(1));
});

test("a contact's page shows their details, deals and timeline", async () => {
  fakeApi();
  renderApp("/contacts/1");
  expect(await screen.findByRole("heading", { level: 1, name: "Jo Park" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Acme Corp" })).toHaveAttribute("href", "/organizations/1");
  expect(screen.getByRole("link", { name: "jo@acme.example" })).toHaveAttribute("href", "mailto:jo@acme.example");
  expect(screen.getByText("+1 555-0100")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /^Annual contract Acme Corp/ })).toHaveAttribute("href", "/deals/1");

  const timeline = screen.getByRole("list", { name: "Timeline" });
  const entry = within(timeline).getByRole("listitem");
  expect(entry).toHaveTextContent("Call about the revised quote");
  expect(entry).toHaveTextContent("Overdue");
  expect(within(entry).getByRole("link", { name: "Annual contract" })).toBeInTheDocument();
});

test("a contact with nothing linked says so", async () => {
  fakeApi();
  renderApp("/contacts/2");
  expect(await screen.findByText("Nothing logged yet. Log a note, call or email to start the timeline.")).toBeVisible();
  renderApp("/contacts/3");
  expect(await screen.findByText("No organization")).toBeInTheDocument();
  expect(screen.getAllByText("None").length).toBeGreaterThanOrEqual(3);
  expect(screen.getByText("Not the main contact on any deal.")).toBeInTheDocument();
});

test("logs an activity with a follow-up from a contact's page", async () => {
  const api = fakeApi();
  renderApp("/contacts/2");
  await userEvent.click(await screen.findByRole("button", { name: "Log activity" }));
  const dialog = screen.getByRole("dialog", { name: "Log activity" });
  await waitFor(() => expect(within(dialog).getByLabelText("Contact")).toHaveValue("2"));
  await userEvent.click(within(dialog).getByRole("radio", { name: "Call" }));
  await userEvent.type(within(dialog).getByLabelText("What happened"), "Intro call");
  await userEvent.type(within(dialog).getByLabelText("Follow up on"), "2026-12-15");
  await userEvent.click(within(dialog).getByRole("checkbox", { name: "Follow-up done" }));
  await userEvent.click(within(dialog).getByRole("button", { name: "Log activity" }));

  await waitFor(() => expect(api.sent("POST", "/api/activities")).toHaveLength(1));
  expect(api.sent("POST", "/api/activities")[0].body).toMatchObject({
    type: "call",
    contact_id: 2,
    deal_id: null,
    description: "Intro call",
    follow_up_date: "2026-12-15",
    done: true,
  });
});

test("from a timeline, edits an activity, marks a follow-up done and deletes an activity", async () => {
  const api = fakeApi();
  renderApp("/contacts/1");
  const timeline = await screen.findByRole("list", { name: "Timeline" });

  await userEvent.click(within(timeline).getByRole("button", { name: "Edit activity" }));
  const dialog = screen.getByRole("dialog", { name: "Edit activity" });
  expect(within(dialog).getByLabelText("What happened")).toHaveValue("Call about the revised quote");
  await userEvent.type(within(dialog).getByLabelText("What happened"), " again");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(api.sent("PATCH", "/api/activities/1")).toHaveLength(1));
  expect(api.sent("PATCH", "/api/activities/1")[0].body).toMatchObject({
    description: "Call about the revised quote again",
  });

  await userEvent.click(
    await within(timeline).findByRole("checkbox", { name: "Mark done: Call about the revised quote again" }),
  );
  await waitFor(() => expect(api.sent("PATCH", "/api/activities/1")).toHaveLength(2));
  expect(api.sent("PATCH", "/api/activities/1")[1].body).toEqual({ done: true });

  await userEvent.click(within(timeline).getByRole("button", { name: "Delete activity" }));
  const confirm = screen.getByRole("dialog", { name: "Delete this call?" });
  expect(within(confirm).getByText("It will be removed from every timeline and from recent activity.")).toBeVisible();
  await userEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
  await waitFor(() => expect(api.sent("DELETE", "/api/activities/1")).toHaveLength(1));
});

test("marking a follow-up done says so when it fails", async () => {
  const api = fakeApi();
  api.respond("PATCH /api/activities/1", 500, { detail: "Database is locked" });
  renderApp("/contacts/1");
  await userEvent.click(await screen.findByRole("checkbox", { name: /Mark done/ }));
  expect(await screen.findByText("Couldn't mark it done. Try again.")).toBeInTheDocument();
});

test("edits a contact from their page, and deleting them goes back to the list", async () => {
  const api = fakeApi();
  const { router } = renderApp("/contacts/1");
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  const dialog = screen.getByRole("dialog", { name: "Edit contact" });
  await userEvent.clear(within(dialog).getByLabelText("Job title"));
  await userEvent.type(within(dialog).getByLabelText("Job title"), "CEO");
  await userEvent.click(within(dialog).getByRole("button", { name: "Save" }));
  await waitFor(() => expect(api.sent("PATCH", "/api/contacts/1")).toHaveLength(1));
  expect(api.sent("PATCH", "/api/contacts/1")[0].body).toMatchObject({ job_title: "CEO", organization_id: 1 });

  await userEvent.click(screen.getByRole("button", { name: "Delete" }));
  await userEvent.click(await screen.findByRole("button", { name: "Delete" }));
  await waitFor(() => expect(router.state.location.pathname).toBe("/contacts"));
});

test("a failed save that isn't about a field shows a message", async () => {
  const api = fakeApi();
  api.respond("PATCH /api/contacts/1", 500, { detail: "Database is locked" });
  renderApp("/contacts/1");
  await userEvent.click(await screen.findByRole("button", { name: "Edit" }));
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Save" }));
  expect(await screen.findByText("Database is locked")).toBeInTheDocument();
});
