// Savings outside the bank accounts, such as a fixed deposit. The family types what each is worth; nothing is connected.
import type { Savings } from "./borrow";
import { readAmount } from "./money";

/** Bank money is in the accounts already, so it is not here. The quickest to turn into cash comes first. */
export const HOLDINGS = ["deposit", "mutual_funds", "stocks", "gold", "other"] as const satisfies readonly Savings[];
export type HoldingKind = (typeof HOLDINGS)[number];
export type Holding = { id: string; kind: HoldingKind; name: string; amount: number; /** The day someone last said what it is worth. */ asOf: string };
export type HoldingEdit = Pick<Holding, "kind" | "name" | "amount">;

export const HOLDING_NAMES: Record<HoldingKind, string> = { deposit: "Fixed deposit", mutual_funds: "Mutual funds", stocks: "Stocks", gold: "Gold", other: "Other savings" };
/** Plain facts to know before using it. Never a push to sell. */
export const HOLDING_FACTS: Record<HoldingKind, string> = {
  deposit: "Closing it early usually means a little less interest.",
  mutual_funds: "The money takes a few working days. There may be an exit charge or tax.",
  stocks: "The price changes every day, the money takes a day or more, and there may be tax.",
  gold: "The price changes, and a shop may pay less than its value.",
  other: "Check how soon the money can reach you.",
};

/** Turns the boxes into something saved, or says what is missing. */
export function readHolding(kind: string, name: string, worth: string): HoldingEdit | string {
  const k = HOLDINGS.find((x) => x === kind), n = name.trim(), amount = readAmount(worth);
  if (!k) return "Choose what kind it is.";
  if (n.replace(/\D/g, "").length >= 8) return "Use a name, never an account or folio number.";
  if (!amount) return "Enter what it is worth today.";
  return { kind: k, name: n || HOLDING_NAMES[k], amount };
}
