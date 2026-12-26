// What a screenshot of a UPI payment list can turn into. Shared by the server and the screens.
import { CATEGORIES, type Category } from "./items";
import { monthStart } from "./money";
import type { Row } from "./save";
import type { Snapshot } from "./store";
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
const nameOf = (value: unknown) => (typeof value !== "string" ? "" : value.replace(/@\S+/g, "").replace(/\+?[\dx*•][\dx*•\s-]{5,}[\dx*•]/gi, "").replace(/\s+/g, " ").trim().slice(0, 60));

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
export type Why = "added" | "card" | "self";
export const WHY: Record<Why, string> = { added: "Already added", card: "Card bill, so it may be counted already", self: "To your own account" };
export type Found = { id: string; label: string; amount: number; category: Category; date: string; why: Why | null; on: boolean };
export type Sorted = { list: Found[]; failed: number; received: number; older: number };

/** Leaves out what was not spent this month, and unticks what seems to be in the wallet already. */
export function sortPayments(all: Payment[], snap: Pick<Snapshot, "purchases" | "date">, id: () => string = () => crypto.randomUUID()): Sorted {
  const paid = all.filter((p) => p.kind === "paid"), start = monthStart(snap.date);
  const now = paid.map((p) => ({ ...p, date: p.date ?? snap.date })).filter((p) => p.date >= start);
  const left = [...snap.purchases];
  const list = now.map((p): Found => {
    // The same amount within a day. Each purchase answers for one payment, so two teas at ₹40 stay two.
    const at = left.map((b, i) => ({ i, gap: Math.abs(daysUntil(b.date, p.date)), same: b.amount === p.amount })).filter((x) => x.same && x.gap <= 1).sort((a, b) => a.gap - b.gap)[0];
    if (at) left.splice(at.i, 1);
    const why: Why | null = at ? "added" : /credit card|card bill|\bcred\b/i.test(p.label) ? "card" : /\bself\b/i.test(p.label) ? "self" : null;
    return { id: id(), label: p.label, amount: p.amount, category: p.category, date: p.date, why, on: why === null };
  });
  return { list, failed: all.filter((p) => p.kind === "failed").length, received: all.filter((p) => p.kind === "received").length, older: paid.length - now.length };
}

/** "Left out: 1 failed, 2 received." or nothing. */
export function leftOut({ failed, received, older }: Pick<Sorted, "failed" | "received" | "older">): string {
  const parts = [failed && `${failed} that failed`, received && `${received} you received`, older && `${older} from an earlier month`].filter(Boolean);
  return parts.length ? `Left out: ${parts.join(", ")}.` : "";
}

export const rowsOf = (list: Found[], paid: Row["paid"]): Row[] =>
  list.filter((f) => f.on).map((f) => ({ id: f.id, item: { kind: "purchase", label: f.label, amount: f.amount, category: f.category, feeling: null }, paid, date: f.date }));
