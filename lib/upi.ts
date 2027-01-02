// What a screenshot of a UPI payment list can turn into. Shared by the server and the screens.
import { type NewMove, openAccounts, type Paid } from "./accounts";
import { CATEGORIES, type Category } from "./items";
import { dayMonth, monthStart, rupees, sum } from "./money";
import type { Row } from "./save";
import type { Purchase, Snapshot, Store } from "./store";
import { monthAgo } from "./when";
import { daysUntil } from "./subs";

export type Payment = { label: string; amount: number; /** null when no date could be read. */ date: string | null; kind: "paid" | "received" | "failed"; category: Category };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const WEEK = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const back = (today: string, days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);

/** "Yesterday, 7:45 PM", "24 Dec 2026" or "Dec 24" as a date. A day without a year is the latest one that has been. */
export function readDay(text: unknown, today: string): string | null {
  if (typeof text !== "string") return null;
  const t = text.toLowerCase();
  if (/\btoday\b|\bjust now\b|\b(sec|min|hour|hr)\w*\.? ago\b/.test(t)) return today;
  if (/\byesterday\b/.test(t)) return back(today, 1);
  const ago = t.match(/\b(\d{1,2}) days? ago\b/);
  if (ago) return back(today, Number(ago[1]));
  const make = (y: number | null, m: number, d: number) => {
    const at = (year: number) => { const s = `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`, day = new Date(`${s}T00:00:00Z`); return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(s) ? s : null; };
    if (y !== null) { const s = at(y < 100 ? 2000 + y : y); return s && s <= today ? s : null; }
    const now = Number(today.slice(0, 4)), s = at(now);
    return s && s <= today ? s : at(now - 1);
  };
  let m = t.match(/\b(\d{4})-(\d\d)-(\d\d)\b/);
  if (m) return make(Number(m[1]), Number(m[2]), Number(m[3]));
  m = t.match(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d\d)\b/); // India writes the day first.
  if (m) return make(Number(m[3]), Number(m[2]), Number(m[1]));
  const names = `(${MONTHS.join("|")})[a-z]*`, year = "(?:,?\\s*'?(\\d{4}))?";
  m = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+${names}\\.?${year}\\b`));
  if (m) return make(m[3] ? Number(m[3]) : null, MONTHS.indexOf(m[2]) + 1, Number(m[1]));
  m = t.match(new RegExp(`\\b${names}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b${year}`));
  if (m) return make(m[3] ? Number(m[3]) : null, MONTHS.indexOf(m[1]) + 1, Number(m[2]));
  m = t.match(new RegExp(`\\b(${WEEK.join("|")})(?:day|sday|nesday|rsday|urday)?\\b`));
  if (m) return back(today, (new Date(`${today}T00:00:00Z`).getUTCDay() - WEEK.indexOf(m[1]) + 7) % 7);
  return null;
}

/** A name to show. Phone, account and card numbers are never kept, and "ravi@okbank" becomes "ravi". */
function nameOf(value: unknown): string {
  if (typeof value !== "string") return "";
  const safe = value.replace(/@\S+/g, "").replace(/\+?[\dx*•][\dx*•\s-]{5,}[\dx*•]/gi, "");
  // "BLUE BASKET PRIVAT..." was cut by the app it came from. Every company has those last words, so they say nothing.
  const short = safe.replace(/\s*(\.{2,}|…)\s*$/, " …").replace(/\s+-\s+automatic payment\s*$/i, "").replace(/\s+(p|pr|pri|priv|priva|privat|private|pvt)\b\.?(\s+(l|li|lim|limi|limit|limite|limited|ltd)\b\.?)?(?=\s*…?\s*$)/i, (m, word: string) => (word.length > 2 || /…\s*$/.test(safe.replace(/\.{2,}\s*$/, "…")) ? "" : m));
  // SHOUTED words are written normally. Short ones and ones without a vowel, such as KFC or IRCTC, are likely initials.
  return short.replace(/…/g, "").replace(/\b(?!ICICI\b)[A-Z]{4,}\b/g, (w) => (/[AEIOUY]/.test(w.slice(1)) ? w[0] + w.slice(1).toLowerCase() : w)).replace(/\s+/g, " ").trim().slice(0, 60);
}

const MOST = 60;
/** Trusts nothing in the reply. null means it was not a list we could read. */
export function readPayments(raw: unknown, today: string): Payment[] | null {
  const list = (raw as { payments?: unknown } | null)?.payments;
  if (!Array.isArray(list)) return null;
  const out: Payment[] = [];
  for (const entry of list.slice(0, MOST)) {
    if (!entry || typeof entry !== "object") continue;
    const p = entry as Record<string, unknown>;
    const amount = typeof p.amount === "number" ? Math.round(Math.abs(p.amount) * 100) / 100 : NaN;
    if (!(amount > 0 && amount <= 1_00_00_000)) continue;
    out.push({ label: nameOf(p.name) || "UPI payment", amount, date: readDay(p.date, today), kind: p.kind === "received" || p.kind === "failed" ? p.kind : "paid", category: CATEGORIES.find((c) => c === p.category) ?? "bills_other" });
  }
  return out.length ? out : null;
}

/** Why a payment starts without a tick. */
export type Why = "added" | "card" | "self" | "unsure" | "month";
export const WHY: Record<Why, string> = { added: "Already added", card: "Card bill, so it may be counted already", self: "Between your own accounts", unsure: "No date seen, so check it", month: "From last month. Tick it to add" };
export type Found = { id: string; label: string; amount: number; category: Category; date: string; why: Why | null; on: boolean; /** Only when it was paid another way than the rest. */ paid?: Paid };
/** Money that came in. The person says which account it went to. */
export type Received = { id: string; label: string; amount: number; date: string; why: Why | null; on: boolean; accountId: string | null; /** A salary in the plan with the same amount, not received yet. */ income: { id: string; label: string } | null };
export type Sorted = { list: Found[]; money: Received[]; failed: number; received: number; older: number };

const inLabel = (p: { label: string; date: string }) => `${p.label.slice(0, 50)}, ${dayMonth(p.date)}`;
type Known = Pick<Snapshot, "purchases" | "date" | "accounts" | "moves" | "income">;
function sortReceived(all: Payment[], snap: Known, id: () => string): Received[] {
  const open = openAccounts(snap.accounts), left = snap.moves.filter((m) => m.kind === "in" || m.kind === "income");
  const due = snap.income.filter((i) => !snap.moves.some((m) => m.incomeId === i.id));
  return all.map((p) => {
    const date = p.date ?? snap.date;
    // The database dates every entry on the day it was added, so the day it came in is kept in its name.
    let at = left.findIndex((m) => m.amount === p.amount && m.label === inLabel({ ...p, date }));
    if (at < 0) at = left.findIndex((m) => m.amount === p.amount && Math.abs(daysUntil(m.date, date)) <= 1);
    if (at >= 0) left.splice(at, 1);
    const why: Why | null = at >= 0 ? "added" : /\bself\b/i.test(p.label) ? "self" : p.date ? null : "unsure";
    const pay = why ? -1 : due.findIndex((i) => i.amount === p.amount), income = pay < 0 ? null : due.splice(pay, 1)[0];
    return { id: id(), label: p.label, amount: p.amount, date, why, on: why === null, accountId: open.length === 1 ? open[0].id : null, income: income && { id: income.id, label: income.label } };
  });
}
/** The balance entered for an account already has everything from before that day. */
export const inBalance = (r: Received, snap: Pick<Snapshot, "accounts">) => r.date < (snap.accounts.find((a) => a.id === r.accountId)?.openedOn ?? "");
export const movesOf = (money: Received[], snap: Pick<Snapshot, "accounts">): NewMove[] =>
  money.filter((r) => r.on && r.accountId && !inBalance(r, snap)).map((r) => ({ id: r.id, kind: r.income ? "income" : "in", accountId: r.accountId!, toAccountId: null, amount: r.amount, label: inLabel(r), incomeId: r.income?.id ?? null }));
/** Each entry keeps its id, so trying again after a dropped connection adds nothing twice. */
export async function saveMoves(store: Store, moves: NewMove[]) { for (const m of moves) await store.addMove(m); }
export function receivedText(moves: NewMove[], snap: Pick<Snapshot, "accounts">): string {
  const ids = [...new Set(moves.map((m) => m.accountId))];
  return ids.length ? `Received: ${ids.map((a) => `${rupees(sum(moves.filter((m) => m.accountId === a).map((m) => m.amount)))} in ${snap.accounts.find((x) => x.id === a)?.name}`).join(", ")}.` : "";
}

/** Leaves out anything before last month, and unticks what seems to be in the wallet already. `earlier` is last month's purchases. In the first week, last month is still being finished, so its payments start ticked. */
export function sortPayments(all: Payment[], snap: Known, earlier: Purchase[] = [], id: () => string = () => crypto.randomUUID()): Sorted {
  const paid = all.filter((p) => p.kind === "paid"), start = monthStart(snap.date);
  // Without an account to put it in, money received has nowhere to go. A Member is never shown the accounts.
  const came = all.filter((p) => p.kind === "received"), follow = openAccounts(snap.accounts).length > 0;
  const recent = follow ? came.filter((p) => (p.date ?? snap.date) >= start) : [];
  const now = paid.map((p) => ({ ...p, date: p.date ?? snap.date, unsure: !p.date })).filter((p) => p.date >= monthAgo(snap.date));
  const left = [...snap.purchases, ...earlier], finishing = Number(snap.date.slice(8)) <= 7;
  const list = now.map((p): Found => {
    // The same amount within a day. Each purchase answers for one payment, so two teas at ₹40 stay two.
    const at = left.map((b, i) => ({ i, gap: Math.abs(daysUntil(b.date, p.date)), same: b.amount === p.amount })).filter((x) => x.same && x.gap <= 1).sort((a, b) => a.gap - b.gap)[0];
    if (at) left.splice(at.i, 1);
    const why: Why | null = at ? "added" : /credit card|card bill|\bcred\b/i.test(p.label) ? "card" : /\bself\b/i.test(p.label) ? "self" : p.unsure ? "unsure" : p.date < start && !finishing ? "month" : null;
    return { id: id(), label: p.label, amount: p.amount, category: p.category, date: p.date, why, on: why === null };
  });
  return { list, money: sortReceived(recent, snap, id), failed: all.filter((p) => p.kind === "failed").length, received: follow ? 0 : came.length, older: paid.length - now.length + (follow ? came.length - recent.length : 0) };
}

/** "Left out: 1 failed, 2 received." or nothing. */
export function leftOut({ failed, received, older }: Pick<Sorted, "failed" | "received" | "older">): string {
  const parts = [failed && `${failed} that failed`, received && `${received} you received`, older && `${older} from an earlier month`].filter(Boolean);
  return parts.length ? `Left out: ${parts.join(", ")}.` : "";
}

export const rowsOf = (list: Found[], paid: Row["paid"]): Row[] =>
  list.filter((f) => f.on).map((f) => ({ id: f.id, item: { kind: "purchase", label: f.label, amount: f.amount, category: f.category, feeling: null }, paid: f.paid ?? paid, date: f.date }));
