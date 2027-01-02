import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { zero } from "../lib/money";
import { csvOf, monthBefore, type MonthData, reportOf } from "../lib/report";
import { sampleStore } from "../lib/sample";
import { LANGS, readSay, sentence } from "../lib/say";
import type { Member, Purchase } from "../lib/store";

// Early in a month the sample family has bought very little, so the day is fixed.
beforeAll(() => { vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-28T06:00:00Z") }); });
afterAll(() => { vi.useRealTimers(); });

const head: Member = { id: "h", name: "Meena", role: "head" };
const child: Member = { id: "c", name: "Divya", role: "member" };
let n = 0;
const buy = (amount: number, category: Purchase["category"], date: string, more: Partial<Purchase> = {}): Purchase =>
  ({ id: String(n++), userId: "h", label: "Thing", amount, category, feeling: null, date, billId: null, lenderId: null, nextStatement: false, accountId: null, ...more });
const limits = { ...zero(), food: 1000, bills_other: 5000 };
const data = (purchases: Purchase[], before: Purchase[] = []): MonthData => ({ purchases, before, limits, first: null });

describe("your month", () => {
  it("steps back over a new year", () => {
    expect(monthBefore("2027-01-15")).toBe("2026-12-01");
    expect(monthBefore("2026-12-01")).toBe("2026-11-01");
  });
  it("compares whole months, but only the same days while a month is going", () => {
    const d = data([buy(300, "food", "2026-12-05")], [buy(100, "food", "2026-11-05"), buy(500, "food", "2026-11-28")]);
    expect(reportOf(d, head, "2026-12-01", "2026-12-10")).toMatchObject({ soFar: true, change: 200 });
    expect(reportOf(d, head, "2026-12-01", "2027-01-10")).toMatchObject({ soFar: false, change: -300 });
  });
  it("compares nothing when the month before is empty", () => {
    const r = reportOf(data([buy(300, "food", "2026-12-05")]), head, "2026-12-01", "2026-12-10");
    expect([r.change, r.baskets[0].change, r.say.change]).toEqual([null, null, null]);
  });
  it("gives a Member only their own purchases and no budget", () => {
    const d = data([buy(5000, "bills_other", "2026-12-01"), buy(40, "food", "2026-12-02", { userId: "c" })]);
    expect(reportOf(d, child, "2026-12-01", "2026-12-10")).toMatchObject({ total: 40, budget: null, byCard: 0, say: { own: true, left: null } });
  });
  it("adds up only your own moods", () => {
    const d = data([
      buy(100, "food", "2026-12-01", { feeling: "stressed" }), buy(50, "fun", "2026-12-02", { feeling: "stressed" }),
      buy(75, "food", "2026-12-03", { feeling: "happy" }), buy(75, "fun", "2026-12-03", { feeling: "happy" }), buy(999, "food", "2026-12-04", { feeling: "sad", userId: "c" })]);
    const { moods } = reportOf(d, head, "2026-12-01", "2026-12-10");
    expect(moods).toEqual([{ feeling: "stressed", count: 2, amount: 150, mostly: "food" }, { feeling: "happy", count: 2, amount: 150, mostly: null }]);
  });
  it("keeps bills out of the biggest purchases", () => {
    const { biggest } = reportOf(data([buy(5000, "bills_other", "2026-12-01"), buy(10, "food", "2026-12-02"), buy(30, "fun", "2026-12-02")]), head, "2026-12-01", "2026-12-10");
    expect(biggest.map((p) => p.amount)).toEqual([30, 10]);
  });
});

describe("the sample family", () => {
  it("has two full months to look back on, and hides what each person may not see", async () => {
    const store = sampleStore();
    const snap = (await store.load())!;
    const last = monthBefore(snap.date);
    const got = await store.report(last);
    const r = reportOf(got, snap.me, last, snap.date);
    expect(r).toMatchObject({ total: 49200, budget: 50000, change: 600, byCard: 2400 });
    expect(r.moods.find((m) => m.feeling === "stressed")).toEqual({ feeling: "stressed", count: 6, amount: 2280, mostly: "food" });
    expect(got.purchases.every((p) => p.userId === snap.me.id || p.feeling === null)).toBe(true);
    expect(snap.purchases.every((p) => p.userId === snap.me.id || p.feeling === null)).toBe(true);
    store.viewAs!("sample-member");
    expect((await store.report(last)).purchases.every((p) => p.userId === "sample-member")).toBe(true);
  });
  it("keeps someone's mood when the head corrects their purchase", async () => {
    const store = sampleStore();
    const { purchases } = (await store.load())!;
    const { id, label, category, date, lenderId, nextStatement, accountId } = purchases.find((p) => p.label === "Movie")!;
    await store.editPurchase(id, { label, amount: 650, category, feeling: undefined, date, lenderId, nextStatement, accountId });
    store.viewAs!("sample-member");
    expect((await store.load())!.purchases.find((p) => p.id === id)).toMatchObject({ amount: 650, feeling: "happy" });
  });
});

describe("the spreadsheet", () => {
  const names = { who: () => "Meena", paidWith: () => "Cash" };
  const list = [buy(40.5, "food", "2026-12-02", { label: 'Tea, "special"', feeling: "tired" }), buy(10, "food", "2026-12-01", { label: "=1+1" })];
  it("is in date order, quoted, and never runs a label as a formula", () => {
    expect(csvOf(list, names, "h", false).split("\r\n")).toEqual([
      "\uFEFFDate,What,Basket,Amount (₹),Who,Paid with", "2026-12-01,'=1+1,Food,10,Meena,Cash", '2026-12-02,"Tea, ""special""",Food,40.5,Meena,Cash', ""]);
  });
  it("adds moods only when asked, and no cards for a Member", () => {
    expect(csvOf(list, names, "h", true)).toContain(",tired");
    expect(csvOf(list, { ...names, paidWith: null }, "h", false)).not.toContain("Paid with");
  });
});

describe("the spoken summary", () => {
  const say = { type: "report" as const, month: 1, soFar: false, own: false, spent: 49200, left: -800, change: { category: "food" as const, amount: 1200 } };
  it("reads naturally", () => {
    expect(sentence(say, "en")).toBe("In January, the family spent 49,200 rupees. That's 800 rupees over the budget. Spending on food was 1,200 rupees more than in December.");
    expect(sentence({ ...say, soFar: true, own: true, left: null, change: { category: "fun", amount: -50 } }, "en")).toBe("So far this month, you spent 49,200 rupees. Spending on fun was 50 rupees less than by this day last month.");
  });
  it("holds the right numbers in every language, and is accepted by the server", () => {
    for (const lang of LANGS) for (const soFar of [true, false]) for (const own of [true, false]) {
      const s = { ...say, soFar, own };
      expect(readSay({ lang, say: s })).toEqual({ lang, say: s });
      expect(sentence(s, lang).match(/[\d,]*\d/g)).toEqual(["49,200", "800", "1,200"]);
      expect(sentence(s, lang)).not.toMatch(/undefined|null|NaN/);
    }
  });
  it("refuses anything else, and never passes a mood on", () => {
    for (const bad of [{ month: 13 }, { month: "May" }, { soFar: 1 }, { spent: -1 }, { left: "x" }, { change: { category: "hi", amount: 1 } }]) expect(readSay({ lang: "en", say: { ...say, ...bad } })).toBeNull();
    expect(readSay({ lang: "en", say: { ...say, moods: ["sad"] } })!.say).toEqual(say);
  });
});
