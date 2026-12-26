// Big costs that come now and then: how much to set aside each month, and how far along it is. No AI here.
import { dayMonth, leftToAllocate, monthName, monthStart, nextMonth, readAmount, rupees, sum } from "./money";
import { leftInPlan } from "./snap";
import type { Snapshot, Store } from "./store";
import { daysUntil } from "./subs";

export type Big = {
  id: string; label: string; amount: number;
  /** Set aside before `startOn`. */ had: number;
  /** The first day of the first month that sets money aside. */ startOn: string;
  dueOn: string; paidOn: string | null;
};
export type BigEdit = Omit<Big, "id" | "paidOn">;
type Sums = Pick<Big, "amount" | "had" | "startOn" | "dueOn">;

const months = (from: string, to: string) => (Number(to.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(to.slice(5, 7)) - Number(from.slice(5, 7));
/** Whole rupees, rounded up, so the last month is never the biggest. */
export const eachMonth = (b: Sums) => Math.ceil(sum([b.amount, -b.had]) / (months(b.startOn, b.dueOn) + 1));
/** Set aside by the end of a month. The month of the last date is the last one. */
export const asideBy = (b: Sums, month: string) => Math.min(b.amount, sum([b.had, eachMonth(b) * Math.max(0, months(b.startOn, month) + 1)]));
/** What one month's plan gives. Paying early takes the rest from that month. */
export function pieceIn(b: Big, month: string): number {
  const gone = b.paidOn ? months(b.paidOn, month) : -1;
  if (gone > 0) return 0;
  const before = Math.min(b.amount, sum([b.had, eachMonth(b) * Math.max(0, months(b.startOn, month))]));
  return sum([gone === 0 ? b.amount : asideBy(b, month), -before]);
}
export const piecesIn = (list: Big[], month: string) => sum(list.map((b) => pieceIn(b, month)));
export const waitingCosts = (snap: Snapshot) => snap.big.filter((b) => !b.paidOn);

/** Close enough to show on Home. */
const NEAR = 7;
export const nearCosts = (snap: Snapshot) => waitingCosts(snap).filter((b) => daysUntil(snap.date, b.dueOn) <= NEAR);

/** Turns the boxes into a cost, or says what is missing. After a change, what is set aside already stays set aside. */
export function readBig(f: { label: string; amount: string; on: string }, date: string, was?: Big): BigEdit | string {
  const label = f.label.trim(), amount = readAmount(f.amount), now = monthStart(date);
  if (!label) return "Enter what it is for.";
  if (/\d[\d\s-]{6,}\d/.test(label)) return "Use a name, never an account or card number.";
  if (!amount) return "Enter the amount.";
  if (amount > 10_000_000) return "That amount is too big. Check it.";
  if (!/^\d{4}-\d\d-\d\d$/.test(f.on)) return "Choose when you need it.";
  if (f.on < date && f.on !== was?.dueOn) return "Choose a date that is today or later.";
  if (months(now, f.on) > 120) return "Choose a date in the next 10 years.";
  if (was && was.amount === amount && was.dueOn === f.on) return { label, amount, had: was.had, startOn: was.startOn, dueOn: f.on };
  const begun = !!was && was.startOn <= now;
  const had = !was ? 0 : Math.min(amount, begun ? sum([asideBy(was, now), -pieceIn(was, now)]) : was.had);
  const first = begun || f.on < nextMonth(date) ? now : nextMonth(date); // This month is mostly planned already.
  return { label, amount, had, startOn: first > f.on ? monthStart(f.on) : first, dueOn: f.on };
}

/** What the plan has free in the month a cost starts, leaving out the cost itself when it is being changed. */
export function freeFor(startOn: string, snap: Snapshot, was?: Big): number {
  const own = (month: string) => (was ? pieceIn(was, month) : 0);
  if (startOn <= monthStart(snap.date)) return sum([leftInPlan(snap), own(monthStart(snap.date))]);
  return sum([leftToAllocate(snap.income.map((i) => i.amount), snap.budgets, snap.savingsGoal), -piecesIn(snap.big, startOn), own(startOn)]);
}

const named = (day: string, date: string) => `${monthName(day)}${day.slice(0, 4) === date.slice(0, 4) || day.slice(0, 7) === nextMonth(date).slice(0, 7) || months(date, day) < 11 ? "" : ` ${day.slice(0, 4)}`}`;
export function planText(b: Sums, date: string): string {
  const each = rupees(eachMonth(b));
  if (b.had >= b.amount) return "All of it is set aside already.";
  if (months(b.startOn, b.dueOn) === 0) return b.startOn <= monthStart(date) ? `Set aside ${each} this month` : `Set aside ${each} in ${named(b.dueOn, date)}`;
  return `Set aside ${each} a month, ${named(b.startOn, date)} to ${named(b.dueOn, date)}`;
}
export function freeText(each: number, free: number, now = false): string {
  const has = `Your plan has ${rupees(free)} ${now ? "free this month" : "a month free"}`;
  if (free <= 0) return "Your plan has nothing free for this yet.";
  return each <= free ? `${has}. After this, ${rupees(sum([free, -each]))} is left.`
    : `${has}, so this is ${rupees(sum([each, -free]))} more than fits.`;
}
export function asideText(b: Big, date: string): string {
  const got = asideBy(b, date);
  return got >= b.amount ? `All ${rupees(b.amount)} is set aside` : `${rupees(got)} of ${rupees(b.amount)} set aside`;
}
export const neededBy = (b: Big, date: string) => `${b.dueOn < date ? "Was needed by" : "Needed by"} ${dayMonth(b.dueOn)}${b.dueOn.slice(0, 4) === date.slice(0, 4) ? "" : ` ${b.dueOn.slice(0, 4)}`}`;

/** Not a purchase: the plan has paid for it already, so no basket moves. The account does go down, once, even if two phones pay. */
export async function payBig(store: Store, b: Big, accountId: string | null, snap: Snapshot) {
  if (accountId && !snap.moves.some((m) => m.id === b.id)) await store.addMove({ id: b.id, kind: "out", accountId, toAccountId: null, amount: b.amount, label: b.label, incomeId: null });
  await store.editBig(b.id, { paidOn: snap.date });
}
export async function unpayBig(store: Store, b: Big, snap: Snapshot) {
  await store.editBig(b.id, { paidOn: null });
  if (snap.moves.some((m) => m.id === b.id)) await store.removeMove(b.id);
}
