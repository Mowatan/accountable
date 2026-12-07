import { differenceInMinutes, format, isSameDay, isSameYear, parseISO, subDays } from "date-fns";

// Money arrives from the API as whole cents and shows as whole US dollars.

export function money(cents: number): string {
  return "US$" + Math.round(cents / 100).toLocaleString("en-US");
}

export function moneyShort(cents: number): string {
  const dollars = cents / 100;
  if (dollars >= 1_000_000) return "US$" + trim((dollars / 1_000_000).toFixed(2)) + "M";
  if (dollars >= 1_000) return "US$" + trim((dollars / 1_000).toFixed(1)) + "k";
  return "US$" + Math.round(dollars);
}

function trim(fixed: string): string {
  return fixed.includes(".") ? fixed.replace(/\.?0+$/, "") : fixed;
}

/** Dollars typed in a form as cents: null when empty, NaN when it isn't a number. */
export function toCents(input: string): number | null {
  const cleaned = input.replace(/[,\s$]/g, "").replace(/^US/i, "");
  if (cleaned === "") return null;
  if (!/^\d*\.?\d{0,2}$/.test(cleaned) && !/^-\d*\.?\d*$/.test(cleaned)) return NaN;
  return Math.round(Number(cleaned) * 100);
}

export function toDollarsInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

export function percent(value: number): string {
  return `${value}%`;
}

// Dates without a time are calendar dates, so parseISO reads them in local time.

export function date(iso: string | null | undefined): string {
  return iso ? format(parseISO(iso), "d MMM yyyy") : "No date";
}

export function dayMonth(iso: string): string {
  return format(parseISO(iso), "d MMM");
}

/** "4 Dec" this year, "30 Jan 2027" in any other, so cards stay short but never ambiguous. */
export function shortDate(iso: string, now: Date = new Date()): string {
  const d = parseISO(iso);
  return format(d, isSameYear(d, now) ? "d MMM" : "d MMM yyyy");
}

export function monthLabel(yearMonth: string): string {
  return format(parseISO(`${yearMonth}-01`), "MMM");
}

export function monthLong(yearMonth: string): string {
  return format(parseISO(`${yearMonth}-01`), "MMMM yyyy");
}

export function longDate(when: Date): string {
  return format(when, "EEEE, d MMMM yyyy");
}

export function relativeTime(iso: string, now: Date = new Date()): string {
  const when = parseISO(iso);
  const minutes = differenceInMinutes(now, when);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return minutes === 1 ? "1 minute ago" : `${minutes} minutes ago`;
  if (isSameDay(when, now)) {
    const hours = Math.floor(minutes / 60);
    return hours === 1 ? "1 hour ago" : `${hours} hours ago`;
  }
  if (isSameDay(when, subDays(now, 1))) return "Yesterday";
  return format(when, isSameYear(when, now) ? "d MMM" : "d MMM yyyy");
}

/** Today as YYYY-MM-DD in local time. */
export function todayIso(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd");
}
