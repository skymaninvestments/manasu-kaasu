// What one spoken sentence can turn into. Shared by the server and the screens.
import type { Asked } from "./look";

export const KINDS = ["purchase", "ask", "request", "budget"] as const;
export const CATEGORIES = ["food", "transport", "groceries", "shopping", "fun", "bills_other"] as const;
export const FEELINGS = ["happy", "calm", "bored", "stressed", "sad", "angry", "tired", "neutral"] as const;

export type Kind = (typeof KINDS)[number];
export type Category = (typeof CATEGORIES)[number];
export type Feeling = (typeof FEELINGS)[number];

export type Item = {
  kind: Kind;
  label: string;
  /** Whole-rupee-or-paise amount. null means it was not said, so the card asks. */
  amount: number | null;
  category: Category;
  /** null means no feeling was spoken. The app asks and never guesses. */
  feeling: Feeling | null;
};

export type Heard = { transcript: string; language: string | null; items: Item[]; feeling: Feeling | null; /** Set when the sentence asked about the family's own money. Then there are no items. */ question?: Asked };

export const KIND_NAMES: Record<Kind, string> = {
  purchase: "Spent",
  ask: "Should I buy?",
  request: "Request",
  budget: "Budget",
};

export const CATEGORY_NAMES: Record<Category, string> = {
  food: "Food",
  transport: "Transport",
  groceries: "Groceries",
  shopping: "Shopping",
  fun: "Fun",
  bills_other: "Bills and other",
};

const MAX_ITEMS = 12;
const MAX_AMOUNT = 1_00_00_000;

function oneOf<T extends string>(list: readonly T[], value: unknown): T | null {
  return list.includes(value as T) ? (value as T) : null;
}

/** The AI only reports quantity and unit price. The multiplication happens here. */
export function lineAmount(quantity: unknown, unitAmount: unknown): number | null {
  const unit = Number(unitAmount);
  const count = Number(quantity);
  if (!Number.isFinite(unit) || unit <= 0) return null;
  const units = Number.isInteger(count) && count > 0 ? count : 1;
  const total = Math.round(unit * units * 100) / 100;
  return total <= MAX_AMOUNT ? total : null;
}

/** Turns whatever the AI returned into safe items. Throws if it is not usable at all. */
// Words that make a price the price of one: "500 each", "onnu 600", "ek ka 15", "oru kilo 60".
const EACH = /\b(?:each|per|apiece|a piece|one is|onnu|onnukku|thala|ek ka|ek ki|ek kilo|har ek|prati|oru (?:kilo|kg|litre|liter|packet))\b|ஒண்ணு|ஒன்னு|ஒன்று|ஒன்னுக்கு|தலா|(?:ஒரு|oru)\s*(?:கிலோ|லிட்டர்|பாக்கெட்|kilo|kg|litre|packet)|एक का|एक की|ఒక్కోటి|ఒక్కొక్కటి|ఒక్కోదానికి|ಒಂದಕ್ಕೆ|ಒಂದೊಂದಕ್ಕೆ|ತಲಾ|ഒന്നിന്|ഓരോന്നിന|(?<![\d,.])1-?(?:ಕ್ಕೆ|ന്)|(?:ఒక|ಒಂದು|ഒരു)\s*(?:కిలో|ಕಿಲೋ|ಕೆಜಿ|കിലോ|kilo|kg)|एक किलो|हर एक|प्रति|एक\s+(?:kilo|kg)/i;

// A price by weight or pack: "sau rupaye kilo", "₹100 a kilo", "..., kilo 40". But "3 kilo 300" is a total.
const UNIT = "(?:kilo|kg|litre|liter|dozen|packet|கிலோ|லிட்டர்|டஜன்|பாக்கெட்|किलो|लीटर|दर्जन|पैकेट|కిలో|లీటర్|ಕಿಲೋ|ಕೆಜಿ|ಲೀಟರ್|കിലോ|ലിറ്റർ)";
const PER_UNIT = new RegExp(`(?:rupaye|rupaya|rupees?|rs\\.?|rooba|rubai|ரூபா(?:ய்)?|रुपये|रुपए|₹\\s*[\\d,]+)\\s*(?:a |an |ka |ki |का |की |/\\s*)?${UNIT}|[,.;]\\s*${UNIT}[^\\s\\d₹]{0,8}\\s*(?:₹\\s*)?\\d`, "i");

/** "Two coffees 30" means 30 in all. A count multiplies the price only if the speaker said the price is for one. */
export const priceIsForEach = (sentence: string) => EACH.test(sentence) || PER_UNIT.test(sentence);

export function readItems(raw: unknown, sentence?: string): { items: Item[]; feeling: Feeling | null } {
  if (!raw || typeof raw !== "object" || !Array.isArray((raw as { items?: unknown }).items)) {
    throw new Error("The reply had no list of items");
  }
  const body = raw as { items: unknown[]; feeling?: unknown };
  const items: Item[] = [];
  for (const entry of body.items.slice(0, MAX_ITEMS)) {
    if (!entry || typeof entry !== "object") continue;
    const e = entry as Record<string, unknown>;
    const kind = oneOf(KINDS, e.kind);
    if (!kind) continue;
    items.push({
      kind,
      label: typeof e.label === "string" ? e.label.trim().slice(0, 60) : "",
      amount: lineAmount(sentence === undefined || priceIsForEach(sentence) ? e.quantity : 1, e.unit_amount),
      category: oneOf(CATEGORIES, e.category) ?? "bills_other",
      feeling: oneOf(FEELINGS, e.feeling),
    });
  }
  return { items, feeling: oneOf(FEELINGS, body.feeling) };
}

/** "Auto 120, coffee 40, Swiggy 450, so stressed" does not say which one was stressful, so none of them is marked. */
export function ownFeelings({ items, feeling }: Pick<Heard, "items" | "feeling">): Item[] {
  if (items.length === 1) return [{ ...items[0], feeling: items[0].feeling ?? feeling }];
  const spread = items.every((i) => i.feeling === items[0].feeling);
  return spread ? items.map((i) => ({ ...i, feeling: null })) : items;
}
