// "Can I pay the card bill in full, in part, or only the minimum?" Every number comes from here, never from the AI.
import { openAccounts } from "./accounts";
import { asideBy, waitingCosts } from "./big";
import { type Due, fromPurse, sameMonth } from "./borrow";
import { type Holding, HOLDINGS } from "./holdings";
import { nextMonth, rupees, sum } from "./money";
import { duesOf, purseOf } from "./snap";
import type { Snapshot } from "./store";

/** What many Indian cards charge a month. The person can change it to their own card's. */
export const USUAL_RATE = 3.5;
const GST = 1.18;

export type Room = { inBank: number; /** What that money is already needed for. */ kept: { label: string; amount: number }[]; free: number };

export const cardDues = (snap: Snapshot) => duesOf(snap).filter((d) => d.lender.kind === "card" && d.left > 0);

/** What the bank accounts can give this bill without touching other needs. Income that has not come yet is never counted. */
export function roomFor(due: Due, snap: Snapshot): Room {
  const inBank = sum(openAccounts(snap.accounts).map((a) => a.balance));
  const month = nextMonth(snap.date);
  const soon = (on: string) => on < month || on <= due.dueOn;
  const others = duesOf(snap).filter((d) => d.left > 0 && soon(d.dueOn) && !(d.lender.id === due.lender.id && d.dueOn === due.dueOn));
  // Bought on a card and due in the same month: the wallet still holds that money, so it is not kept twice.
  const held = sum([due, ...others].filter((d) => sameMonth(d.dueOn, snap.date)).map((d) => Math.min(d.left, d.sameMonth)));
  const kept = [
    { label: "This month's bills and daily spending", amount: Math.max(0, sum([purseOf(snap).left, -held])) },
    { label: "Next month's bills due before this one", amount: sum(snap.toPay.filter((b) => b.dueOn >= month && soon(b.dueOn)).map((b) => b.amount)) }, // This month's are in the wallet already.
    { label: "Other money to pay back", amount: sum(others.map((d) => d.left)) },
    { label: "Set aside for big costs", amount: sum(waitingCosts(snap).map((b) => asideBy(b, snap.date))) },
  ].filter((k) => k.amount > 0);
  return { inBank, kept, free: Math.max(0, sum([inBank, ...kept.map((k) => -k.amount)])) };
}

/** Whole rupees, about one month on what stays unpaid, with GST. New purchases can add to it, so it is the least to expect. */
export const interestOn = (unpaid: number, rate: number) => Math.round((unpaid * rate * GST) / 100);

/** Paid early from a bank account, the free money there goes first. Only what it cannot cover comes out of this month's wallet. */
export function walletShare(due: Due, amount: number, accountId: string | null, snap: Snapshot) {
  const share = fromPurse(due, amount, snap.date);
  return accountId ? Math.min(share, Math.max(0, sum([amount, -roomFor(due, snap).free]))) : share;
}

/** A round amount is easier to pay, and never more than is free. */
const roundDown = (n: number) => Math.floor(n / 100) * 100;
/** The one amount said aloud, the same as on the screen. */
export function fitsNow(due: Due, snap: Snapshot) {
  const { free } = roomFor(due, snap);
  return free >= due.left ? due.left : roundDown(free);
}

export type Choice = { kind: "full" | "part" | "minimum"; pay: number; unpaid: number; interest: number; /** Free money after paying. Below zero means it would eat into what is kept. */ after: number };
export type Check = { room: Room; choices: Choice[]; /** null when even the minimum does not fit, or nothing is free. */ pick: Choice["kind"] | null; /** What the free money cannot cover. */ gap: number };

/** `minimum` is what the bank's bill says. null means it was not given; the app never guesses it. */
export function checkBill(due: Due, snap: Snapshot, minimum: number | null, rate = USUAL_RATE): Check {
  const room = roomFor(due, snap), total = due.left, least = minimum === null ? null : Math.min(minimum, total);
  const choice = (kind: Choice["kind"], pay: number): Choice => {
    const unpaid = sum([total, -pay]);
    return { kind, pay, unpaid, interest: interestOn(unpaid, rate), after: sum([room.free, -pay]) };
  };
  const fits = roundDown(room.free);
  const choices = [choice("full", total)];
  if (fits > (least ?? 0) && fits < total) choices.push(choice("part", fits));
  if (least !== null && least > 0 && least < total) choices.push(choice("minimum", least));
  const pick = room.free >= total ? "full" : (choices.find((c) => c.kind !== "full" && c.after >= 0)?.kind ?? null);
  return { room, choices, pick, gap: Math.max(0, sum([total, -room.free])) };
}

export function pickText({ pick, choices, room }: Check, minimum: number | null): string {
  const c = choices.find((x) => x.kind === pick);
  if (pick === "full") return `You can pay it all. ${rupees(c!.after)} stays free after that.`;
  if (pick === "part") return `${rupees(c!.pay)} fits right now. Paying more would use money kept for something else.`;
  if (pick === "minimum") return "Only the minimum fits right now.";
  if (minimum) return `Even the minimum is ${rupees(sum([Math.min(minimum, choices[0].pay), -room.free]))} more than what's free.`;
  return "Nothing much is free for this bill right now. Add the minimum from your bill to compare.";
}

/** Savings that could cover the gap, quickest to reach first. */
export const helpers = (list: Holding[]) => [...list].sort((a, b) => HOLDINGS.indexOf(a.kind) - HOLDINGS.indexOf(b.kind) || b.amount - a.amount);
