import { allDues, dueThisMonth, planLeft } from "./borrow";
import { piecesIn } from "./big";
import { monthSoFar, monthStart, plus } from "./money";
import type { Snapshot } from "./store";

/** The same answers for every screen, so two screens can never disagree. */
export const purseOf = (snap: Snapshot) => {
  const month = monthSoFar(snap.limits, snap.spent, snap.date, snap.cash);
  // Bills waiting to be paid are still in the purse, but not free to spend. Counted as if paid, so paying one does not move the number again.
  return { ...month, safePerDay: monthSoFar(snap.limits, plus(snap.spent, snap.aside), snap.date, snap.cash).safePerDay };
};
export const duesOf = (snap: Snapshot) => allDues(snap);
export const leftInPlan = (snap: Snapshot) => planLeft({
  income: snap.income.map((i) => i.amount), limits: snap.limits, goal: snap.savingsGoal, topUps: snap.topUps, due: dueThisMonth(duesOf(snap), snap.date), ahead: piecesIn(snap.big, monthStart(snap.date)),
});
