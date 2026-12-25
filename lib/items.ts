// What one spoken sentence can turn into. Shared by the server and the screens.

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

export type Heard = { transcript: string; language: string | null; items: Item[]; feeling: Feeling | null };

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
export function readItems(raw: unknown): { items: Item[]; feeling: Feeling | null } {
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
      amount: lineAmount(e.quantity, e.unit_amount),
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
