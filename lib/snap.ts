import { allDues, dueThisMonth, planLeft } from "./borrow";
import { monthSoFar } from "./money";
import type { Snapshot } from "./store";

/** The same answers for every screen, so two screens can never disagree. */
export const purseOf = (snap: Snapshot) => monthSoFar(snap.limits, snap.spent, snap.date, snap.cash);
export const duesOf = (snap: Snapshot) => allDues(snap);
export const leftInPlan = (snap: Snapshot) => planLeft({
  income: snap.income.map((i) => i.amount), limits: snap.limits, goal: snap.savingsGoal, topUps: snap.topUps, due: dueThisMonth(duesOf(snap), snap.date),
});
