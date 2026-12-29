import type { Category } from "./items";
import { CATEGORIES } from "./items";
import { rupees, sum } from "./money";
import { purseOf } from "./snap";
import type { Snapshot } from "./store";

/** What a basket says under its name: always what is left, like the purse above it. */
export function basketText(spent: number, budget: number, allPaid = false): { amount: number; words: string } {
  const left = sum([budget, -spent]);
  return { amount: Math.abs(left), words: left < 0 ? "over" : left === 0 && allPaid ? "all paid" : budget === 0 ? "no budget" : "left" };
}

/** Every bill in the plan is paid, and nothing more is left for bills. */
export const billsPaid = (snap: Snapshot) => snap.bills.length > 0 && snap.bills.every((b) => snap.purchases.some((p) => p.billId === b.id));

/** The purse and the baskets both say what is left, so say why they differ when they do. */
export function gapText(snap: Snapshot): string {
  const month = purseOf(snap);
  const gap = sum([month.left, ...CATEGORIES.map((c: Category) => -month.basketLeft[c])]);
  if (gap === 0) return "";
  // Card use is for the head and partner only.
  if (gap > 0 && snap.me.role !== "member" && gap === sum([snap.cash.cardSpent, -snap.cash.cardPlanned])) return `${rupees(gap)} was spent by card, so the purse doesn’t count it.`;
  return gap > 0 ? `The purse has ${rupees(gap)} more than the baskets add up to.` : `The baskets add up to ${rupees(-gap)} more than the purse has.`;
}

export type ReminderKind = "over" | "due" | "sub" | "tour";
/** Which reminders Home has, most pressing first. Only one shows at a time. */
export function reminderOrder(has: { over: boolean; due: boolean; /** Late, or its last date is close. */ near: boolean; sub: boolean; tour: boolean }): ReminderKind[] {
  const order: ReminderKind[] = ["over", ...(has.near ? (["due", "tour"] as const) : (["tour", "due"] as const)), "sub"];
  return order.filter((k) => has[k]);
}
