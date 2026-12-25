// Bank accounts. A balance is always worked out from the opening amount and what happened since, never stored.
import { readAmount, sum } from "./money";

export type Account = {
  id: string; bank: string; /** What the family calls it. */ name: string;
  opening: number; /** The day the opening balance was true. */ openedOn: string;
  balance: number; closed: boolean;
};
export const MOVE_KINDS = ["income", "in", "out", "transfer", "correct"] as const;
export type MoveKind = (typeof MOVE_KINDS)[number];
/** Money that moved without being a purchase or a repayment. Only a correction can be below zero. */
export type Move = { id: string; kind: MoveKind; accountId: string; toAccountId: string | null; amount: number; label: string; incomeId: string | null; date: string };
export type NewMove = Omit<Move, "date">;
/** Where a purchase was paid from. Neither means cash. */
export type Paid = { lenderId: string | null; accountId: string | null };

/** Paid from the main account unless something else was said. The main account is always first. */
export const openAccounts = (accounts: Account[]) => accounts.filter((a) => !a.closed);
export const mainAccount = (accounts: Account[]): string | null => openAccounts(accounts)[0]?.id ?? null;

type Spent = { id: string; accountId?: string | null; amount: number; label?: string };
type History = { purchases: (Spent & { date: string })[]; repayments: (Spent & { paidOn: string; lenderId?: string })[]; moves: Move[] };

/** What one move does to one account. */
export const effectOn = (m: Move, accountId: string) =>
  m.toAccountId === accountId ? m.amount : m.accountId !== accountId ? 0 : m.kind === "out" || m.kind === "transfer" ? -m.amount : m.amount;

/** The database does the same sum. Anything dated before the opening balance is already in it. */
export function balanceOf(a: Pick<Account, "id" | "opening" | "openedOn">, h: History) {
  return sum([
    a.opening,
    ...h.moves.map((m) => effectOn(m, a.id)),
    ...h.purchases.filter((p) => p.accountId === a.id && p.date >= a.openedOn).map((p) => -p.amount),
    ...h.repayments.filter((r) => r.accountId === a.id && r.paidOn >= a.openedOn).map((r) => -r.amount),
  ]);
}

/** Turns the boxes into an account, or says what is missing. */
export function readAccount(bank: string, name: string, balance: string): { bank: string; name: string; opening: number } | string {
  const b = bank.trim(), n = name.trim() || b;
  if (!b) return "Enter the bank's name.";
  if ([b, n].some((x) => x.replace(/\D/g, "").length >= 8)) return "Use a name, never the account number.";
  const minus = /^\s*[-−]/.test(balance);
  const amount = readAmount(balance.replace(/^\s*[-−]/, ""));
  if (amount === null) return "Enter how much is in it now. 0 is fine.";
  return { bank: b, name: n, opening: minus ? -amount : amount };
}

const words = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()} `;
/** Bank names that are everyday words need the word "bank" after them, or "Indian food" would pick Indian Bank. */
const EVERYDAY = new Set(["indian", "union", "central", "state", "city", "federal", "national", "the", "my", "account", "savings", "salary", "food", "house", "home", "cash"]);

/** The one account a sentence names. null when it names none, or could mean more than one. */
export function namedAccount(sentence: string, accounts: Account[]): Account | null {
  const said = words(sentence);
  // Tamil and Hindi endings are written right after the name: "HDFC-la", "HDFCல".
  const has = (text: string) => { const t = words(text).trimEnd(); return t.length > 3 && (said.includes(`${t} `) || (/[a-z0-9]$/.test(t) && new RegExp(`${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^a-z0-9]`, "u").test(said))); };
  const byName = accounts.filter((a) => !EVERYDAY.has(a.name.toLowerCase()) && a.name !== a.bank && has(a.name));
  if (byName.length) return byName.length === 1 ? byName[0] : null;
  const byBank = accounts.filter((a) => {
    const short = a.bank.toLowerCase().replace(/\bbank\b/g, "").trim();
    return has(a.bank) && !EVERYDAY.has(a.bank.toLowerCase()) || (short.length > 1 && !EVERYDAY.has(short) && has(short));
  });
  return byBank.length === 1 ? byBank[0] : null;
}
export const saysCash = (sentence: string) => /\bcash\b|கேஷ்|ரொக்க|नकद|कैश/i.test(sentence);
