import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { renderApp } from "../test/app";
import { fakeApi } from "../test/fakeApi";

function fixedAncestor(el: HTMLElement | null): HTMLElement | null {
  while (el && el.style.position !== "fixed") el = el.parentElement;
  return el;
}

/**
 * jsdom has no layout, and drag and drop needs to know where things are. This lays the board out simply:
 * columns 200px apart, cards 80px apart down each column. The card being dragged is drawn in a fixed
 * overlay, placed by its style.
 */
function layOutBoard() {
  const rect = (x: number, y: number, width: number, height: number) =>
    ({ x, y, left: x, top: y, width, height, right: x + width, bottom: y + height, toJSON: () => ({}) }) as DOMRect;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    const section = this.closest("section[aria-label$=' column']");
    if (!section) {
      const overlay = fixedAncestor(this);
      if (!overlay) return rect(0, 0, 0, 0);
      const { left, top, width, height } = overlay.style;
      return rect(parseFloat(left), parseFloat(top), parseFloat(width), parseFloat(height));
    }
    const x = [...document.querySelectorAll("section[aria-label$=' column']")].indexOf(section) * 200;
    const card = this.closest("li");
    if (!card) return rect(x, 100, 190, 600);
    return rect(x + 5, 100 + [...card.parentElement!.children].indexOf(card) * 80, 180, 70);
  });
}

beforeEach(() => layOutBoard());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const card = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name},`) });

test("shows a column per stage, with the board's and each column's figures", async () => {
  fakeApi();
  renderApp("/pipeline");
  expect(await screen.findByRole("region", { name: "Proposal column" })).toBeInTheDocument();
  expect(screen.getAllByRole("region", { name: / column$/ })).toHaveLength(6);
  await waitFor(() => expect(screen.getByTestId("board-open")).toHaveTextContent("US$50,000"));
  await waitFor(() => expect(screen.getByTestId("board-expected")).toHaveTextContent("US$28,000"));
  expect(screen.getByTestId("board-late")).toHaveTextContent("1");
  const negotiation = screen.getByRole("region", { name: "Negotiation column" });
  expect(within(negotiation).getByText("Late · was due 1 Dec")).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "New column" })).getByText("No organization")).toBeVisible();
});

test("the search hides cards that don't match, and the column says how many it shows", async () => {
  fakeApi();
  renderApp("/pipeline");
  await userEvent.type(await screen.findByRole("searchbox", { name: "Search the pipeline" }), "acme");
  expect(screen.queryByRole("button", { name: /^Pilot,/ })).not.toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Won column" })).getByTestId("column-count")).toHaveTextContent(
    "0 of 1 shown",
  );
});

test("Add deal opens the form at New, and a column's New deal at its stage", async () => {
  fakeApi();
  renderApp("/pipeline");
  await userEvent.click(await screen.findByRole("button", { name: "Add deal" }));
  expect(within(screen.getByRole("dialog")).getByLabelText("Stage")).toHaveValue("new");
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }));

  await userEvent.click(screen.getByRole("button", { name: "New deal in Negotiation" }));
  const dialog = screen.getByRole("dialog");
  expect(within(dialog).getByLabelText("Stage")).toHaveValue("negotiation");
  expect(within(dialog).getByLabelText("Probability (%)")).toHaveValue("75");
});

test("clicking a card, or pressing Enter on it, opens the deal", async () => {
  fakeApi();
  const { router } = renderApp("/pipeline");
  await screen.findByRole("region", { name: "Won column" });
  await userEvent.click(card("Pilot"));
  expect(router.state.location.pathname).toBe("/deals/2");

  await router.navigate("/pipeline");
  (await screen.findByRole("button", { name: /^Renewal,/ })).focus();
  await userEvent.keyboard("{Enter}");
  expect(router.state.location.pathname).toBe("/deals/3");
});

test("dragging a card to the next column with the keyboard moves the deal there", async () => {
  const api = fakeApi();
  renderApp("/pipeline");
  await screen.findByRole("region", { name: "Proposal column" });
  card("Annual contract").focus();
  await userEvent.keyboard(" ");
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard(" ");

  await waitFor(() => expect(api.sent("POST", "/api/deals/1/move")).toHaveLength(1));
  expect(api.sent("POST", "/api/deals/1/move")[0].body).toEqual({ stage: "negotiation", index: 0 });
  expect(await screen.findByText("Moved Annual contract to Negotiation")).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Negotiation column" })).getByText("Annual contract")).toBeVisible();
});

test("a card moves down its own column with the arrow keys", async () => {
  const api = fakeApi();
  api.data.deals.push(
    ...api.data.deals
      .filter((d) => d.id === 3)
      .map((d) => ({ ...d, id: 5, name: "Upsell", position: 1, late: false, close_date: null })),
  );
  renderApp("/pipeline");
  await screen.findByRole("region", { name: "Negotiation column" });
  card("Renewal").focus();
  await userEvent.keyboard(" ");
  await userEvent.keyboard("{ArrowDown}");
  await userEvent.keyboard(" ");
  await waitFor(() => expect(api.sent("POST", "/api/deals/3/move")).toHaveLength(1));
  expect(api.sent("POST", "/api/deals/3/move")[0].body).toEqual({ stage: "negotiation", index: 1 });
});

test("a move the server refuses puts the card back and says so", async () => {
  const api = fakeApi();
  api.respond("POST /api/deals/1/move", 500, { detail: "No" });
  renderApp("/pipeline");
  await screen.findByRole("region", { name: "Proposal column" });
  card("Annual contract").focus();
  await userEvent.keyboard(" ");
  await userEvent.keyboard("{ArrowLeft}");
  await userEvent.keyboard(" ");
  expect(await screen.findByText("Couldn't move Annual contract. It's back where it was.")).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "Proposal column" })).getByText("Annual contract")).toBeVisible();
});

test("Escape cancels a drag, and dropping a card where it was sends nothing", async () => {
  const api = fakeApi();
  renderApp("/pipeline");
  await screen.findByRole("region", { name: "Proposal column" });
  card("Annual contract").focus();
  await userEvent.keyboard(" ");
  await userEvent.keyboard("{ArrowRight}");
  await userEvent.keyboard("{Escape}");
  card("Annual contract").focus();
  await userEvent.keyboard(" ");
  await userEvent.keyboard(" ");
  expect(api.sent("POST", "/api/deals/1/move")).toHaveLength(0);
  expect(within(screen.getByRole("region", { name: "Proposal column" })).getByText("Annual contract")).toBeVisible();
});

test("says so when the deals can't load", async () => {
  const api = fakeApi();
  api.respond("GET /api/deals", 500, { detail: "Database is locked" });
  renderApp("/pipeline");
  expect(await screen.findByText("Database is locked")).toBeInTheDocument();
});
