// One month looked back on. Plain sums only: it never advises.
import { CATEGORIES, CATEGORY_NAMES, type Category, type Feeling } from "./items";
import { type Amounts, monthStart, sum } from "./money";
import type { ReportSay } from "./say";
import type { Member, Purchase } from "./store";

/** What the store brings for one month. */
export type MonthData = {
  purchases: Purchase[];
  /** The month before it. */
  before: Purchase[];
  /** Today's plan plus the requests accepted in that month. Older plans are not kept. */
  limits: Amounts;
  /** The date of the very first purchase, or null. */
  first: string | null;
};
export type MoodRow = { feeling: Feeling; count: number; amount: number; /** Only when one basket holds more than half. */ mostly: Category | null };
export type Report = {
  soFar: boolean;
  /** A Member's report holds only their own purchases, so it has no budget. */
  budget: number | null;
  total: number;
  /** Compared with the month before, or with the same days of it while this month is still going. null: nothing to compare with. */
  change: number | null;
  baskets: { category: Category; spent: number; limit: number; change: number | null }[];
  moods: MoodRow[];
  biggest: Purchase[];
  topDay: { weekday: number; amount: number } | null;
  byCard: number;
  say: ReportSay;
};

export function monthBefore(date: string) {
  const [y, m] = date.split("-").map(Number);
  return m === 1 ? `${y - 1}-12-01` : `${y}-${String(m - 1).padStart(2, "0")}-01`;
}

const amounts = (list: Purchase[]) => sum(list.map((p) => p.amount));
const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** Moods belong to the person who felt them. Nobody else in the family is shown them. */
export const ownMoods = <T extends Pick<Purchase, "userId" | "feeling">>(list: T[], me: string): T[] => list.map((p) => (p.userId === me ? p : { ...p, feeling: null }));

export function moodsOf(purchases: Purchase[], me: string): MoodRow[] {
  const groups = new Map<Feeling, Purchase[]>();
  for (const p of purchases) if (p.userId === me && p.feeling) groups.set(p.feeling, [...(groups.get(p.feeling) ?? []), p]);
  return [...groups].map(([feeling, list]) => {
    const amount = amounts(list);
    const mostly = CATEGORIES.find((c) => amounts(list.filter((p) => p.category === c)) * 2 > amount) ?? null;
    return { feeling, count: list.length, amount, mostly };
  }).sort((a, b) => b.amount - a.amount);
}

export function reportOf(data: MonthData, me: Member, month: string, date: string): Report {
  const soFar = month === monthStart(date);
  const family = me.role !== "member";
  const mine = (list: Purchase[]) => (family ? list : list.filter((p) => p.userId === me.id));
  const now = mine(data.purchases);
  const earlier = mine(data.before);
  const before = soFar ? earlier.filter((p) => p.date.slice(8) <= date.slice(8)) : earlier;
  const compare = earlier.length > 0;

  const baskets = CATEGORIES.map((category) => {
    const spent = amounts(now.filter((p) => p.category === category));
    return { category, spent, limit: data.limits[category], change: compare ? sum([spent, -amounts(before.filter((p) => p.category === category))]) : null };
  });
  const total = amounts(now);
  const budget = family ? sum(Object.values(data.limits)) : null;

  // Rent would top every list, so bills stay out of these three.
  const everyday = now.filter((p) => p.category !== "bills_other");
  const days = [0, 1, 2, 3, 4, 5, 6].map((d) => ({ weekday: d, amount: amounts(everyday.filter((p) => weekday(p.date) === d)) }));
  const moved = baskets.filter((b) => b.category !== "bills_other").reduce((a, b) => (Math.abs(b.change ?? 0) > Math.abs(a.change ?? 0) ? b : a));
  return {
    soFar, budget, total, baskets,
    change: compare ? sum([total, -amounts(before)]) : null,
    moods: moodsOf(now, me.id),
    biggest: [...everyday].sort((a, b) => b.amount - a.amount).slice(0, 3),
    topDay: everyday.length < 5 ? null : days.reduce((a, b) => (b.amount > a.amount ? b : a)),
    byCard: family ? amounts(now.filter((p) => p.lenderId)) : 0,
    say: {
      type: "report", month: Number(month.slice(5, 7)), soFar, own: !family, spent: total,
      left: budget ? sum([budget, -total]) : null,
      change: moved.change ? { category: moved.category, amount: moved.change } : null,
    },
  };
}

/** Text that starts like a formula would be run by a spreadsheet, so it gets a quote mark in front. */
const cell = (v: string | number) => {
  const text = typeof v === "number" ? String(v) : /^\s*[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
};

type Names = { who: (p: Purchase) => string; /** null for a Member, who does not see cards or accounts. */ paidWith: ((p: Purchase) => string) | null };
export function csvOf(purchases: Purchase[], names: Names, me: string, withMoods: boolean): string {
  const { paidWith } = names;
  const rows: (string | number)[][] = [["Date", "What", "Basket", "Amount (₹)", "Who", ...(paidWith ? ["Paid with"] : []), ...(withMoods ? ["My mood"] : [])]];
  for (const p of [...purchases].sort((a, b) => a.date.localeCompare(b.date))) {
    rows.push([p.date, p.label, CATEGORY_NAMES[p.category], p.amount, names.who(p), ...(paidWith ? [paidWith(p)] : []), ...(withMoods ? [p.userId === me ? (p.feeling ?? "") : ""] : [])]);
  }
  // The mark at the start tells Excel the file holds Indian scripts.
  return `\uFEFF${rows.map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
