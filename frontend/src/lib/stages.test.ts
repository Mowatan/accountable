import { describe, expect, test } from "vitest";
import { dayMonth } from "./format";
import { expectedCents, followUpLabel, isLate, STAGE, STAGES } from "./stages";

// The same cases as backend/tests/test_rules.py, so the screens and the server agree.

test("stages in board order with their usual probabilities", () => {
  expect(STAGES.map((s) => [s.key, s.probability])).toEqual([
    ["new", 10],
    ["qualified", 25],
    ["proposal", 50],
    ["negotiation", 75],
    ["won", 100],
    ["lost", 0],
  ]);
});

test("stage colors follow the brand order, with Raspberry kept for alerts", () => {
  expect(STAGES.map((s) => s.color)).toEqual([
    "var(--primary)",
    "var(--secondary)",
    "var(--tertiary)",
    "var(--info)",
    "var(--won)",
    "var(--lost)",
  ]);
  expect(STAGES.some((s) => s.color === "var(--alert)")).toBe(false);
  expect(STAGE.negotiation.onColor).toBe("#fff");
});

describe("late", () => {
  const today = "2026-12-07";
  test("open and before today", () => expect(isLate("proposal", "2026-12-06", today)).toBe(true));
  test("due today is not late", () => expect(isLate("proposal", today, today)).toBe(false));
  test("closed deals are never late", () => {
    expect(isLate("won", "2026-01-01", today)).toBe(false);
    expect(isLate("lost", "2026-01-01", today)).toBe(false);
  });
  test("no close date", () => expect(isLate("new", null, today)).toBe(false));
});

describe("expected revenue", () => {
  test("value times probability", () => expect(expectedCents(4_850_000, "proposal", 50)).toBe(2_425_000));
  test("rounds to whole cents", () => expect(expectedCents(333, "qualified", 25)).toBe(83));
  test("only open deals", () => expect(expectedCents(100_000, "won", 100)).toBe(0));
});

test("follow-up chip", () => {
  expect(followUpLabel("upcoming", "2026-12-12", dayMonth)).toBe("Follow up 12 Dec");
  expect(followUpLabel("scheduled", "2027-01-12", dayMonth)).toBe("Follow up 12 Jan");
  expect(followUpLabel("overdue", "2026-12-01", dayMonth)).toBe("Overdue");
  expect(followUpLabel("done", "2026-12-01", dayMonth)).toBe("Done");
  expect(followUpLabel(null, null, dayMonth)).toBeNull();
});
