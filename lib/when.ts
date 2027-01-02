// The day something was bought. People often add it a day late, so it need not be today. No AI here.
import type { Kind } from "./items";
import { monthName, monthStart } from "./money";
import type { Row } from "./save";
import { readDay } from "./upi";

const back = (today: string, days: number) => new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
/** The first day of the month before this date. */
export const monthAgo = (date: string) => monthStart(back(monthStart(date), 1));
/** As far back as a purchase can be added. */
export const earliest = (today: string) => `${Number(today.slice(0, 4)) - 1}${today.slice(4, 7)}-01`;
export const isPast = (date: string | undefined, today: string) => !!date && date < monthStart(today);

// Hindi "kal" can also mean tomorrow, but this is used only for money already spent.
const YESTERDAY = /\byesterday\b|\bnet(?:h|t|r)+[ui]\b|\binnale\b|\bninne\b|\bkal\b|நேத்து|நேற்று|நேத்தி|(?<![\p{L}\p{M}])कल(?![\p{L}\p{M}])|నిన్న|ನಿನ್ನೆ|ഇന്നലെ/iu;
const TWO_DAYS = /\bday before yesterday\b|\bparson?\b|முந்தாநாள்|முந்தாநேத்து|परसों|మొన్న|ಮೊನ್ನೆ|മിനിഞ്ഞാന്ന്/iu;
const LAST_MONTH = /\blast month\b|\bpo[nr]a (?:maa?sam|maadham)\b|\bpichh?le mahin[ea]\b|(?:போன|கடந்த|சென்ற) (?:மாச|மாத)|पिछले मह[ीि]ने|(?:పోయిన|గత|కిందటి) నెల|(?:ಕಳೆದ|ಹೋದ) ತಿಂಗಳ|കഴിഞ്ഞ മാസ/iu;
const MONTH = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*";
const NAMED = new RegExp(`\\b\\d{1,2}(?:st|nd|rd|th)?(?: of)? ${MONTH}\\b|\\b(?!may)${MONTH} \\d{1,2}(?:st|nd|rd|th)?\\b`, "i");

/** The day a sentence names, or null for today. "Last month" is its last day, which the person can change. */
export function spokenDay(sentence: string, today: string): string | null {
  if (TWO_DAYS.test(sentence)) return back(today, 2);
  if (YESTERDAY.test(sentence)) return back(today, 1);
  if (LAST_MONTH.test(sentence)) return back(monthStart(today), 1);
  const named = sentence.match(NAMED)?.[0].replace(/(\d)(?:st|nd|rd|th)\b/i, "$1").replace(/ of /i, " ");
  const day = named ? readDay(named, today) : null;
  return day && day < today && day >= earliest(today) ? day : null;
}

const PLANS = /\bbudget\b|\bkeep\b|\bset\b|\brakh|\bvai|\bvei|பட்ஜெட்|வை|बजट|रख|బడ్జెట్|ಬಜೆಟ್|ബജറ്റ്/iu;
/** "Last month groceries 2,000" is money spent. Nobody plans for a day that is over, unless they say so: "Keep 2,000 like last month". */
export const dayKind = (kind: Kind, sentence: string, today: string): Kind =>
  kind === "budget" && !PLANS.test(sentence) && spokenDay(sentence, today) ? "purchase" : kind;

/** Why this day cannot be used, or null when it can. */
export const badDay = (date: string, today: string) =>
  date > today ? "Choose a day that has already come." : date < earliest(today) ? "Choose a day in the last 12 months." : null;

/** Said after saving, when some of it belongs to an earlier month. "" when none does. */
export function pastText(rows: Row[], today: string): string {
  const old = rows.filter((r) => r.item.kind === "purchase" && isPast(r.date, today));
  if (!old.length) return "";
  const months = [...new Set(old.map((r) => monthName(r.date!)))];
  const where = months.length === 1 ? months[0] : "earlier months";
  return old.length === rows.length ? `Added to ${where}. This month's money stays the same.` : `Added. ${old.length} went into ${where}.`;
}
