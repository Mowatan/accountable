import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { cloneElement, type ReactElement } from "react";
import { afterEach, expect, test, vi } from "vitest";
import { renderApp } from "../test/app";
import { fakeApi } from "../test/fakeApi";

// jsdom has no layout, so the charts get a fixed size instead of measuring their panel.
vi.mock("recharts", async (importOriginal) => {
  const recharts = await importOriginal<typeof import("recharts")>();
  return {
    ...recharts,
    ResponsiveContainer: ({ children }: { children: ReactElement<{ width?: number; height?: number }> }) =>
      cloneElement(children, { width: 600, height: 300 }),
  };
});

afterEach(() => vi.unstubAllGlobals());

test("greets with the overdue count and shows the headline figures", async () => {
  fakeApi();
  renderApp("/");
  expect(await screen.findByTestId("greeting")).toHaveTextContent("Good morning. One follow-up is overdue.");
  expect(screen.getByText("Thursday, 10 December 2026")).toBeInTheDocument();
  expect(screen.getByTestId("won-this-month")).toHaveTextContent("US$10,000");
  expect(screen.getByText(/December so far/)).toHaveTextContent("December so far · 1 deal");
  expect(screen.getByTestId("open-pipeline")).toHaveTextContent("US$50,000");
  expect(screen.getByTestId("open-pipeline").nextElementSibling).toHaveTextContent("3 open deals");
  expect(screen.getByTestId("expected-revenue")).toHaveTextContent("US$28,000");
  expect(screen.getByText("12 deals · 67% win rate")).toBeInTheDocument();
});

test("draws the revenue line, the won and lost bars, the pipeline donut and the funnel", async () => {
  fakeApi();
  renderApp("/");
  const revenue = await screen.findByTestId("revenue-chart");
  expect(revenue.querySelector("svg")).not.toBeNull();
  expect(within(revenue).getByText("Dec so far")).toBeInTheDocument();
  expect(screen.getByTestId("won-lost-chart").querySelector("svg")).not.toBeNull();

  const donut = screen.getByTestId("pipeline-donut");
  expect(donut).toHaveTextContent("3 open deals");
  expect(within(donut).getByRole("button", { name: /Proposal/ })).toHaveTextContent("US$25,000");

  const funnel = screen.getByRole("list", { name: "Sales funnel" });
  const stages = within(funnel).getAllByRole("listitem");
  expect(stages).toHaveLength(5);
  expect(stages[0]).toHaveTextContent("Started");
  expect(stages[1]).toHaveTextContent("92% kept");
  expect(stages[4]).toHaveTextContent("None kept");
});

test("a funnel stage shows its exact figures on keyboard focus", async () => {
  fakeApi();
  renderApp("/");
  const funnel = await screen.findByRole("list", { name: "Sales funnel" });
  within(funnel).getAllByRole("button")[1].focus();
  expect(await screen.findAllByText("Reached Qualified")).not.toHaveLength(0);
  expect(screen.getAllByText("3 deals").length).toBeGreaterThan(0);
});

test("clicking a stage in the donut's legend opens the pipeline", async () => {
  fakeApi();
  const { router } = renderApp("/");
  await userEvent.click(within(await screen.findByTestId("pipeline-donut")).getByRole("button", { name: /New/ }));
  expect(router.state.location.pathname).toBe("/pipeline");
});

test("lists follow-ups, overdue ones first, and one click marks one done", async () => {
  const api = fakeApi();
  renderApp("/");
  const followUps = await screen.findByRole("list", { name: "Follow-ups" });
  const items = within(followUps).getAllByRole("listitem");
  expect(items[0]).toHaveAttribute("data-state", "overdue");
  expect(items[0]).toHaveTextContent("Call about the revised quote");
  expect(items[0]).toHaveTextContent("Annual contract · Acme Corp · Overdue");
  expect(within(items[1]).getByRole("link", { name: "Ana Ruiz" })).toHaveAttribute("href", "/contacts/3");

  await userEvent.click(within(items[0]).getByRole("checkbox", { name: /Mark done/ }));
  await waitFor(() => expect(api.sent("PATCH", "/api/activities/1")).toHaveLength(1));
  expect(await screen.findByText("Follow-up marked done")).toBeInTheDocument();
});

test("recent activity links to each record, and names a deleted one", async () => {
  fakeApi();
  renderApp("/");
  const recent = await screen.findByTestId("recent-activity");
  expect(within(recent).getAllByRole("listitem")).toHaveLength(4);
  expect(within(recent).getAllByRole("link", { name: "Annual contract" })[0]).toHaveAttribute("href", "/deals/1");
  expect(within(recent).getByText("Old deal (deleted)")).toBeInTheDocument();
});

test("says so when there are no follow-ups, no activity and no closed deals", async () => {
  const api = fakeApi();
  api.setDashboard((d) => ({
    ...d,
    follow_ups: [],
    recent_activity: [],
    pipeline: d.pipeline.map((p) => ({ ...p, count: 0, value_cents: 0, expected_cents: 0 })),
    headline: { ...d.headline, win_rate: null, open_count: 1 },
  }));
  renderApp("/");
  expect(await screen.findByText("No follow-ups due. Log an activity to add one.")).toBeInTheDocument();
  expect(screen.getByText("Nothing has happened yet. Log a note, call or email to see it here.")).toBeInTheDocument();
  expect(screen.getByText("No closed deals yet")).toBeInTheDocument();
  expect(screen.getByText("1 open deal")).toBeInTheDocument();
  expect(screen.getByTestId("pipeline-donut")).toHaveTextContent("0 open deals");
});

test("Log activity asks for a contact or a deal", async () => {
  const api = fakeApi();
  renderApp("/");
  await userEvent.click(await screen.findByRole("button", { name: "Log activity" }));
  const dialog = screen.getByRole("dialog", { name: "Log activity" });
  await waitFor(() => expect(within(dialog).getByLabelText("What happened")).toHaveFocus());
  await userEvent.type(within(dialog).getByLabelText("What happened"), "Walked through pricing");
  await userEvent.click(within(dialog).getByRole("button", { name: "Log activity" }));
  expect(await within(dialog).findAllByText("Choose a contact or a deal")).not.toHaveLength(0);

  await waitFor(() => expect(within(dialog).getByLabelText("Deal")).toBeEnabled());
  await userEvent.selectOptions(within(dialog).getByLabelText("Deal"), "3");
  await userEvent.click(within(dialog).getByRole("button", { name: "Log activity" }));
  await waitFor(() => expect(api.sent("POST", "/api/activities")).toHaveLength(1));
  expect(api.sent("POST", "/api/activities")[0].body).toMatchObject({ deal_id: 3, contact_id: null });
});

test("says so when the dashboard can't load", async () => {
  const api = fakeApi();
  api.respond("GET /api/dashboard", 500, {});
  renderApp("/");
  expect(await screen.findByText("Something went wrong. Try again.")).toBeInTheDocument();
});
