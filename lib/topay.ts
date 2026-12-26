// Bills waiting to be paid: when, how close, and what that leaves. No AI here.
import type { Paid } from "./accounts";
import { CATEGORY_NAMES, type Category } from "./items";
import { sameThing } from "./kept";
import { dayMonth, nextMonth, readAmount, rupees, sum } from "./money";
import { duesOf } from "./snap";
import type { Snapshot, Store } from "./store";
import { daysUntil } from "./subs";

export type ToPay = { id: string; label: string; amount: number; category: Category; dueOn: string };

/** Close enough to ask "Paid?" */
const NEAR = 2;
export const isNear = (on: string, date: string) => daysUntil(date, on) <= NEAR;
/** Due by the end of this month, or late. That money is not free to spend. */
export const isAside = (on: string, date: string) => on < nextMonth(date);

export function whenDue(on: string, date: string): string {
  const days = daysUntil(date, on);
  return days < 0 ? `Was due ${dayMonth(on)}` : days === 0 ? "Last date is today" : days === 1 ? "Last date is tomorrow" : `By ${dayMonth(on)}${days <= 7 ? `, in ${days} days` : ""}`;
}

/** Bills and money to pay back, in one list, earliest first. `bill` is null for money to pay back. */
export type Coming = { key: string; name: string; amount: number; on: string; bill: ToPay | null };
export const comingUp = (snap: Snapshot): Coming[] => [
  ...snap.toPay.map((b) => ({ key: b.id, name: b.label, amount: b.amount, on: b.dueOn, bill: b })),
  ...duesOf(snap).filter((d) => d.left > 0).map((d) => ({ key: d.lender.id + d.dueOn, name: d.lender.kind === "person" ? `Pay back ${d.lender.name}` : d.lender.name, amount: d.left, on: d.dueOn, bill: null })),
].sort((a, b) => a.on.localeCompare(b.on));

/** Turns the boxes into a bill, or says what is missing. */
export function readToPay(f: { label: string; amount: string; on: string }, date: string, /** An older date that was not touched. */ keep?: string): { label: string; amount: number; dueOn: string } | string {
  const label = f.label.trim(), amount = readAmount(f.amount);
  if (!label) return "Enter what the bill is for.";
  if (/\d[\d\s-]{6,}\d/.test(label)) return "Use a name, never an account or card number.";
  if (!amount) return "Enter the amount.";
  if (amount > 10_000_000) return "That amount is too big. Check it.";
  if (!/^\d{4}-\d\d-\d\d$/.test(f.on)) return "Choose the last date to pay.";
  if (f.on < date && f.on !== keep) return "Choose a last date that is today or later.";
  return { label, amount, dueOn: f.on };
}

/** The same bill, photographed twice, is kept once. */
export async function keepBill(store: Store, bill: ToPay, snap: Snapshot) {
  const label = bill.label.trim() || CATEGORY_NAMES[bill.category];
  if (snap.toPay.some((b) => b.label === label && b.amount === bill.amount && b.dueOn === bill.dueOn)) return;
  await store.addToPay({ ...bill, label });
}

export const keptText = (amount: number, on: string, date: string) =>
  on < date ? `${rupees(amount)} set aside. It was due ${dayMonth(on)}.` : isAside(on, date) ? `${rupees(amount)} set aside till ${dayMonth(on)}.` : `Kept for ${dayMonth(on)}. This month's money stays the same.`;

/** The purchase takes the bill's id, so two phones paying together still add it once. */
export async function payBill(store: Store, b: ToPay, paid: Paid, snap: Snapshot) {
  await store.addPurchases([{ id: b.id, label: b.label, amount: b.amount, category: b.category, feeling: null, date: snap.date, billId: null, lenderId: paid.lenderId, nextStatement: false, accountId: paid.accountId }]);
  await store.removeToPay([b.id]);
}

/** Added to spending some other way, such as by voice: a waiting bill with the same name, basket and amount is done. */
export async function settleSame(store: Store, bought: { label: string; amount: number; category: Category }[], snap: Snapshot) {
  const left = [...snap.toPay].sort((a, b) => a.dueOn.localeCompare(b.dueOn)), done: string[] = [];
  for (const p of bought) {
    const at = left.findIndex((b) => b.amount === p.amount && sameThing(b, p));
    if (at >= 0) done.push(...left.splice(at, 1).map((b) => b.id)); // One payment settles one bill.
  }
  if (done.length) await store.removeToPay(done);
}

export const asideNow = (snap: Snapshot) => sum(Object.values(snap.aside));
