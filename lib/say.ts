// The sentences the app speaks. Code fills in the numbers, so the voice always matches the screen.
// The phone sends only numbers and names from a list, and the server writes the sentence, so nobody can use our voice to say anything else.
import { CATEGORIES, type Category } from "./items";
import { sum } from "./money";

export const LANGS = ["ta", "hi", "te", "kn", "ml", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_NAMES: Record<Lang, string> = { ta: "தமிழ்", hi: "हिंदी", te: "తెలుగు", kn: "ಕನ್ನಡ", ml: "മലയാളം", en: "English" };

/** Below zero means over by that much. */
export type Answer = { type: "answer"; baskets: { category: Category; left: number }[]; wallet: number };
/** For the head and partner. It never holds income. */
export type MonthLine = { type: "month"; left: number; waiting: number; /** The next repayment still to be made. */ next?: { amount: number; date: string } | null };
/** A month looked back on. Moods are never part of it, because others may be listening. */
export type ReportSay = {
  type: "report"; /** 1 to 12 */ month: number; /** The month is still going. */ soFar: boolean; /** A Member's own spending, not the family's. */ own: boolean;
  spent: number; left: number | null; /** The basket that moved most since the month before. Below zero means less. */ change: { category: Category; amount: number } | null;
};
export type Say = Answer | MonthLine | ReportSay;

// Written the way people talk at home, English words included, not the way a book would put it.
const NAMES: Record<Lang, Record<Category, string>> = {
  ta: { food: "சாப்பாட்டு", transport: "டிரான்ஸ்போர்ட்", groceries: "மளிகை", shopping: "ஷாப்பிங்", fun: "என்டர்டெயின்மென்ட்", bills_other: "பில்ஸ்" },
  hi: { food: "खाने", transport: "ट्रांसपोर्ट", groceries: "राशन", shopping: "शॉपिंग", fun: "एंटरटेनमेंट", bills_other: "बिल" },
  te: { food: "ఫుడ్", transport: "ట్రాన్స్‌పోర్ట్", groceries: "కిరాణా", shopping: "షాపింగ్", fun: "ఎంటర్‌టైన్‌మెంట్", bills_other: "బిల్స్" },
  kn: { food: "ಊಟದ", transport: "ಟ್ರಾನ್ಸ್‌ಪೋರ್ಟ್", groceries: "ದಿನಸಿ", shopping: "ಶಾಪಿಂಗ್", fun: "ಎಂಟರ್‌ಟೈನ್‌ಮೆಂಟ್", bills_other: "ಬಿಲ್ಸ್" },
  ml: { food: "ഫുഡ്", transport: "ട്രാൻസ്പോർട്ട്", groceries: "പലചരക്ക്", shopping: "ഷോപ്പിംഗ്", fun: "എന്റർടെയിൻമെന്റ്", bills_other: "ബിൽസ്" },
  en: { food: "food", transport: "transport", groceries: "groceries", shopping: "shopping", fun: "fun", bills_other: "bills" },
};

const digits = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const UNIT: Record<Lang, string> = { ta: "ரூபா", hi: "रुपये", te: "రూపాయలు", kn: "ರೂಪಾಯಿ", ml: "രൂപ", en: "rupees" };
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
  /** `month` is null while the month is still going. */
  spent: (month: string | null, own: boolean, amount: string) => string;
  budget: (left: number, amount: string, soFar: boolean) => string;
  /** `before` is null while the month is still going: then it is compared with the same days of last month. */
  change: (name: string, more: boolean, amount: string, before: string | null) => string;
};

const MONTHS: Record<Lang, string[]> = {
  ta: ["ஜனவரி", "பிப்ரவரி", "மார்ச்", "ஏப்ரல்", "மே", "ஜூன்", "ஜூலை", "ஆகஸ்ட்", "செப்டம்பர்", "அக்டோபர்", "நவம்பர்", "டிசம்பர்"],
  hi: ["जनवरी", "फ़रवरी", "मार्च", "अप्रैल", "मई", "जून", "जुलाई", "अगस्त", "सितंबर", "अक्टूबर", "नवंबर", "दिसंबर"],
  te: ["జనవరి", "ఫిబ్రవరి", "మార్చి", "ఏప్రిల్", "మే", "జూన్", "జూలై", "ఆగస్టు", "సెప్టెంబర్", "అక్టోబర్", "నవంబర్", "డిసెంబర్"],
  kn: ["ಜನವರಿ", "ಫೆಬ್ರವರಿ", "ಮಾರ್ಚ್", "ಏಪ್ರಿಲ್", "ಮೇ", "ಜೂನ್", "ಜುಲೈ", "ಆಗಸ್ಟ್", "ಸೆಪ್ಟೆಂಬರ್", "ಅಕ್ಟೋಬರ್", "ನವೆಂಬರ್", "ಡಿಸೆಂಬರ್"],
  ml: ["ജനുവരി", "ഫെബ്രുവരി", "മാർച്ച്", "ഏപ്രിൽ", "മേയ്", "ജൂൺ", "ജൂലൈ", "ഓഗസ്റ്റ്", "സെപ്റ്റംബർ", "ഒക്ടോബർ", "നവംബർ", "ഡിസംബർ"],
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
    spent: (m, own, amount) => `${m ? `${m} மாசம்` : "இந்த மாசம் இதுவரைக்கும்"} ${own ? `நீங்க ${amount} செலவு பண்ணிருக்கீங்க.` : `வீட்ல மொத்தம் ${amount} செலவாயிருக்கு.`}`,
    budget: (left, amount) => (left < 0 ? `பட்ஜெட்ட விட ${amount} அதிகம்.` : left === 0 ? "பட்ஜெட் முழுசா செலவாயிடுச்சு." : `பட்ஜெட்ல ${amount} மிச்சம்.`),
    change: (name, more, amount, before) => `${name} செலவு, ${before ? `${before} மாசத்த விட` : "போன மாசம் இதே தேதி வரைக்கும் ஆனத விட"} ${amount} ${more ? "அதிகம்" : "கம்மி"}.`,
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
    spent: (m, own, amount) => `${m ? `${m} में` : "इस महीने अब तक"} ${own ? `आपने ${amount} खर्च किए।` : `घर में कुल ${amount} खर्च हुए।`}`,
    budget: (left, amount) => (left < 0 ? `बजट से ${amount} ज़्यादा।` : left === 0 ? "पूरा बजट खर्च हो गया।" : `बजट में ${amount} बचे।`),
    change: (name, more, amount, before) => `${name} पर, ${before ? `${before} के मुकाबले` : "पिछले महीने इसी तारीख तक के मुकाबले"} ${amount} ${more ? "ज़्यादा" : "कम"} लगे।`,
  },
  te: {
    start: "ఇది కొంటే,",
    basket: (name, left, amount) =>
      left < 0 ? `${name} బడ్జెట్ కన్నా ${amount} ఎక్కువ అవుతుంది.` : left === 0 ? `${name} బడ్జెట్‌లో ఏమీ మిగలదు.` : `${name} బడ్జెట్‌లో ఇంకా ${amount} ఉంటాయి.`,
    wallet: (left, amount) => (left < 0 ? `మొత్తం బడ్జెట్ కన్నా ${amount} ఎక్కువ అవుతుంది.` : left === 0 ? "పర్స్‌లో ఏమీ మిగలదు." : `పర్స్‌లో ${amount} మిగులుతాయి.`),
    but: "కానీ",
    month: (left, amount) =>
      left < 0 ? `ఈ నెల ప్లాన్‌లో ${amount} తక్కువ పడుతున్నాయి.` : left === 0 ? "ఈ నెల డబ్బంతా ప్లాన్ అయిపోయింది." : `ఈ నెల ఇంకా ${amount} ప్లాన్ చేయాలి.`,
    waiting: (n) => (n === 0 ? "కొత్త రిక్వెస్ట్‌లు ఏమీ లేవు." : n === 1 ? "ఒక రిక్వెస్ట్ వెయిటింగ్‌లో ఉంది." : `${n} రిక్వెస్ట్‌లు వెయిటింగ్‌లో ఉన్నాయి.`),
    next: (day, month, amount) => `తర్వాత, ${MONTHS.te[month - 1]} ${day}వ తేదీలోపు ${amount} కట్టాలి.`,
    spent: (m, own, amount) => `${m ? `${m} నెలలో` : "ఈ నెల ఇప్పటివరకు"} ${own ? `మీరు ${amount} ఖర్చు పెట్టారు.` : `ఇంట్లో మొత్తం ${amount} ఖర్చయ్యాయి.`}`,
    budget: (left, amount) => (left < 0 ? `బడ్జెట్ కన్నా ${amount} ఎక్కువ.` : left === 0 ? "బడ్జెట్ అంతా ఖర్చయిపోయింది." : `బడ్జెట్‌లో ${amount} మిగిలాయి.`),
    change: (name, more, amount, before) => `${name} ఖర్చు, ${before ? `${before} నెల కన్నా` : "పోయిన నెల ఇదే తేదీ వరకు అయిన దానికన్నా"} ${amount} ${more ? "ఎక్కువ" : "తక్కువ"}.`,
  },
  kn: {
    start: "ಇದನ್ನ ತಗೊಂಡ್ರೆ,",
    basket: (name, left, amount) =>
      left < 0 ? `${name} ಬಜೆಟ್‌ಗಿಂತ ${amount} ಜಾಸ್ತಿ ಆಗುತ್ತೆ.` : left === 0 ? `${name} ಬಜೆಟ್‌ನಲ್ಲಿ ಏನೂ ಉಳಿಯಲ್ಲ.` : `${name} ಬಜೆಟ್‌ನಲ್ಲಿ ಇನ್ನೂ ${amount} ಇರುತ್ತೆ.`,
    wallet: (left, amount) => (left < 0 ? `ಒಟ್ಟು ಬಜೆಟ್‌ಗಿಂತ ${amount} ಜಾಸ್ತಿ ಆಗುತ್ತೆ.` : left === 0 ? "ಪರ್ಸ್‌ನಲ್ಲಿ ಏನೂ ಉಳಿಯಲ್ಲ." : `ಪರ್ಸ್‌ನಲ್ಲಿ ${amount} ಉಳಿಯುತ್ತೆ.`),
    but: "ಆದ್ರೆ",
    month: (left, amount) =>
      left < 0 ? `ಈ ತಿಂಗಳ ಪ್ಲಾನ್‌ನಲ್ಲಿ ${amount} ಕಮ್ಮಿ ಬೀಳ್ತಿದೆ.` : left === 0 ? "ಈ ತಿಂಗಳ ಎಲ್ಲಾ ದುಡ್ಡಿಗೂ ಪ್ಲಾನ್ ಆಗಿದೆ." : `ಈ ತಿಂಗಳು ಇನ್ನೂ ${amount} ಪ್ಲಾನ್ ಮಾಡ್ಬೇಕು.`,
    waiting: (n) => (n === 0 ? "ಹೊಸ ರಿಕ್ವೆಸ್ಟ್ ಯಾವುದೂ ಇಲ್ಲ." : n === 1 ? "ಒಂದು ರಿಕ್ವೆಸ್ಟ್ ವೆಯ್ಟಿಂಗ್‌ನಲ್ಲಿದೆ." : `${n} ರಿಕ್ವೆಸ್ಟ್ ವೆಯ್ಟಿಂಗ್‌ನಲ್ಲಿವೆ.`),
    next: (day, month, amount) => `ಮುಂದೆ, ${MONTHS.kn[month - 1]} ${day}ನೇ ತಾರೀಖಿನೊಳಗೆ ${amount} ಕಟ್ಟಬೇಕು.`,
    spent: (m, own, amount) => `${m ? `${m} ತಿಂಗಳಲ್ಲಿ` : "ಈ ತಿಂಗಳು ಇಲ್ಲಿವರೆಗೆ"} ${own ? `ನೀವು ${amount} ಖರ್ಚು ಮಾಡಿದ್ದೀರ.` : `ಮನೇಲಿ ಒಟ್ಟು ${amount} ಖರ್ಚಾಗಿದೆ.`}`,
    budget: (left, amount) => (left < 0 ? `ಬಜೆಟ್‌ಗಿಂತ ${amount} ಜಾಸ್ತಿ.` : left === 0 ? "ಬಜೆಟ್ ಪೂರ್ತಿ ಖರ್ಚಾಗಿದೆ." : `ಬಜೆಟ್‌ನಲ್ಲಿ ${amount} ಉಳಿದಿದೆ.`),
    change: (name, more, amount, before) => `${name} ಖರ್ಚು, ${before ? `${before} ತಿಂಗಳಿಗಿಂತ` : "ಹೋದ ತಿಂಗಳು ಇದೇ ತಾರೀಖಿನವರೆಗೆ ಆಗಿದ್ದಕ್ಕಿಂತ"} ${amount} ${more ? "ಜಾಸ್ತಿ" : "ಕಮ್ಮಿ"}.`,
  },
  ml: {
    start: "ഇത് വാങ്ങിയാൽ,",
    basket: (name, left, amount) =>
      left < 0 ? `${name} ബജറ്റിനേക്കാൾ ${amount} കൂടുതലാകും.` : left === 0 ? `${name} ബജറ്റിൽ ഒന്നും ബാക്കി ഉണ്ടാവില്ല.` : `${name} ബജറ്റിൽ ഇനിയും ${amount} ഉണ്ടാകും.`,
    wallet: (left, amount) => (left < 0 ? `മൊത്തം ബജറ്റിനേക്കാൾ ${amount} കൂടുതലാകും.` : left === 0 ? "പേഴ്സിൽ ഒന്നും ബാക്കി ഉണ്ടാവില്ല." : `പേഴ്സിൽ ${amount} ബാക്കി കാണും.`),
    but: "പക്ഷേ",
    month: (left, amount) =>
      left < 0 ? `ഈ മാസത്തെ പ്ലാനിൽ ${amount} കുറവുണ്ട്.` : left === 0 ? "ഈ മാസത്തെ പൈസ മുഴുവൻ പ്ലാൻ ചെയ്തു." : `ഈ മാസം ഇനി ${amount} കൂടി പ്ലാൻ ചെയ്യാനുണ്ട്.`,
    waiting: (n) => (n === 0 ? "പുതിയ റിക്വസ്റ്റ് ഒന്നുമില്ല." : n === 1 ? "ഒരു റിക്വസ്റ്റ് വെയ്റ്റിംഗിലുണ്ട്." : `${n} റിക്വസ്റ്റ് വെയ്റ്റിംഗിലുണ്ട്.`),
    next: (day, month, amount) => `അടുത്തത്, ${MONTHS.ml[month - 1]} ${day}-ാം തീയതിക്കുള്ളിൽ ${amount} അടയ്ക്കണം.`,
    spent: (m, own, amount) => `${m ? `${m} മാസം` : "ഈ മാസം ഇതുവരെ"} ${own ? `നിങ്ങൾ ${amount} ചെലവാക്കി.` : `വീട്ടിൽ ആകെ ${amount} ചെലവായി.`}`,
    budget: (left, amount) => (left < 0 ? `ബജറ്റിനേക്കാൾ ${amount} കൂടുതൽ.` : left === 0 ? "ബജറ്റ് മുഴുവൻ ചെലവായി." : `ബജറ്റിൽ ${amount} ബാക്കിയുണ്ട്.`),
    change: (name, more, amount, before) => `${name} ചെലവ്, ${before ? `${before} മാസത്തേക്കാൾ` : "കഴിഞ്ഞ മാസം ഇതേ തീയതി വരെ ആയതിനേക്കാൾ"} ${amount} ${more ? "കൂടുതൽ" : "കുറവ്"}.`,
  },
  en: {
    start: "If you buy this,",
    basket: (name, left, amount) => (left < 0 ? `you'll go ${amount} over on ${name}.` : left === 0 ? `there'll be nothing left for ${name}.` : `you'll still have ${amount} for ${name}.`),
    wallet: (left, amount) => (left < 0 ? `you'll go ${amount} over your whole budget.` : left === 0 ? "the wallet will be empty." : `you'll have ${amount} in the wallet.`),
    but: "But",
    month: (left, amount) => (left < 0 ? `You're ${amount} short this month.` : left === 0 ? "All of this month's money is planned." : `You still have ${amount} to plan this month.`),
    waiting: (n) => (n === 0 ? "No new requests." : n === 1 ? "1 request is waiting." : `${n} requests are waiting.`),
    next: (day, month, amount) => `Next, pay back ${amount} by ${day} ${MONTHS.en[month - 1]}.`,
    spent: (m, own, amount) => `${m ? `In ${m},` : "So far this month,"} ${own ? "you" : "the family"} spent ${amount}.`,
    budget: (left, amount, soFar) => (left < 0 ? `That's ${amount} over the budget.` : left === 0 ? "That's the whole budget." : `The budget ${soFar ? "has" : "had"} ${amount} left.`),
    change: (name, more, amount, before) => `Spending on ${name} was ${amount} ${more ? "more" : "less"} than ${before ? `in ${before}` : "by this day last month"}.`,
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
  if (say.type === "report") {
    const now = say.soFar ? null : MONTHS[lang][say.month - 1];
    const before = say.soFar ? null : MONTHS[lang][(say.month + 10) % 12];
    const lines = [w.spent(now, say.own, money(say.spent, lang))];
    if (say.left !== null) lines.push(w.budget(say.left, money(say.left, lang), say.soFar));
    if (say.change) lines.push(w.change(NAMES[lang][say.change.category], say.change.amount > 0, money(say.change.amount, lang), before));
    return lines.join(" ");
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

export const isShort = (say: Say) => (say.type === "month" ? say.left < 0 : say.type === "report" ? (say.left ?? 0) < 0 : say.wallet < 0 || say.baskets.some((b) => b.left < 0));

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
  if (say.type === "report") {
    const { month, soFar, own, spent, left } = say;
    if (typeof month !== "number" || !MONTHS.en[month - 1] || typeof soFar !== "boolean" || typeof own !== "boolean" || !amount(spent) || spent < 0 || !(left === null || amount(left))) return null;
    const report: ReportSay = { type: "report", month, soFar, own, spent, left, change: null };
    if (say.change) {
      const change = say.change as { category?: unknown; amount?: unknown };
      const category = CATEGORIES.find((c) => c === change.category);
      if (!category || !amount(change.amount) || change.amount === 0) return null;
      report.change = { category, amount: change.amount };
    }
    return { lang: language, say: report };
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
