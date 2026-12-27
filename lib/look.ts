// Questions about the family's own money, such as "How much is left for food?".
// Sarvam says which question it is. The numbers come from here, never from the AI.
import { goalLeft } from "./borrow";
import { cardDues, fitsNow } from "./cardbill";
import { CATEGORIES, type Category } from "./items";
import { monthStart, sum } from "./money";
import { monthBefore } from "./report";
import type { Lang, Look } from "./say";
import { leftInPlan, purseOf } from "./snap";
import type { Purchase, Snapshot } from "./store";

export const ASKS = ["left", "spent", "today", "saving", "card"] as const;
export type Question = { ask: (typeof ASKS)[number]; /** null means all the baskets together. */ category: Category | null; lastMonth: boolean; /** "How much did I spend", not the family. */ mine: boolean };
/** "other" is a question about money that the app has no answer for. */
export type Asked = Question | "other";

/** Reads the AI's answer. null means the sentence was not a question about the family's money. */
export function readQuestion(raw: unknown): Asked | null {
  if (!raw || typeof raw !== "object") throw new Error("The reply was not a question");
  const { question, basket, when, who } = raw as Record<string, unknown>;
  if (question === "none") return null;
  if (question === "other") return "other";
  const ask = ASKS.find((a) => a === question);
  if (!ask) throw new Error("The reply was not a question");
  if (ask === "card") return who === "other" ? "other" : { ask, category: null, lastMonth: false, mine: false };
  const category = CATEGORIES.find((c) => c === basket) ?? null;
  if (who === "other" || (ask !== "today" && when === "other") || ((ask === "left" || ask === "spent") && !category && basket !== "all")) return "other"; // Never answer a different question from the one that was asked.
  const lastMonth = when === "last_month";
  if (lastMonth && ask !== "spent") return "other";
  return { ask, category: ask === "left" || ask === "spent" ? category : null, lastMonth, mine: ask === "spent" && who === "me" };
}

const ASKING = /\?|\bcan (?:i|we)\b|mudiyum|முடியும|sakt[aei]|सकत|\b(?:how|what|which|who|when|where|why|ev+a?lavu|ev+a?lo|enna|yaar|kitn[aei]|kya|kaun|kab|entha|eshtu|ethra|evaru)\b|எவ்வள|எத்தன|என்ன|யார்|எப்ப|कितन|क्या|कौन|कब|कैसे|ఎంత|ఏమి|ఏం|ఎవరు|ಎಷ್ಟು|ಏನು|ಯಾರು|എത്ര|എന്ത|ആര്/i;
/** "School fees kattiten" says something was paid. Only a sentence that sounds like a question may be answered as one. */
export const soundsLikeAsking = (sentence: string) => ASKING.test(sentence);

/** What is still set aside for savings. Overspending eats into it once the unplanned money is used up. */
export function savingNow(snap: Snapshot) {
  const goal = goalLeft(snap.savingsGoal, snap.topUps);
  const short = Math.min(0, sum([leftInPlan(snap), Math.min(0, purseOf(snap).left)]));
  return { goal, kept: Math.max(0, sum([goal, short])) };
}

/** `earlier` holds last month's purchases, and is needed only for a question about last month. */
export function lookUp(q: Question, snap: Snapshot, earlier: Purchase[] = []): Look {
  const look = (rest: Partial<Look>): Look => ({ type: "look", ask: q.ask, category: q.category, month: null, own: false, amount: 0, left: null, ...rest });
  const purse = purseOf(snap);
  const c = q.category;
  if (q.ask === "card") { // The next bill. What fits now, and what would stay unpaid.
    const due = cardDues(snap)[0], fits = due ? fitsNow(due, snap) : 0;
    return look({ amount: fits, left: due ? sum([due.left, -fits]) : 0 });
  }
  if (q.ask === "saving") return look({ amount: savingNow(snap).kept });
  if (q.ask === "today") return look({ amount: purse.safePerDay });
  if (q.ask === "left") return look({ amount: c ? purse.basketLeft[c] : purse.left });
  const total = (list: Purchase[]) => sum(list.filter((p) => !c || p.category === c).map((p) => p.amount));
  const own = q.mine || (q.lastMonth && snap.me.role === "member"); // A Member can see only their own purchases.
  const mine = (list: Purchase[]) => (own ? list.filter((p) => p.userId === snap.me.id) : list);
  if (q.lastMonth) return look({ month: Number(monthBefore(monthStart(snap.date)).slice(5, 7)), own, amount: total(mine(earlier)) });
  if (own) return look({ own, amount: total(mine(snap.purchases)) });
  const spent = c ? snap.spent[c] : sum(CATEGORIES.map((x) => snap.spent[x]));
  const limit = c ? snap.limits[c] : sum(CATEGORIES.map((x) => snap.limits[x]));
  return look({ amount: spent, left: limit > 0 ? sum([limit, -spent]) : null });
}

const SCRIPTS: [RegExp, Lang][] = [[/[\u0B80-\u0BFF]/g, "ta"], [/[\u0900-\u0963\u0966-\u097F]/g, "hi"], [/[\u0C00-\u0C7F]/g, "te"], [/[\u0C80-\u0CFF]/g, "kn"], [/[\u0D00-\u0D7F]/g, "ml"]];
const TYPED: [RegExp, Lang][] = [
  [/\b(?:vaa?ngala+ma|vaa?nga|vaanginen|mudiyuma|pannala+ma|evv?alavu|ev(?:v)?lo|irukku?|venum|vendum|enakku|selavu|selav|saapa+du|maasam|masam|indha|rooba|rubai|micham)\b/i, "ta"],
  [/\b(?:kya|kitn[aei]|loon|lun|bach[aei]|kharch[a]?|kharcha|chahiye|mujhe|hum|hai|hain|sakte|mahine|rupaye|liya|karun|khane|paisa|paise)\b/i, "hi"],
  [/\b(?:can|could|should|shall|how|much|what|is|are|did|do|does|the|left|spent|bought|paid|buy|afford|need|want|for|have)\b/i, "en"],
];
/** The language someone typed in. null when it could be any, such as "Auto 120". */
export function typedLang(text: string): Lang | null {
  const counts = SCRIPTS.map(([script, lang]) => ({ lang, n: text.match(script)?.length ?? 0 })).sort((a, b) => b.n - a.n);
  if (counts[0].n) return counts[0].lang;
  return TYPED.find(([words]) => words.test(text))?.[1] ?? null;
}
