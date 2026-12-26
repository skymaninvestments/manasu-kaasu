// Borrowed money and repayment dates. Dates are plain YYYY-MM-DD text, so no phone's clock or time zone can shift them.
import { type Amounts, daysInMonth, leftToAllocate, monthStart, nextMonth, readAmount, sum } from "./money";

export const LENDER_KINDS = ["card", "loan", "person"] as const;
export type LenderKind = (typeof LENDER_KINDS)[number];
export type Lender = {
  id: string; kind: LenderKind; name: string;
  /** Cards only: days of the month. The 31st means the last day of a shorter month. */
  statementDay: number | null; dueDay: number | null;
  /** The whole loan, or a card's bill from before the app. */
  owed: number;
  emi: number | null;
  /** First EMI, the agreed day, or when a card's older bill is due. */
  dueOn: string | null;
  finished: boolean;
};
export type CardBuy = { id: string; lenderId: string; amount: number; date: string; nextStatement: boolean };
export type Repayment = { id: string; lenderId: string; amount: number; dueOn: string; paidOn: string; /** The part the plan had not set aside. */ fromPurse: number; /** The bank account it was paid from. */ accountId?: string | null };

export const SOURCES = ["cash", "save_less", "past_savings", "card", "loan", "person"] as const;
export type Source = (typeof SOURCES)[number];
export const SAVINGS = ["bank", "deposit", "mutual_funds", "stocks", "gold", "other"] as const;
export type Savings = (typeof SAVINGS)[number];
export type TopUp = { id: string; source: Source; takenFrom: Savings | null; amount: number; lenderId: string | null; /** Covers overspending, not a gap in the plan. */ intoPurse: boolean };

const iso = (y: number, m: number, d: number) => {
  const year = y + Math.floor((m - 1) / 12), month = ((((m - 1) % 12) + 12) % 12) + 1;
  const start = `${year}-${String(month).padStart(2, "0")}`;
  return `${start}-${String(Math.min(d, daysInMonth(`${start}-01`))).padStart(2, "0")}`;
};
const parts = (date: string) => date.split("-").map(Number) as [number, number, number];
export const sameMonth = (a: string, b: string) => a.slice(0, 7) === b.slice(0, 7);

const daysApart = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000;

/** The next time a day of the month comes round. */
function comes(from: string, day: number, countToday: boolean) {
  const [y, m] = parts(from);
  const here = iso(y, m, day);
  return here > from || (countToday && here === from) ? here : iso(y, m + 1, day);
}

type CardDays = Pick<Lender, "statementDay" | "dueDay">;
/** A purchase goes on the first statement on or after its date. Banks differ about the statement day itself, so it can be moved on. */
export function statementOf(card: CardDays, date: string, nextStatement = false) {
  const first = comes(date, card.statementDay!, true);
  return nextStatement ? comes(first, card.statementDay!, false) : first;
}
export const dueOf = (card: CardDays, date: string, nextStatement = false) => comes(statementOf(card, date, nextStatement), card.dueDay!, false);

export type Due = {
  lender: Lender; dueOn: string; amount: number;
  /** Bought and due in one month. Its basket still holds that money, so the plan does not set it aside again. */
  sameMonth: number;
  /** Paid in an earlier month than it was due. */
  early: number;
  paid: number;
  left: number;
};
export type Debts = { lenders: Lender[]; cardBuys: CardBuy[]; repayments: Repayment[]; date: string };

/** Everything to pay back, by date. A loan is listed up to next month. */
export function allDues({ lenders, cardBuys, repayments, date }: Debts): Due[] {
  const list: Due[] = [];
  const horizon = nextMonth(nextMonth(date));
  for (const lender of lenders) {
    const recorded = repayments.filter((r) => r.lenderId === lender.id);
    const found = new Map<string, { amount: number; same: number }>();
    const add = (on: string, amount: number, same = 0) => {
      const was = found.get(on) ?? { amount: 0, same: 0 };
      found.set(on, { amount: sum([was.amount, amount]), same: sum([was.same, same]) });
    };
    if (lender.kind === "loan") {
      const [y, m, d] = parts(lender.dueOn!);
      for (let i = 0, on = lender.dueOn!; on < horizon && i < 1200; on = iso(y, m + ++i, d)) {
        // A finished loan keeps only the payments that were made.
        if (!lender.finished || recorded.some((r) => r.dueOn === on)) add(on, lender.emi!);
      }
    } else if (lender.dueOn && lender.owed > 0) add(lender.dueOn, lender.owed);
    for (const b of cardBuys.filter((x) => x.lenderId === lender.id && lender.kind === "card")) {
      const on = dueOf(lender, b.date, b.nextStatement);
      add(on, b.amount, sameMonth(on, b.date) ? b.amount : 0);
    }
    // If a card's dates or a purchase's statement changed after a payment, the payment moves with the repayment.
    const settles = (r: Repayment) => {
      if (found.has(r.dueOn)) return r.dueOn;
      const near = [...found.keys()].sort((a, b) => daysApart(a, r.dueOn) - daysApart(b, r.dueOn))[0];
      return near && daysApart(near, r.dueOn) <= 45 ? near : null;
    };
    const paidHere = recorded.map((r) => ({ ...r, dueOn: settles(r) }));
    for (const [dueOn, { amount, same }] of found) {
      const mine = paidHere.filter((r) => r.dueOn === dueOn);
      const paid = sum(mine.map((r) => r.amount));
      const early = sum(mine.filter((r) => monthStart(r.paidOn) < monthStart(dueOn)).map((r) => r.amount));
      const settled = lender.kind === "loan" && lender.finished;
      list.push({ lender, dueOn, amount, sameMonth: same, early, paid, left: settled ? 0 : Math.max(0, sum([amount, -paid])) });
    }
  }
  return list.sort((a, b) => a.dueOn.localeCompare(b.dueOn) || a.lender.name.localeCompare(b.lender.name));
}

export function owedTo(lender: Lender, debts: Debts) {
  if (lender.kind !== "loan") return sum(allDues({ ...debts, lenders: [lender] }).map((d) => d.left));
  if (lender.finished) return 0;
  return Math.max(0, sum([lender.owed, ...debts.repayments.filter((r) => r.lenderId === lender.id).map((r) => -r.amount)]));
}
export const owedInAll = (debts: Debts) => sum(debts.lenders.map((l) => owedTo(l, debts)));

/** What the plan sets aside for one repayment. */
const setAside = (d: Due) => Math.max(0, sum([d.amount, -d.sameMonth, -d.early]));
/** What this month's plan must keep for repayments. Paying them does not change it, so each one is counted once. */
export const dueThisMonth = (dues: Due[], date: string) => sum(dues.filter((d) => sameMonth(d.dueOn, date)).map(setAside));

/** How much of a payment made today comes out of the purse, because the plan had not set it aside. */
export function fromPurse(due: Due, amount: number, date: string) {
  if (monthStart(due.dueOn) > monthStart(date)) return amount;
  if (!sameMonth(due.dueOn, date)) return 0; // Late: it was set aside in its own month.
  const alreadyUsed = sum([due.paid, -due.early]);
  return Math.max(0, sum([amount, -Math.max(0, sum([setAside(due), -alreadyUsed]))]));
}

export const nextDue = (dues: Due[], date: string) => dues.find((d) => d.left > 0 && d.dueOn >= date) ?? null;
export const overdue = (dues: Due[], date: string) => dues.filter((d) => d.left > 0 && d.dueOn < date);

/** Savings given up can never be more than the goal itself. */
export const goalLeft = (goal: number, topUps: TopUp[]) => Math.max(0, sum([goal, ...topUps.filter((t) => t.source === "save_less").map((t) => -t.amount)]));

type Plan = { income: number[]; limits: Amounts; goal: number; topUps: TopUp[]; due: number; /** Set aside this month for big costs. */ ahead?: number };
/** Extra money brought in for the plan. Money that covered overspending came in and went straight out, so it is not here. */
export function broughtIn({ goal, topUps }: Pick<Plan, "goal" | "topUps">) {
  const plan = topUps.filter((t) => !t.intoPurse);
  const saved = sum(plan.filter((t) => t.source === "save_less").map((t) => t.amount));
  return sum([Math.min(saved, goal), ...plan.filter((t) => t.source !== "save_less").map((t) => t.amount)]);
}
export const planLeft = (p: Plan) => sum([leftToAllocate(p.income, p.limits, p.goal), broughtIn(p), -p.due, -(p.ahead ?? 0)]);

/** What is typed into a lender's boxes. */
export type LenderDraft = { name: string; statementDay: string; dueDay: string; emi: string; dueOn: string; owed: string };
export const blankLender = (name = ""): LenderDraft => ({ name, statementDay: "", dueDay: "", emi: "", dueOn: "", owed: "" });

/** Turns the boxes into a lender, or says what is missing. */
export function readLender(kind: LenderKind, id: string, d: LenderDraft): Omit<Lender, "finished"> | string {
  const name = d.name.trim();
  if (!name) return kind === "card" ? "Give the card a nickname." : kind === "loan" ? "Give the loan a name." : "Enter who lent it.";
  if (name.replace(/\D/g, "").length >= 12) return "Use a nickname, never the card number.";
  const owed = d.owed.trim() ? readAmount(d.owed) : 0;
  const emi = readAmount(d.emi);
  const base = { id, kind, name, statementDay: null, dueDay: null, emi: null };
  if (owed === null) return "Check the amount owed.";
  if (kind === "card") {
    if (!d.statementDay || !d.dueDay) return "Choose the statement day and the payment day.";
    if (owed > 0 && !d.dueOn) return "Enter when that bill is due.";
    return { ...base, statementDay: Number(d.statementDay), dueDay: Number(d.dueDay), owed, dueOn: owed > 0 ? d.dueOn : null };
  }
  if (kind === "loan" && !emi) return "Enter the EMI.";
  if (!d.dueOn) return kind === "loan" ? "Enter the date of the next EMI." : "Enter the date you agreed to repay.";
  if (owed <= 0 && kind === "person") return "Enter how much you owe.";
  return { ...base, owed, emi: kind === "loan" ? emi : null, dueOn: d.dueOn };
}
