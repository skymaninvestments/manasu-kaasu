import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { basketText, gapText, reminderOrder } from "../lib/home";
import { CATEGORIES } from "../lib/items";
import { sum } from "../lib/money";
import { sampleStore } from "../lib/sample";
import { purseOf } from "../lib/snap";

// Early in a month the sample family has bought very little, so the day is fixed.
beforeAll(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T06:00:00Z") }); });
afterAll(() => { vi.useRealTimers(); });

describe("the home screen", () => {
  it("says what is left in a basket, not what was spent", () => {
    expect(basketText(4820, 6000)).toEqual({ amount: 1180, words: "left" });
    expect(basketText(6500, 6000)).toEqual({ amount: 500, words: "over" });
    expect(basketText(6000, 6000)).toEqual({ amount: 0, words: "left" });
    expect(basketText(28000, 28000, true).words).toBe("all paid");
    expect(basketText(27000, 28000, true)).toEqual({ amount: 1000, words: "left" });
    expect(basketText(0, 0).words).toBe("no budget");
    expect(basketText(200, 0)).toEqual({ amount: 200, words: "over" });
  });

  it("explains every rupee between the purse and the baskets, and keeps the card from a member", async () => {
    const store = sampleStore();
    const snap = (await store.load())!;
    const month = purseOf(snap);
    const gap = sum([month.left, ...CATEGORIES.map((c) => -month.basketLeft[c])]);
    expect(gap).toBe(1500);
    expect(gapText(snap)).toContain("₹1,500 was spent by card");
    store.viewAs!(snap.members.find((m) => m.role === "member")!.id);
    expect(gapText((await store.load())!)).not.toMatch(/card/);
  });

  it("says nothing when the two agree, and is right either way when they do not", async () => {
    const snap = (await sampleStore().load())!;
    const cash = { cardPlanned: 0, cardSpent: 0, fromPurse: 0, added: 0 };
    expect(gapText({ ...snap, cash })).toBe("");
    expect(gapText({ ...snap, cash: { ...cash, added: 400 } })).toBe("The purse has ₹400 more than the baskets add up to.");
    expect(gapText({ ...snap, cash: { ...cash, fromPurse: 400 } })).toBe("The baskets add up to ₹400 more than the purse has.");
  });

  it("puts the most pressing reminder first", () => {
    expect(reminderOrder({ over: true, due: true, near: true, sub: true, tour: true })).toEqual(["over", "due", "tour", "sub"]);
    expect(reminderOrder({ over: false, due: true, near: false, sub: true, tour: true })).toEqual(["tour", "due", "sub"]);
    expect(reminderOrder({ over: false, due: false, near: false, sub: false, tour: false })).toEqual([]);
  });
});
