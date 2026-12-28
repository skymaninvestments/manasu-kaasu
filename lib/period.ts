// The stretch of time a report covers. In India a financial year runs from April to March, and its quarters start in April, July, October and January.
import { dayMonth, daysInMonth, monthName, monthStart, sum } from "./money";
import type { Purchase } from "./store";

export const SPANS = ["month", "quarter", "year", "dates"] as const;
export type Span = (typeof SPANS)[number];
export const SPAN_NAMES: Record<Span, string> = { month: "Month", quarter: "Quarter", year: "Year", dates: "Dates" };
/** Both dates are counted in. */
export type Period = { span: Span; from: string; to: string };

/** The first day of the month `by` months away. */
export function monthsOn(date: string, by: number): string {
  const [y, m] = date.split("-").map(Number);
  const n = y * 12 + (m - 1) + by;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}-01`;
}
const monthEnd = (month: string) => `${month.slice(0, 8)}${String(daysInMonth(month)).padStart(2, "0")}`;
const LONG = { month: 1, quarter: 3, year: 12 };

/** The month, quarter or financial year that holds this date. Dates start as this month so far. */
export function periodOf(span: Span, date: string): Period {
  const month = monthStart(date);
  if (span === "dates") return { span, from: month, to: date };
  const sinceApril = (Number(date.slice(5, 7)) + 8) % 12;
  const from = monthsOn(month, -(sinceApril % LONG[span]));
  return { span, from, to: monthEnd(monthsOn(from, LONG[span] - 1)) };
}
/** The one before, or the one after. */
export const step = (p: Period, by: 1 | -1): Period => (p.span === "dates" ? p : periodOf(p.span, monthsOn(p.from, by * LONG[p.span])));

const withYear = (date: string) => `${dayMonth(date)} ${date.slice(0, 4)}`;
export function periodName({ span, from, to }: Period): string {
  if (span === "month") return `${monthName(from)} ${from.slice(0, 4)}`;
  if (span === "quarter") return `${monthName(from).slice(0, 3)} to ${monthName(to).slice(0, 3)} ${to.slice(0, 4)}`;
  if (span === "year") return `FY ${from.slice(0, 4)}–${to.slice(2, 4)}`;
  return from === to ? withYear(from) : `${from.slice(0, 4) === to.slice(0, 4) ? dayMonth(from) : withYear(from)} to ${withYear(to)}`;
}
/** Why these dates can't be used, or null when they can. */
export const badDates = (from: string, to: string, today: string) =>
  !from || !to ? "Choose both dates." : from > to ? "The first date should come before the last one." : from > today ? "These dates haven't come yet." : null;

/** Every month from one date to another, oldest first. */
export function monthsIn(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = monthStart(from); m <= to; m = monthsOn(m, 1)) out.push(m);
  return out;
}

/** Purchases between two dates, read a month at a time and never from before the family began. Newest first. */
export async function purchasesBetween(monthOf: (month: string) => Promise<Purchase[]>, first: string | null, from: string, to: string, today: string): Promise<Purchase[]> {
  if (!first) return [];
  const months = monthsIn(from > first ? from : first, to < today ? to : today).reverse();
  const out: Purchase[] = [];
  for (let i = 0; i < months.length; i += 4) out.push(...(await Promise.all(months.slice(i, i + 4).map(monthOf))).flat()); // A few at a time, so a slow phone keeps up.
  return out.filter((p) => p.date >= from && p.date <= to);
}

/** What each month took, for a report longer than a month. */
export function byMonth(purchases: Purchase[], from: string, to: string): { month: string; spent: number }[] {
  return monthsIn(from, to).map((month) => ({ month, spent: sum(purchases.filter((p) => monthStart(p.date) === month).map((p) => p.amount)) }));
}
