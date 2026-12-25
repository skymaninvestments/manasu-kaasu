import { describe, expect, it } from "vitest";
import { lineAmount, ownFeelings, readItems } from "../lib/items";
import phrases from "../lib/phrases.json";
import { score, type Phrase } from "../lib/score";
import { parseReply } from "../worker/sarvam";

const item = { kind: "purchase", label: "Shirt", quantity: 2, unit_amount: 500, category: "shopping", feeling: "not_said" };

describe("reading the AI's reply", () => {
  it("multiplies in code and never guesses a feeling", () => {
    expect(readItems({ items: [item], feeling: "not_said" })).toEqual({
      items: [{ kind: "purchase", label: "Shirt", amount: 1000, category: "shopping", feeling: null }],
      feeling: null,
    });
  });
  it("leaves the amount empty when it was not said or makes no sense", () => {
    for (const bad of [0, -5, "abc", null, Infinity, 1e12]) expect(lineAmount(1, bad)).toBeNull();
    expect(lineAmount(0, 90)).toBe(90);
    expect(lineAmount(3, 10.1)).toBe(30.3);
  });
  it("drops unknown types, and puts unknown categories in bills and other", () => {
    const out = readItems({ items: [{ ...item, kind: "delete_all" }, { ...item, category: "yacht" }, null], feeling: "x" });
    expect(out.items.map((i) => i.category)).toEqual(["bills_other"]);
  });
  it("keeps a feeling only when it is clear which purchase it belongs to", () => {
    const feel = (...list: (string | null)[]) => list.map((feeling) => ({ ...item, amount: 1, feeling })) as never;
    const after = (items: never, feeling: string | null) => ownFeelings({ items, feeling: feeling as never }).map((i) => i.feeling);
    expect(after(feel(null), "sad")).toEqual(["sad"]);
    expect(after(feel("stressed", "stressed"), "stressed")).toEqual([null, null]);
    expect(after(feel("happy", "angry"), "angry")).toEqual(["happy", "angry"]);
    expect(after(feel(), "sad")).toEqual([]);
  });
  it("accepts an empty list but not a missing one", () => {
    expect(readItems({ items: [], feeling: "stressed" })).toEqual({ items: [], feeling: "stressed" });
    expect(() => readItems({})).toThrow();
  });
  it("finds the JSON inside extra text and rejects a cut-off reply", () => {
    expect(parseReply('```json\n{"items":[],"feeling":"sad"}\n```').feeling).toBe("sad");
    expect(() => parseReply('{"items":[')).toThrow();
    expect(() => parseReply("")).toThrow();
  });
});

describe("scoring the phrases", () => {
  const p = (phrases as Phrase[]).find((x) => x.id === 37)!;
  const got = (amount: number, category: string) => ({ kind: "purchase", label: "", amount, category, feeling: null }) as never;
  it("has all 40", () => expect(phrases.map((x) => x.id)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1)));
  it("passes in any order", () => expect(score(p, { items: [got(100, "food"), got(30, "transport")], feeling: null }).passed).toBe(true));
  it("fails when an item is missing or extra", () => {
    expect(score(p, { items: [got(100, "food")], feeling: null }).passed).toBe(false);
    expect(score(p, { items: [got(100, "food"), got(30, "transport"), got(5, "fun")], feeling: null }).passed).toBe(false);
  });
});
