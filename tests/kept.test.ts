import { describe, expect, it } from "vitest";
import { canKeep, keepRows, sameThing } from "../lib/kept";
import type { Item } from "../lib/items";
import { sampleStore } from "../lib/sample";
import { type Row, saveRows } from "../lib/save";

const row = (label: string, amount: number | null, category: Item["category"] = "shopping"): Row => ({ id: crypto.randomUUID(), item: { kind: "ask", label, amount, category, feeling: null } });

describe("money kept by asking first", () => {
  it("knows the same thing by its words and basket", () => {
    const is = (a: string, b: string, other: Item["category"] = "shopping") => sameThing({ label: a, category: "shopping" }, { label: b, category: other });
    expect([is("Shoes", "New shoes"), is("ஷூ", "புது ஷூ"), is("SHOES", "shoes")]).toEqual([true, true, true]);
    expect([is("Shoes", "Shirt"), is("", ""), is("Shoes", ""), is("Shoes", "Shoes", "food"), is("Shoe", "Shoebox")]).toEqual([false, false, false, false, false]);
  });
  it("counts only money the wallet really had", () => {
    expect(canKeep([row("Shoes", 2000)], 9230)).toBe(true);
    expect(canKeep([row("Shoes", 5000), row("Bag", 5000)], 9230)).toBe(false);
    expect(canKeep([row("Car", 900000)], 9230)).toBe(false);
    expect(canKeep([row("Shoes", 100)], -50)).toBe(false);
    expect(canKeep([row("Shoes", null)], 9230)).toBe(false);
  });
  it("adds to the total, counts a repeat once, and comes off when it is bought", async () => {
    const store = sampleStore();
    const start = (await store.load())!;
    await keepRows(store, [row("Shoes", 2000)], start);
    const once = (await store.load())!;
    expect(once.kept).toBe(start.kept + 2000);
    expect(once.spent).toEqual(start.spent);
    await keepRows(store, [row("New shoes", 1800)], once);
    const twice = (await store.load())!;
    expect(twice.kept).toBe(start.kept + 1800);
    await saveRows(store, [row("Shoes", 1800)], twice);
    const bought = (await store.load())!;
    expect(bought.kept).toBe(start.kept);
    expect(bought.spent.shopping).toBe(start.spent.shopping + 1800);
  });
  it("shows everyone the total, and each person only their own list", async () => {
    const store = sampleStore();
    const meena = (await store.load())!;
    store.viewAs!("sample-member");
    const divya = (await store.load())!;
    expect(divya.kept).toBe(meena.kept);
    expect(divya.skips.map((s) => s.label)).toEqual(["Headphones"]);
    expect(meena.skips.map((s) => s.label)).not.toContain("Headphones");
    await store.removeSkips([meena.skips[0].id]);
    expect((await store.load())!.kept).toBe(meena.kept);
  });
});
