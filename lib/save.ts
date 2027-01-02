import { mainAccount, namedAccount, openAccounts, type Paid, saysCash } from "./accounts";
import { CATEGORIES, CATEGORY_NAMES, type Item } from "./items";
import { forget } from "./kept";
import { type Amounts, rupees, sum, total } from "./money";
import type { Purchase, Snapshot, Store } from "./store";
import { settleSame } from "./topay";
import { badDay } from "./when";

export type Row = { id: string; item: Item; /** Who a request is for, when they have no phone. */ forName?: string; /** The card or bank account it was paid with. */ paid?: Paid; /** The day it was bought. Left out, it is today. */ date?: string };

/** Why the cards cannot be saved yet, or null when they can. */
export function blocker(rows: Row[], snap: Snapshot): string | null {
  if (rows.some((r) => r.item.amount === null)) return "Fill in the missing amount first.";
  if (snap.me.role !== "head" && rows.some((r) => r.item.kind === "budget")) return "Only the head can change the plan. Remove the budget card.";
  return rows.map((r) => (r.item.kind === "purchase" && r.date ? badDay(r.date, snap.date) : null)).find(Boolean) ?? null;
}

/** Cards this person can say they paid with. */
export const cardsOf = (snap: Snapshot) => (snap.me.role === "member" ? [] : snap.lenders.filter((l) => l.kind === "card" && !l.finished));
/** "Paid by credit card" picks the card when there is only one to pick. */
export function spokenCard(sentence: string, snap: Snapshot): string | null {
  const cards = cardsOf(snap);
  return cards.length === 1 && saysCard(sentence) ? cards[0].id : null;
}
/** What a sentence says it was paid with: a card, cash, a named account, or else the main account. */
export function spokenPaid(sentence: string, snap: Snapshot): { paid: Paid; /** It was said, so show it plainly. */ said: boolean } {
  const lenderId = spokenCard(sentence, snap);
  if (lenderId) return { paid: { lenderId, accountId: null }, said: true };
  if (saysCash(sentence)) return { paid: { lenderId: null, accountId: null }, said: true };
  const named = namedAccount(sentence, openAccounts(snap.accounts));
  return { paid: { lenderId: null, accountId: named?.id ?? mainAccount(snap.accounts) }, said: named !== null || saysCard(sentence) };
}
/** "I want a watch for 4,000. Do we have the budget?" The AI often hears only the wish. These words are always a question about the money. */
const MONEY = "(?:budget|money|enough|funds|balance|afford)";
const CHECKS = [
  new RegExp(`\\b(?:do|will|would) (?:i|we)\\b[^.?!]*\\b${MONEY}\\b`, "i"),
  new RegExp(`\\b(?:check|see|know|tell me|find out)\\b[^.?!]*\\b(?:if|whether)\\b[^.?!]*\\b(?:${MONEY}|fits?|can (?:i|we))\\b`, "i"),
  new RegExp(`\\bwhether\\b[^.?!]*\\b${MONEY}\\b`, "i"),
  new RegExp(`\\b(?:is|are) there\\b[^.?!]*\\b${MONEY}\\b`, "i"),
  /\b(?:will|would|does|do|can|is) (?:it|this|that|a|an|the|they)\b[^.?!]*\b(?:fit|within|(?:in|over) (?:my|our|the) budget)\b/i,
  /\b(?:have|got) (?:enough|(?:the |any )?(?:budget|money))\b[^.?!]*\?/i,
  /\bcan (?:i|we) afford\b|\bhow much (?:will|would|money will|money would)\b[^.?!]*\b(?:left|remain)/i,
  /\b(?:budget|panam|kaasu)(?:-?la)?\s+(?:iru(?:k|kk)(?:a+|udha+)|po(?:d|dh|th)uma+|undaa?)\b|\bbudget (?:hai|mein hai) kya\b|\bkya\b.*\bbudget (?:mein )?hai\b/i,
  /(?:பட்ஜெட்|budget|பணம்|காசு)\S*\s+(?:\S+\s+)?(?:இருக்கா|இருக்குதா|உண்டா|போதுமா|பத்துமா)/iu,
  /(?:बजट|budget).{0,12}(?:है क्या|हैं क्या|है या नहीं|आएगा क्या)|क्या.{0,25}(?:बजट|budget)/iu,
  /(?:బడ్జెట్|budget|డబ్బు|డబ్బులు)\S*\s+(?:\S+\s+)?(?:ఉందా|ఉన్నాయా|సరిపోతుందా|సరిపోతాయా)/iu,
  /(?:ಬಜೆಟ್|budget|ದುಡ್ಡು|ಹಣ)\S*\s+(?:\S+\s+)?(?:ಇದೆಯಾ|ಇದ್ಯಾ|ಇದೆಯೇ|ಸಾಕಾ|ಸಾಕಾಗುತ್ತಾ)/iu,
  /(?:ബജറ്റ്|ബഡ്ജറ്റ്|ബജറ്റിൽ|budget|പണം|പൈസ|കാശ്)\S*\s+(?:\S+\s+)?(?:ഉണ്ടോ|മതിയോ|മതിയാകുമോ|തികയുമോ|ഒതുങ്ങുമോ)/iu,
];
/** Asking a person for money, or saying what was bought, is not a question for the wallet. */
const GIVE = /\b(?:give|lend|send) (?:me|us)\b|\bcan (?:i|we) (?:please )?(?:have|get)\b/i;
const WISH = /\b(?:want|wants|like|plan|planning|going|hoping|thinking|wish)\b[^.?!]*\b(?:to|of|on)\b|\bif (?:i|we) (?:buy|spend|get|take|order)\b/i;
export const asksMoney = (sentence: string) => !GIVE.test(sentence) && CHECKS.some((c) => c.test(sentence));
/** The head has nobody to ask, so their "Can I buy…?" or "Is it ok?" is a question about the money, not a request. */
const HEAD_ASKS = /^\s*can i (?:buy|get|spend|afford)\b|\bis (?:it|that|this) (?:ok|okay|fine|all ?right)\b|\b(?:ok|okay) (?:va|na|vaa)\b|ஓகேவா|சரியா\s*\??$|ठीक है क्या/iu;
export function ownKind(kind: Item["kind"], sentence: string, role: Snapshot["me"]["role"]): Item["kind"] {
  if (kind === "purchase") return WISH.test(sentence) && asksMoney(sentence) ? "ask" : kind;
  if (kind === "request" && role === "head" && HEAD_ASKS.test(sentence)) return "ask";
  return kind !== "ask" && asksMoney(sentence) ? "ask" : kind;
}
export const saysCard = (sentence: string) => /credit\s*card|(கிரெடிட்|க்ரெடிட்|கிரடிட்|க்ரடிட்)\s*கார்ட|क्रेडिट\s*कार्ड/i.test(sentence);

/** Saves confirmed cards. A budget for bills becomes a named bill, so its basket stays the total of its lines. */
export async function saveRows(store: Store, rows: Row[], snap: Snapshot, said: string | null = null): Promise<Purchase[]> {
  const bought: Purchase[] = rows
    .filter((r) => r.item.kind === "purchase" || r.item.kind === "ask")
    .map(({ id, item, paid, date }) => ({ id, userId: snap.me.id, label: item.label, amount: item.amount!, category: item.category, feeling: item.feeling, date: (item.kind === "purchase" && date) || snap.date, billId: null, lenderId: paid?.lenderId ?? null, nextStatement: false, accountId: paid ? paid.accountId : mainAccount(snap.accounts) }));
  await store.addPurchases(bought);
  await forget(store, bought, snap); // It was bought after all.
  await settleSame(store, bought, snap);
  // The sentence is shared only when the whole of it is this one request.
  await store.addRequests(rows.filter((r) => r.item.kind === "request").map(({ id, item, forName }) => ({
    id, label: item.label, amount: item.amount!, category: item.category, forName: forName?.trim() || null, said: rows.length === 1 ? said : null,
  })));
  for (const { item } of rows.filter((r) => r.item.kind === "budget")) {
    if (item.category !== "bills_other") await store.setBudget(item.category, item.amount!);
    else {
      const label = item.label || "Other";
      const same = snap.bills.find((b) => b.label.toLowerCase() === label.toLowerCase());
      if (same) await store.editBill(same.id, { label: same.label, amount: item.amount! });
      else await store.addBill(label, item.amount!);
    }
  }
  return bought;
}

/** Said before "Add": the baskets these purchases would take over their budget. Purchases in one basket count together. */
export function overBudget(rows: Row[], limits: Amounts, spent: Amounts): string[] {
  if (total(limits) <= 0) return []; // Nothing is planned yet, so nothing can go over.
  return CATEGORIES.flatMap((c) => {
    const adding = sum(rows.filter((r) => r.item.kind === "purchase" && r.item.category === c).map((r) => r.item.amount ?? 0));
    const over = sum([spent[c], adding, -limits[c]]);
    if (adding <= 0 || over <= 0) return [];
    return spent[c] > limits[c] ? `${CATEGORY_NAMES[c]} is already over its budget. This makes it ${rupees(over)} over.` : `This takes ${CATEGORY_NAMES[c]} ${rupees(over)} over its budget.`;
  });
}
