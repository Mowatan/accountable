import { describe, expect, test } from "vitest";
import type { Deal, Stage } from "../api/types";
import { boardFigures, column, columnFigures, matchesSearch, moveDeal } from "./board";

const TODAY = "2026-12-07";
let nextId = 1;

function deal(name: string, stage: Stage, position: number, extra: Partial<Deal> = {}): Deal {
  const probability = { new: 10, qualified: 25, proposal: 50, negotiation: 75, won: 100, lost: 0 }[stage];
  const value_cents = extra.value_cents ?? 100_000;
  return {
    id: nextId++,
    name,
    organization_id: 1,
    organization_name: "Acme Corp",
    contact_id: null,
    contact_name: null,
    stage,
    value_cents,
    probability,
    expected_cents: ["won", "lost"].includes(stage) ? 0 : Math.round((value_cents * probability) / 100),
    close_date: "2027-01-31",
    position,
    late: false,
    ...extra,
  };
}

function board() {
  return [deal("A", "new", 0), deal("B", "new", 1), deal("C", "new", 2), deal("D", "new", 3), deal("P", "proposal", 0)];
}

const names = (deals: Deal[], stage: Stage) =>
  column(deals, stage)
    .map((d) => d.name)
    .join("");
const id = (deals: Deal[], name: string) => deals.find((d) => d.name === name)!.id;

// The same cases as backend/tests/test_move.py, so the board agrees with the server.
describe("moving within a column", () => {
  test.each([
    ["C", 0, "CABD"],
    ["A", 3, "BCDA"],
    ["A", 2, "BCAD"],
    ["D", 1, "ADBC"],
    ["B", 1, "ABCD"],
    ["A", 99, "BCDA"],
  ])("%s to %i gives %s", (name, index, expected) => {
    const deals = board();
    const after = moveDeal(deals, id(deals, name as string), "new", index as number, TODAY);
    expect(names(after, "new")).toBe(expected);
    expect(column(after, "new").map((d) => d.position)).toEqual([0, 1, 2, 3]);
  });
});

describe("moving across columns", () => {
  test.each([
    [0, "BP"],
    [1, "PB"],
    [5, "PB"],
  ])("B to Proposal at %i", (index, expected) => {
    const deals = board();
    const after = moveDeal(deals, id(deals, "B"), "proposal", index, TODAY);
    expect(names(after, "proposal")).toBe(expected);
    expect(names(after, "new")).toBe("ACD");
    expect(column(after, "new").map((d) => d.position)).toEqual([0, 1, 2]);
    const b = after.find((d) => d.name === "B")!;
    expect([b.probability, b.expected_cents]).toEqual([50, 50_000]);
  });

  test("to Won sets close date and probability, and it stops counting as expected revenue", () => {
    const deals = board();
    const won = moveDeal(deals, id(deals, "A"), "won", 0, TODAY).find((d) => d.name === "A")!;
    expect([won.stage, won.probability, won.close_date, won.expected_cents]).toEqual(["won", 100, TODAY, 0]);
  });

  test("a hand-set probability is kept when the card only changes place", () => {
    const deals = [deal("A", "new", 0, { probability: 40, expected_cents: 40_000 }), deal("B", "new", 1)];
    const after = moveDeal(deals, deals[0].id, "new", 1, TODAY);
    expect(after.find((d) => d.name === "A")!.probability).toBe(40);
  });

  test("a won deal moved back to an open stage keeps its date and shows as late", () => {
    const deals = [deal("W", "won", 0, { close_date: "2026-12-01" })];
    const back = moveDeal(deals, deals[0].id, "negotiation", 0, TODAY)[0];
    expect([back.close_date, back.late, back.probability]).toEqual(["2026-12-01", true, 75]);
  });

  test("does not change the list it was given, so a failed move can roll back", () => {
    const deals = board();
    const copy = structuredClone(deals);
    moveDeal(deals, id(deals, "A"), "won", 0, TODAY);
    expect(deals).toEqual(copy);
  });
});

describe("figures", () => {
  test("column and board totals change as soon as a card moves", () => {
    const deals = [
      deal("A", "new", 0, { value_cents: 1_000_000 }),
      deal("B", "proposal", 0, { value_cents: 2_000_000 }),
      deal("C", "proposal", 1, { value_cents: 500_000, close_date: "2026-12-01", late: true }),
      deal("W", "won", 0, { value_cents: 9_000_000 }),
    ];
    expect(columnFigures(deals, "proposal")).toEqual({ count: 2, valueCents: 2_500_000, expectedCents: 1_250_000 });
    expect(boardFigures(deals)).toEqual({ openValueCents: 3_500_000, expectedCents: 1_350_000, late: 1 });

    const after = moveDeal(deals, deals[2].id, "won", 0, TODAY);
    expect(columnFigures(after, "proposal")).toEqual({ count: 1, valueCents: 2_000_000, expectedCents: 1_000_000 });
    expect(columnFigures(after, "won").count).toBe(2);
    expect(boardFigures(after)).toEqual({ openValueCents: 3_000_000, expectedCents: 1_100_000, late: 0 });
  });
});

test("search matches name, organization or contact, ignoring case", () => {
  const d = deal("Patient portal", "new", 0, { organization_name: "Brightpath Health", contact_name: "Priya Raman" });
  expect(matchesSearch(d, "PORTAL")).toBe(true);
  expect(matchesSearch(d, "brightpath")).toBe(true);
  expect(matchesSearch(d, "priya")).toBe(true);
  expect(matchesSearch(d, "acme")).toBe(false);
  expect(matchesSearch(d, "  ")).toBe(true);
});
