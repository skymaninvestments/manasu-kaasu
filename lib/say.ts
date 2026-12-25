// The sentences the app speaks. Code fills in the numbers, so the voice always matches the screen.
// The phone sends only numbers and names from a list, and the server writes the sentence, so nobody can use our voice to say anything else.
import { CATEGORIES, type Category } from "./items";
import { sum } from "./money";

export const LANGS = ["ta", "hi", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAMES: Record<Lang, string> = { ta: "தமிழ்", hi: "हिंदी", en: "English" };

/** Below zero means over by that much. */
export type Answer = { type: "answer"; baskets: { category: Category; left: number }[]; wallet: number };
/** For the head and partner. It never holds income. */
export type MonthLine = { type: "month"; left: number; waiting: number; /** The next repayment still to be made. */ next?: { amount: number; date: string } | null };
export type Say = Answer | MonthLine;

// Written the way people talk at home, English words included, not the way a book would put it.
const NAMES: Record<Lang, Record<Category, string>> = {
  ta: { food: "சாப்பாட்டு", transport: "டிரான்ஸ்போர்ட்", groceries: "மளிகை", shopping: "ஷாப்பிங்", fun: "என்டர்டெயின்மென்ட்", bills_other: "பில்ஸ்" },
  hi: { food: "खाने", transport: "ट्रांसपोर्ट", groceries: "राशन", shopping: "शॉपिंग", fun: "एंटरटेनमेंट", bills_other: "बिल" },
  en: { food: "food", transport: "transport", groceries: "groceries", shopping: "shopping", fun: "fun", bills_other: "bills" },
};

const digits = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const UNIT: Record<Lang, string> = { ta: "ரூபா", hi: "रुपये", en: "rupees" };
const money = (n: number, lang: Lang) => `${digits.format(Math.abs(n))} ${lang === "en" && Math.abs(n) === 1 ? "rupee" : UNIT[lang]}`;

type Words = {
  start: string;
  basket: (name: string, left: number, amount: string) => string;
  wallet: (left: number, amount: string) => string;
  /** Said when a basket goes over and the wallet still has money. */
  but: string;
  month: (left: number, amount: string) => string;
  waiting: (n: number) => string;
  next: (day: number, month: number, amount: string) => string;
};

const MONTHS: Record<Lang, string[]> = {
  ta: ["ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்", "ஜூலை", "ஆகஸ்ட்", "செப்டம்பர்", "அக்டோபர்", "நவம்பர்", "டிசம்பர்"],
  hi: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

const WORDS: Record<Lang, Words> = {
  ta: {
    start: "இத வாங்கினா,",
    basket: (name, left, amount) =>
      left < 0 ? `${name} பட்ஜெட்ட விட ${amount} அதிகமா போயிடும்.` : left === 0 ? `${name} பட்ஜெட்ல ஒண்ணும் மிச்சம் இருக்காது.` : `${name} பட்ஜெட்ல இன்னும் ${amount} இருக்கும்.`,
    wallet: (left, amount) => (left < 0 ? `மொத்த பட்ஜெட்ட விட ${amount} அதிகமா போயிடும்.` : left === 0 ? "பர்ஸ்ல ஒண்ணும் மிச்சம் இருக்காது." : `பர்ஸ்ல ${amount} மிச்சம் இருக்கும்.`),
    but: "ஆனா",
    month: (left, amount) =>
      left < 0 ? `இந்த மாசம் பிளான்ல ${amount} குறையுது.` : left === 0 ? "இந்த மாசம் எல்லா பணத்துக்கும் பிளான் போட்டாச்சு." : `இந்த மாசம் பிளான் பண்ண இன்னும் ${amount} இருக்கு.`,
    waiting: (n) => (n === 0 ? "புது ரிக்வெஸ்ட் எதுவும் இல்ல." : n === 1 ? "ஒரு ரிக்வெஸ்ட் வெயிட்டிங்ல இருக்கு." : `${n} ரிக்வெஸ்ட் வெயிட்டிங்ல இருக்கு.`),
    next: (day, month, amount) => `அடுத்து, ${MONTHS.ta[month - 1]} ${day}ஆம் தேதிக்குள்ள ${amount} கட்டணும்.`,
  },
  hi: {
    start: "ये ले लिया तो,",
    basket: (name, left, amount) =>
      left < 0 ? `${name} के बजट से ${amount} ज़्यादा लग जाएंगे।` : left === 0 ? `${name} के बजट में कुछ नहीं बचेगा।` : `${name} के बजट में अभी ${amount} बचेंगे।`,
    wallet: (left, amount) => (left < 0 ? `पूरे बजट से ${amount} ज़्यादा लग जाएंगे।` : left === 0 ? "पर्स में कुछ नहीं बचेगा।" : `पर्स में ${amount} रहेंगे।`),
    but: "लेकिन",
    month: (left, amount) =>
      left < 0 ? `इस महीने के प्लान में ${amount} कम पड़ रहे हैं।` : left === 0 ? "इस महीने का सारा पैसा प्लान हो गया है।" : `इस महीने अभी ${amount} प्लान करने बाकी हैं।`,
    waiting: (n) => (n === 0 ? "कोई नई रिक्वेस्ट नहीं है।" : n === 1 ? "एक रिक्वेस्ट वेटिंग में है।" : `${n} रिक्वेस्ट वेटिंग में हैं।`),
    next: (day, month, amount) => `और ${day} ${MONTHS.hi[month - 1]} तक ${amount} चुकाने हैं।`,
  },
  en: {
    start: "If you buy this,",
    basket: (name, left, amount) => (left < 0 ? `you'll go ${amount} over on ${name}.` : left === 0 ? `there'll be nothing left for ${name}.` : `you'll still have ${amount} for ${name}.`),
    wallet: (left, amount) => (left < 0 ? `you'll go ${amount} over your whole budget.` : left === 0 ? "the wallet will be empty." : `you'll have ${amount} in the wallet.`),
    but: "But",
    month: (left, amount) => (left < 0 ? `You're ${amount} short this month.` : left === 0 ? "All of this month's money is planned." : `You still have ${amount} to plan this month.`),
    waiting: (n) => (n === 0 ? "No new requests." : n === 1 ? "1 request is waiting." : `${n} requests are waiting.`),
    next: (day, month, amount) => `Next, pay back ${amount} by ${day} ${MONTHS.en[month - 1]}.`,
  },
};

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function sentence(say: Say, lang: Lang): string {
  const w = WORDS[lang];
  if (say.type === "month") {
    const line = `${w.month(say.left, money(say.left, lang))} ${w.waiting(say.waiting)}`;
    if (!say.next) return line;
    const [, month, day] = say.next.date.split("-").map(Number);
    return `${line} ${w.next(day, month, money(say.next.amount, lang))}`;
  }
  const parts = say.baskets.map((b) => w.basket(NAMES[lang][b.category], b.left, money(b.left, lang)));
  const wallet = w.wallet(say.wallet, money(say.wallet, lang));
  parts.push(say.wallet > 0 && say.baskets.some((b) => b.left < 0) ? `${w.but} ${wallet}` : wallet);
  return `${w.start} ${parts.map((p, i) => (i ? capital(p) : p)).join(" ")}`;
}

/** What buying all of these would do. With several baskets, only the ones that go over are named. */
export function answerFor(costs: { category: Category; amount: number; /** Paid by card, so the purse stays as it is. */ byCard?: boolean }[], limits: Record<Category, number>, spent: Record<Category, number>, wallet: number): Answer {
  const touched = CATEGORIES.filter((c) => costs.some((x) => x.category === c)).map((category) => ({
    category, left: sum([limits[category], -spent[category], ...costs.filter((x) => x.category === category).map((x) => -x.amount)]),
  }));
  return { type: "answer", baskets: touched.length === 1 ? touched : touched.filter((b) => b.left < 0), wallet: sum([wallet, ...costs.filter((x) => !x.byCard).map((x) => -x.amount)]) };
}

export const isShort = (say: Say) => (say.type === "month" ? say.left < 0 : say.wallet < 0 || say.baskets.some((b) => b.left < 0));

/** Speech recognition answers with codes such as "ta-IN". */
export function langOf(code: string | null): Lang | null {
  const short = code?.slice(0, 2);
  return LANGS.find((l) => l === short) ?? null;
}

const LIMIT = 10_000_000_000;
const amount = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= LIMIT;

/** Checks what a phone sent. null means it is not something the app says. */
export function readSay(raw: unknown): { say: Say; lang: Lang } | null {
  if (!raw || typeof raw !== "object") return null;
  const { say, lang } = raw as { say?: Record<string, unknown>; lang?: unknown };
  const language = LANGS.find((l) => l === lang);
  if (!language || !say || typeof say !== "object") return null;
  if (say.type === "month") {
    const { left, waiting } = say;
    const next = say.next as { amount?: unknown; date?: unknown } | null | undefined;
    if (!amount(left) || typeof waiting !== "number" || !Number.isInteger(waiting) || waiting < 0 || waiting > 10_000) return null;
    if (!next) return { lang: language, say: { type: "month", left, waiting } };
    if (!amount(next.amount) || next.amount <= 0 || typeof next.date !== "string" || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(next.date)) return null;
    return { lang: language, say: { type: "month", left, waiting, next: { amount: next.amount, date: next.date } } };
  }
  if (say.type !== "answer" || !amount(say.wallet) || !Array.isArray(say.baskets) || say.baskets.length > CATEGORIES.length) return null;
  const baskets: Answer["baskets"] = [];
  for (const b of say.baskets as ({ category?: unknown; left?: unknown } | null)[]) {
    const category = CATEGORIES.find((c) => c === b?.category);
    if (!category || !amount(b?.left) || baskets.some((x) => x.category === category)) return null;
    baskets.push({ category, left: b.left });
  }
  return { lang: language, say: { type: "answer", baskets, wallet: say.wallet } };
}
