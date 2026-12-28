// Subscriptions: when each renews, what they cost in all, and what to ask about. No AI here.
import { type Category, lineAmount } from "./items";
import { daysInMonth, readAmount, sum } from "./money";

export const EVERY = ["month", "quarter", "year"] as const;
export type Every = (typeof EVERY)[number];
export const EVERY_NAMES: Record<Every, string> = { month: "Monthly", quarter: "Every 3 months", year: "Yearly" };
export const EVERY_SHORT: Record<Every, string> = { month: "a month", quarter: "every 3 months", year: "a year" };
const MONTHS: Record<Every, number> = { month: 1, quarter: 3, year: 12 };

export type Sub = {
  id: string; name: string; amount: number; every: Every;
  /** One renewal date. The others are counted from it, so the 31st stays the 31st. */ firstOn: string;
  /** The last renewal someone answered for. */ settledOn: string | null;
  /** The renewal for which someone said "still using it". */ checkedOn: string | null;
  /** On the "to cancel" list. */ stopping: boolean;
  usedBy: string | null; category: Category; lenderId: string | null; accountId: string | null;
};
export type NewSub = Omit<Sub, "settledOn" | "checkedOn" | "stopping">;

const iso = (y: number, m: number, d: number) => { // m counts from 0 and may run past 11
  const first = `${y + Math.floor(m / 12)}-${String((m % 12) + 1).padStart(2, "0")}-01`;
  return `${first.slice(0, 8)}${String(Math.min(d, daysInMonth(first))).padStart(2, "0")}`;
};
const parts = (date: string) => date.split("-").map(Number);

/** The first renewal nobody has answered for yet. It may be in the past. */
export function nextOn(s: Pick<Sub, "firstOn" | "every" | "settledOn">): string {
  const [y, m, d] = parts(s.firstOn);
  for (let k = 0; ; k++) {
    const on = iso(y, m - 1 + k * MONTHS[s.every], d);
    if (!s.settledOn || on > s.settledOn) return on;
  }
}
/** Every renewal that falls in a month (given as its 1st), in date order. `done` means someone has already answered for it. */
export type Renewal = { sub: Sub; on: string; done: boolean };
export function renewalsIn(subs: Sub[], month: string): Renewal[] {
  const [year, m] = parts(month);
  return subs.flatMap((s): Renewal[] => {
    const [y, first, d] = parts(s.firstOn), gap = (year - y) * 12 + m - first;
    if (gap < 0 || gap % MONTHS[s.every]) return [];
    const on = iso(year, m - 1, d);
    return [{ sub: s, on, done: !!s.settledOn && on <= s.settledOn }];
  }).sort((a, b) => a.on.localeCompare(b.on));
}
export const daysUntil = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

export function costOf(subs: Pick<Sub, "amount" | "every">[]) {
  const year = sum(subs.map((s) => sum(Array(12 / MONTHS[s.every]).fill(s.amount))));
  return { year, month: Math.round(year / 12) };
}

type Bought = { label: string; amount: number; date: string };
/** The same money, already spoken or marked as paid. Without this it could be added twice. */
export const alreadyIn = (s: Sub, on: string, purchases: Bought[]) => {
  const name = s.name.trim().toLowerCase();
  return purchases.some((p) => { const l = p.label.trim().toLowerCase(); return p.amount === s.amount && l !== "" && (l.includes(name) || name.includes(l)) && Math.abs(daysUntil(on, p.date)) <= 10; });
};

/** `due`: did the money go out? `cancel`: not cancelled yet. `check`: still using it? */
export type Nudge = { sub: Sub; on: string; kind: "due" | "cancel" | "check" };
const ORDER = { due: 0, cancel: 1, check: 2 };
/** What needs an answer now. A yearly one is asked a week ahead, the others 3 days. */
export function nudgesOf(subs: Sub[], date: string): Nudge[] {
  return subs.flatMap((sub): Nudge[] => {
    const on = nextOn(sub), days = daysUntil(date, on);
    if (days <= 0) return [{ sub, on, kind: "due" }];
    if (days > (sub.every === "year" ? 7 : 3)) return [];
    return sub.stopping ? [{ sub, on, kind: "cancel" }] : sub.checkedOn === on ? [] : [{ sub, on, kind: "check" }];
  }).sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || a.on.localeCompare(b.on));
}

/** Turns the boxes into a subscription's details, or says what is missing. */
export function readSub(f: { name: string; amount: string; on: string }, date: string, /** An older date that was not touched. */ keep?: string): { name: string; amount: number; on: string } | string {
  const name = f.name.trim(), amount = readAmount(f.amount);
  if (!name) return "Enter its name.";
  if (name.replace(/\D/g, "").length >= 8) return "Use a name, never a card or account number.";
  if (!amount) return "Enter how much it costs.";
  if (amount > 10_000_000) return "That amount is too big. Check it.";
  if (!/^\d{4}-\d\d-\d\d$/.test(f.on)) return "Choose the next renewal date.";
  if (f.on < date && f.on !== keep) return "Choose the next renewal date, today or later.";
  return { name, amount, on: f.on };
}

/** What a sentence said about a subscription. null means it was not said, so the card asks. */
export type HeardSub = { name: string; amount: number | null; every: Every; day: number | null; month: number | null };
export function readHeardSubs(raw: unknown): HeardSub[] {
  const items = (raw as { items?: unknown } | null)?.items;
  if (!Array.isArray(items)) throw new Error("The reply had no list of items");
  const whole = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= max ? (v as number) : null);
  return items.slice(0, 6).filter((e) => e && typeof e === "object").map((e) => ({
    name: typeof e.name === "string" ? e.name.trim().slice(0, 40) : "",
    amount: lineAmount(1, e.amount),
    every: EVERY.includes(e.every) ? (e.every as Every) : "month",
    day: whole(e.day, 31), month: whole(e.month, 12),
  }));
}
/** The next date that fits what was said, or "" to ask. */
export function dateFrom({ every, day, month }: Pick<HeardSub, "every" | "day" | "month">, date: string): string {
  const [y, m] = parts(date);
  if (!day || (every !== "month" && !month)) return "";
  const step = every === "month" ? 1 : MONTHS[every];
  for (let at = every === "month" ? m - 1 : month! - 1; ; at += step) {
    const on = iso(y, at, day);
    if (on >= date) return on;
  }
}
