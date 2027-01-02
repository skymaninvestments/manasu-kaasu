// What a photo of a bill can turn into. Shared by the server and the screens.
import { CATEGORIES, type Item } from "./items";
import { monthAgo } from "./when";
import { monthStart, rupees, sum } from "./money";

export type Bill = { item: Item; /** The date printed on it. */ date: string | null; /** The last date to pay, if one is printed. */ due: string | null };

const day = (value: unknown): string | null => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const at = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(value) ? value : null;
};

/** Trusts nothing in the reply. null means it was not a bill we could read. */
export function readBill(raw: unknown): Bill | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  // A long number after the name may be an account or card number, so it is left out.
  const label = typeof r.shop === "string" ? r.shop.replace(/\d[\d\s-]{6,}\d/g, "").replace(/\s+/g, " ").trim().slice(0, 60) : "";
  const total = typeof r.total === "number" ? Math.round(r.total * 100) / 100 : NaN;
  const amount = total > 0 && total <= 1_00_00_000 ? total : null;
  if (!label && amount === null) return null;
  return { item: { kind: "purchase", label, amount, category: CATEGORIES.find((c) => c === r.category) ?? "bills_other", feeling: null }, date: day(r.date), due: day(r.due_date) };
}

/** Saved on the bill's own date, up to last month. One with a last date to pay is paid now, so it stays in this month. */
export const billDate = (bill: Bill, today: string) => (bill.date && bill.date >= (bill.due ? monthStart(today) : monthAgo(today)) && bill.date <= today ? bill.date : today);
/** A last date that has not passed means it may still have to be paid. */
export const mayBeUnpaid = (bill: Bill, today: string) => bill.due !== null && bill.due >= today;

/** Does it fit? `basket` and `wallet` are what is left before paying. */
export function fitText(amount: number, basket: number, wallet: number, name: string, byCard: boolean): { text: string; short: boolean } {
  const tell = (n: number, where: string) => (n < 0 ? `${rupees(-n)} over in ${where}` : `${rupees(n)} left in ${where}`);
  const b = sum([basket, -amount]), w = byCard ? wallet : sum([wallet, -amount]);
  return { text: `If you pay it now: ${tell(b, name)}, ${tell(w, "the wallet")}.`, short: b < 0 || w < 0 };
}
