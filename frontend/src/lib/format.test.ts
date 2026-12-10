import { describe, expect, test } from "vitest";
import {
  date,
  dayMonth,
  money,
  moneyShort,
  monthLabel,
  monthLong,
  percent,
  relativeTime,
  shortDate,
  toCents,
  toDollarsInput,
} from "./format";

describe("money", () => {
  test("whole dollars with the currency", () => {
    expect(money(4_850_000)).toBe("US$48,500");
    expect(money(0)).toBe("US$0");
    expect(money(16_107_550)).toBe("US$161,076");
  });

  test("short form for axes and cards", () => {
    expect(moneyShort(4_850_000)).toBe("US$48.5k");
    expect(moneyShort(4_800_000)).toBe("US$48k");
    expect(moneyShort(141_200_000)).toBe("US$1.41M");
    expect(moneyShort(110_000_000)).toBe("US$1.1M");
    expect(moneyShort(95_000)).toBe("US$950");
    expect(moneyShort(0)).toBe("US$0");
  });

  test("dollars typed in a form to cents and back", () => {
    expect(toCents("48500")).toBe(4_850_000);
    expect(toCents("48,500.25")).toBe(4_850_025);
    expect(toCents("")).toBeNull();
    expect(toCents("abc")).toBeNaN();
    expect(toDollarsInput(4_850_025)).toBe("48500.25");
    expect(toDollarsInput(4_850_000)).toBe("48500");
  });
});

test("percent", () => {
  expect(percent(75)).toBe("75%");
});

describe("dates", () => {
  test("full and short dates", () => {
    expect(date("2026-12-12")).toBe("12 Dec 2026");
    expect(dayMonth("2026-12-04")).toBe("4 Dec");
    expect(date(null)).toBe("No date");
  });

  test("short dates add the year only when it isn't this year", () => {
    const now = new Date(2026, 11, 7);
    expect(shortDate("2026-12-04", now)).toBe("4 Dec");
    expect(shortDate("2027-01-30", now)).toBe("30 Jan 2027");
    expect(shortDate("2025-11-30", now)).toBe("30 Nov 2025");
  });

  test("dates are calendar dates, not shifted by time zone", () => {
    expect(date("2026-01-01")).toBe("1 Jan 2026");
  });

  test("month labels", () => {
    expect(monthLabel("2026-10")).toBe("Oct");
    expect(monthLong("2026-10")).toBe("October 2026");
  });
});

describe("relative time", () => {
  const now = new Date(2026, 11, 7, 9, 30);

  test.each([
    ["2026-12-07T09:29:40", "Just now"],
    ["2026-12-07T09:29:00", "1 minute ago"],
    ["2026-12-07T09:05:00", "25 minutes ago"],
    ["2026-12-07T07:30:00", "2 hours ago"],
    ["2026-12-07T00:10:00", "9 hours ago"],
    ["2026-12-06T22:00:00", "Yesterday"],
    ["2026-12-03T10:00:00", "3 Dec"],
    ["2025-11-03T10:00:00", "3 Nov 2025"],
  ])("%s reads %s", (iso, expected) => {
    expect(relativeTime(iso, now)).toBe(expected);
  });
});
