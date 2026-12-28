// Every total in the app comes from here. The AI never does any of this maths.
import { CATEGORIES, type Category } from "./items";

export type Amounts = Record<Category, number>;
export const EVERYDAY = CATEGORIES.filter((c) => c !== "bills_other");
export const zero = (): Amounts => ({ food: 0, transport: 0, groceries: 0, shopping: 0, fun: 0, bills_other: 0 });

/** Adds in whole paise, so 0.1 + 0.2 is exactly 0.3. */
export const sum = (list: number[]) => list.reduce((total, n) => total + Math.round(n * 100), 0) / 100;
export const total = (a: Amounts, only: readonly Category[] = CATEGORIES) => sum(only.map((c) => a[c]));

/** Basket by basket, such as the standing plan plus this month's accepted requests. */
export function plus(a: Amounts, b: Amounts): Amounts {
  const out = zero();
  for (const c of CATEGORIES) out[c] = sum([a[c], b[c]]);
  return out;
}

const format = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
export const rupees = (n: number) => `${n < 0 ? "−" : ""}₹${format.format(Math.abs(n))}`;

/** Below zero means the plan is short by that much. */
export function leftToAllocate(income: number[], budgets: Amounts, savingsGoal: number) {
  return sum([...income, -total(budgets), -savingsGoal]);
}

/** Today in India as YYYY-MM-DD, wherever the phone thinks it is. */
export const today = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);
export const monthStart = (date: string) => `${date.slice(0, 7)}-01`;
export function nextMonth(date: string) {
  const [y, m] = date.split("-").map(Number);
  return m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
}
export function daysInMonth(date: string) {
  const [y, m] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export type Status = "unplanned" | "on_track" | "too_fast" | "overspent";
export type Month = { left: number; status: Status; safePerDay: number; basketLeft: Amounts };

/** A little over an even pace is normal, such as a big grocery trip on the 1st. */
const CUSHION = 0.1;

/** Money that moved outside the baskets this month. */
export type Cash = { cardPlanned: number; cardSpent: number; /** Repayments the plan had not set aside. */ fromPurse: number; /** Brought in to cover overspending. */ added: number };
export const noCash = (): Cash => ({ cardPlanned: 0, cardSpent: 0, fromPurse: 0, added: 0 });

export function monthSoFar(budgets: Amounts, spent: Amounts, date: string, cash: Cash = noCash()): Month {
  const budget = total(budgets);
  // A card purchase fills its basket but leaves the purse alone. The part planned on a card was never in the purse.
  const left = sum([budget, -total(spent), cash.cardSpent, -cash.cardPlanned, -cash.fromPurse, cash.added]);
  const basketLeft = zero();
  for (const c of CATEGORIES) basketLeft[c] = sum([budgets[c], -spent[c]]);

  // Rent and EMI go out in one piece, so they are left out of the daily pace. Unpaid bills are not free to spend.
  const day = Number(date.slice(8, 10));
  const days = daysInMonth(date);
  const everydayBudget = total(budgets, EVERYDAY);
  const everydaySpent = total(spent, EVERYDAY);
  const free = Math.min(
    sum([everydayBudget, -everydaySpent, Math.min(0, basketLeft.bills_other)]),
    sum([left, -Math.max(0, basketLeft.bills_other)]), // Never more than the purse really holds.
  );
  const safePerDay = Math.max(0, Math.floor(free / (days - day + 1)));

  const status: Status =
    budget === 0 && left === 0 ? "unplanned"
    : left < 0 ? "overspent"
    : everydaySpent > everydayBudget * Math.min(1, day / days + CUSHION) ? "too_fast"
    : "on_track";
  return { left, status, safePerDay, basketLeft };
}

/** How full to draw a basket, from 0 to 1. */
export const fullness = (spent: number, budget: number) => (spent <= 0 ? 0 : budget <= 0 ? 1 : Math.min(1, spent / budget));

/** Reads what someone typed into a money box. null means it is not a usable amount. */
export function readAmount(text: string): number | null {
  const clean = text.replace(/[₹,\s]/g, "");
  if (!/^\d+(\.\d*)?$|^\.\d+$/.test(clean)) return null;
  const n = Math.round(Number(clean) * 100) / 100;
  return n <= 100_000_000 ? n : null;
}

export const monthName = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" });
/** 5 Feb */
export const dayMonth = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
