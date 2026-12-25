import type { Heard } from "./items";

export type Phrase = {
  id: number;
  say: string;
  items: { kind: string; amount: number; categories: string[] }[];
  feeling: string | null;
  feelingScored: boolean;
};

/** Passes only if every expected item is there, in any order, and nothing extra was added. */
export function score(phrase: Phrase, heard: Pick<Heard, "items" | "feeling">) {
  const left = [...heard.items];
  const allFound = phrase.items.every((want) => {
    const i = left.findIndex((got) => got.kind === want.kind && got.amount === want.amount && want.categories.includes(got.category));
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  });
  const said = heard.items.find((i) => i.feeling)?.feeling ?? heard.feeling;
  return { passed: allFound && left.length === 0, feelingRight: phrase.feelingScored ? said === phrase.feeling : null };
}
