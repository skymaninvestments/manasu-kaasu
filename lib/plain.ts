import type { Category, Feeling, Item, Kind } from "./items";

// A small reader for everyday sentences such as "Auto 120, coffee 40", used only when Sarvam's
// language model is busy. It never guesses: one word it does not know, and it gives up.

type Thing = [label: string, category: Category];
const THINGS = new Map<string, Thing>();
const add = (category: Category, list: Record<string, string>) => {
  for (const [label, words] of Object.entries(list)) for (const w of words.split("|")) THINGS.set(w, [label, category]);
};
add("food", {
  Tea: "tea|teas|chai|టీ|ಟೀ|ചായ|டீ|चाय", Coffee: "coffee|coffees|kaapi|కాఫీ|ಕಾಫಿ|കാപ്പി|காபி|காஃபி|कॉफी|कॉफ़ी", Vadai: "vada|vadai|vade|వడ|ವಡೆ|വട|வடை", Idli: "idli|idly|இட்லி|इडली",
  Dosa: "dosa|dosai|தோசை|डोसा", Biryani: "biryani|biriyani|பிரியாணி|बिरयानी", Pizza: "pizza|பீட்சா|पिज़्ज़ा|पिज्जा", Samosa: "samosa|சமோசா|समोसा",
  Juice: "juice|ஜூஸ்|जूस", Snacks: "snacks", Lunch: "lunch", Dinner: "dinner", Breakfast: "breakfast", Meals: "meals|saapadu|சாப்பாடு|खाना",
});
add("transport", {
  "Auto ride": "auto|ஆட்டோ|ऑटो", Petrol: "petrol|పెట్రోల్|ಪೆಟ್ರೋಲ್|പെട്രോൾ|பெட்ரோல்|पेट्रोल", Bus: "bus|பஸ்|बस", Train: "train|ட்ரெயின்|ट्रेन", Metro: "metro|மெட்ரோ|मेट्रो",
  Cab: "cab|taxi|uber|ola|rapido", Parking: "parking|பார்க்கிங்",
});
add("groceries", {
  Vegetables: "vegetable|vegetables|kaaikari|sabzi|కూరగాయలు|ತರಕಾರಿ|പച്ചക്കറി|காய்கறி|सब्जी|सब्ज़ी", Milk: "milk|paal|doodh|పాలు|ಹಾಲು|പാൽ|பால்|दूध", Curd: "curd|thayir|dahi|పెరుగు|ಮೊಸರು|തൈര്|தயிர்|दही",
  Fruits: "fruit|fruits|பழம்|फल", Rice: "rice|அரிசி|चावल", Eggs: "egg|eggs|முட்டை|अंडे", Groceries: "grocery|groceries|மளிகை",
});
add("shopping", {
  Shoes: "shoe|shoes|ஷூ|जूते|जूता", Headphones: "headphone|headphones|ஹெட்ஃபோன்", Shirt: "shirt|சட்டை|शर्ट", Dress: "dress|டிரஸ்|ड्रेस", Saree: "saree|sari|சேலை|புடவை|साड़ी",
  Bag: "bag|பேக்|बैग", "School bag": "school bag|ஸ்கூல் பேக்|स्कूल बैग", Watch: "watch|வாட்ச்", Phone: "phone|mobile|ஃபோன்",
});
add("fun", { Movie: "movie|cinema|சினிமா|மூவி|फिल्म|मूवी" });
add("bills_other", {
  Medicine: "medicine|medicines|మందులు|ಔಷಧಿ|മരുന്ന്|மருந்து|दवाई|दवा", "Electricity bill": "current bill|electricity bill|கரண்ட் பில்|बिजली बिल", "Phone recharge": "recharge|phone recharge|mobile recharge|ரீசார்ஜ்|रिचार्ज",
});

const APPS = new Set(["swiggy", "zomato"]);
const FILLER = new Set((
  "a an the for and on of i we my rs rupee rupees rooba rubai rupaye rupay rupaya ku la ki ka ke ko se new pudhu paid spent bought " +
  "ரூபா ரூபாய் ரூபாக்கு ரூபாய்க்கு க்கு ல புது போட்டேன் రూపాయలు ఇచ్చాను కట్టాను కొన్నాను ರೂಪಾಯಿ ಕೊಟ್ಟೆ ಕಟ್ಟಿದೆ ತಗೊಂಡೆ രൂപ കൊടുത്തു അടച്ചു വാങ്ങി கட்டிட்டேன் வாங்கினேன் குடுத்தேன் கொடுத்தேன் रुपये रुपए रुपया का के की को से में और नए नया नई"
).split(" "));

const ASK = /\b(?:can|could|should|shall) (?:i|we) (?:buy|afford|order)\b|வாங்கலாமா|வாங்க முடியுமா|ஆர்டர் பண்ணலாமா|\bvaangalama\b|\bvaanga mudiyuma\b|क्या हम|खरीद सकते हैं|मंगा सकते हैं|ले लूँ क्या|ले लूं क्या/g;
const REQUEST = /\bi need\b|\benakku\b|\bvenum\b|\bmujhe\b|\bchahiye\b|எனக்கு|வேணும்|வேண்டும்|मुझे|चाहिए/g;

/** The items, or null when any part of the sentence is not certain. */
export function readPlain(sentence: string): { items: Item[]; feeling: Feeling | null } | null {
  let text = ` ${sentence.normalize("NFC").toLowerCase()} `.replace(/₹/g, " ").replace(/(\d),(?=\d{2,3}(?:\D|$)|\d{2},)/g, "$1").replace(/[^\S ]+| {2,}/g, " ");
  const asks = ASK.test(text); ASK.lastIndex = 0;
  const requests = REQUEST.test(text); REQUEST.lastIndex = 0;
  if (asks && requests) return null;
  const kind: Kind = asks ? "ask" : requests ? "request" : "purchase";
  text = text.replace(ASK, " ").replace(REQUEST, " ");

  const words = text.split(/[\s,;:!?"“”'‘’()-]+|\.(?!\d)/).filter(Boolean);
  const parts: (number | Thing)[] = [];
  let app = false;
  for (let i = 0; i < words.length; i++) {
    const pair = THINGS.get(`${words[i]} ${words[i + 1]}`);
    if (pair) { parts.push(pair); i++; continue; }
    const one = THINGS.get(words[i]);
    if (one) parts.push(one);
    else if (/^\d{1,7}(?:\.\d{1,2})?$/.test(words[i])) parts.push(Number(words[i]));
    else if (APPS.has(words[i])) { if (app) return null; app = true; }
    else if (!FILLER.has(words[i])) return null;
  }

  // Exactly one price for each thing. Things and prices must take turns, starting with a thing, unless there is just one of each.
  const count = parts.length / 2;
  if (app && parts.length === 1 && typeof parts[0] === "number") parts.unshift(["Food order", "food"]);
  else if (app && (count !== 1 || !parts.some((p) => typeof p !== "number" && p[1] === "food"))) return null;
  if (parts.length === 2 && typeof parts[0] === "number") parts.reverse();
  if (!parts.length || parts.length % 2 || parts.length > 24) return null;
  if (kind !== "purchase" && parts.length !== 2) return null;
  const items: Item[] = [];
  for (let i = 0; i < parts.length; i += 2) {
    const [thing, price] = [parts[i], parts[i + 1]];
    if (typeof thing === "number" || typeof price !== "number" || price <= 0) return null;
    items.push({ kind, label: thing[0], amount: price, category: thing[1], feeling: null });
  }
  return { items, feeling: null };
}
