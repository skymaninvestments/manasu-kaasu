import { describe, expect, it, vi } from "vitest";
import { CATEGORIES } from "../lib/items";
import { lookUp, type Question, readQuestion, savingNow, typedLang } from "../lib/look";
import { sum } from "../lib/money";
import { sampleStore } from "../lib/sample";
import { LANGS, type Look, readSay, sentence } from "../lib/say";
import { purseOf } from "../lib/snap";
import { understand } from "../worker/sarvam";

const q = (rest: Partial<Question>): Question => ({ ask: "left", category: null, lastMonth: false, mine: false, ...rest });
const on = async (date: string, viewer?: string) => {
  vi.useFakeTimers({ now: new Date(`${date}T06:00:00Z`) });
  const store = sampleStore();
  if (viewer) store.viewAs!(viewer);
  const snap = (await store.load())!;
  vi.useRealTimers();
  return { store, snap };
};

describe("questions about our own money", () => {
  it("answers with the numbers on the screen", async () => {
    const { snap } = await on("2026-12-26");
    const food = lookUp(q({ category: "food" }), snap);
    expect(food.amount).toBe(sum([snap.limits.food, -snap.spent.food]));
    expect(lookUp(q({}), snap).amount).toBe(purseOf(snap).left);
    expect(lookUp(q({ ask: "today" }), snap).amount).toBe(purseOf(snap).safePerDay);
    const spent = lookUp(q({ ask: "spent" }), snap);
    expect(spent.amount).toBe(sum(CATEGORIES.map((c) => snap.spent[c])));
    expect(sum([spent.amount, spent.left!])).toBe(50000);
  });
  it("keeps 'I' and 'we' apart, and last month from this one", async () => {
    const { snap } = await on("2026-12-26");
    const mine = lookUp(q({ ask: "spent", category: "food", mine: true }), snap);
    expect(mine).toMatchObject({ own: true, left: null, amount: sum(snap.purchases.filter((p) => p.userId === snap.me.id && p.category === "food").map((p) => p.amount)) });
    const earlier = [{ ...snap.purchases[0], category: "food" as const, amount: 70 }, { ...snap.purchases[0], category: "fun" as const, amount: 5 }];
    expect(lookUp(q({ ask: "spent", category: "food", lastMonth: true }), snap, earlier)).toMatchObject({ month: 11, amount: 70, left: null });
  });
  it("tells a member only their own past spending", async () => {
    const { snap } = await on("2026-01-10", "sample-member");
    const other = { ...snap.purchases[0], userId: "sample-head", amount: 999 }, own = { ...other, userId: snap.me.id, amount: 10 };
    expect(lookUp(q({ ask: "spent", lastMonth: true }), snap, [other, own])).toMatchObject({ own: true, amount: 10, month: 12 });
    expect(savingNow(snap)).toEqual({ goal: 0, kept: 0 });
  });
  it("takes overspending off the savings, after the unplanned money", async () => {
    const { snap } = await on("2026-12-26");
    expect(savingNow(snap)).toEqual({ goal: 7000, kept: 7000 });
    const over = { ...snap, spent: { ...snap.spent, shopping: snap.spent.shopping + purseOf(snap).left + 4000 } };
    expect(savingNow(over)).toEqual({ goal: 7000, kept: 6000 }); // 3,000 was not planned for anything.
  });
  it("says every number once, in every language, and the server accepts it", () => {
    for (const lang of LANGS) for (const amount of [1180, 0, -1180]) for (const category of [null, "food"] as const) {
      for (const ask of ["left", "spent", "today", "saving"] as const) {
        if (amount < 0 && ask !== "left") continue;
        const look: Look = { type: "look", ask, category, month: null, own: false, amount, left: ask === "spent" ? 2500 : null };
        const text = sentence(look, lang);
        expect(text).not.toMatch(/undefined|NaN|null/);
        expect(text.match(/[\d,]*\d/g) ?? []).toEqual([...(amount || ask === "spent" ? [amount ? "1,180" : "0"] : []), ...(ask === "spent" ? ["2,500"] : [])]);
        expect(readSay({ say: look, lang })).toEqual({ say: look, lang });
      }
    }
    const ok = { type: "look", ask: "left", category: "food", month: null, own: false, amount: 5, left: null };
    for (const bad of [{ ask: "steal" }, { category: "hello" }, { month: 13 }, { amount: "x" }, { own: 1 }, { ask: "spent", amount: -1 }]) expect(readSay({ say: { ...ok, ...bad }, lang: "en" })).toBeNull();
  });
});

describe("reading the question", () => {
  it("never answers a different question", () => {
    const raw = { question: "spent", basket: "food", when: "this_month", who: "family" };
    expect(readQuestion(raw)).toEqual({ ask: "spent", category: "food", lastMonth: false, mine: false });
    expect(readQuestion({ ...raw, question: "none" })).toBeNull();
    for (const odd of [{ when: "other" }, { who: "other" }, { basket: "other" }, { basket: undefined }, { question: "left", when: "last_month" }]) expect(readQuestion({ ...raw, ...odd })).toBe("other");
    expect(() => readQuestion({ question: "delete" })).toThrow();
  });
  it("asks Sarvam a second time only when there is no amount, and survives a failure", async () => {
    const say = (content: string) => Response.json({ choices: [{ message: { content } }] });
    const items = (amount: number) => `{"items":[{"kind":"ask","label":"Phone","quantity":1,"unit_amount":${amount},"category":"shopping","feeling":"not_said"}],"feeling":"not_said"}`;
    const priced = vi.fn(async () => say(items(500)));
    vi.stubGlobal("fetch", priced);
    expect((await understand("k", "phone at 500, ok?")).items[0].amount).toBe(500);
    expect(priced).toHaveBeenCalledTimes(1);
    vi.stubGlobal("fetch", vi.fn().mockImplementationOnce(async () => say(items(0))).mockImplementation(async () => new Response("{}", { status: 500 })));
    const kept = await understand("k", "Can we afford a phone?");
    expect(kept).toMatchObject({ items: [{ label: "Phone", amount: null }] });
    expect(kept.question).toBeUndefined();
    vi.unstubAllGlobals();
  });
});

it("keeps the card for something paid without a price", async () => {
  const replies = ['{"items":[{"kind":"purchase","label":"School fees","quantity":1,"unit_amount":0,"category":"bills_other","feeling":"not_said"}],"feeling":"not_said"}', '{"question":"other","basket":"bills_other","when":"this_month","who":"family"}'];
  const stub = () => { let n = 0; vi.stubGlobal("fetch", vi.fn(async () => Response.json({ choices: [{ message: { content: replies[n++] } }] }))); };
  stub();
  expect((await understand("k", "School fees kattiten")).items).toHaveLength(1);
  replies[1] = replies[1].replace("other", "spent");
  stub();
  expect((await understand("k", "School fees kattiten")).question).toBeUndefined();
  replies[1] = replies[1].replace("spent", "other");
  stub();
  expect((await understand("k", "Who paid the school fees?")).question).toBe("other");
  vi.unstubAllGlobals();
});

it("knows the language someone typed in", () => {
  const cases: [string, string | null][] = [["Can we buy shoes for 2,500?", "en"], ["2,500 ரூபாக்கு ஷூ வாங்கலாமா?", "ta"], ["2500 के जूते ले लूँ क्या?", "hi"], ["Shoe vaangalama 2500", "ta"], ["2500 ke joote le loon kya", "hi"],
    ["ఫుడ్ కి ఎంత మిగిలింది?", "te"], ["ಊಟಕ್ಕೆ ಎಷ್ಟು ಉಳಿದಿದೆ?", "kn"], ["ഫുഡിന് എത്ര ബാക്കിയുണ്ട്?", "ml"], ["Auto 120, coffee 40", null]];
  for (const [text, lang] of cases) expect(typedLang(text), text).toBe(lang);
});

it("gives the sample family a believable month on any date", async () => {
  for (let day = 1; day <= 31; day++) {
    const { snap } = await on(`2026-12-${String(day).padStart(2, "0")}`);
    const purse = purseOf(snap);
    expect(purse.status, `day ${day}`).toBe("on_track");
    expect(Math.min(purse.left, purse.safePerDay, ...Object.values(purse.basketLeft)), `day ${day}`).toBeGreaterThanOrEqual(0);
    expect(snap.purchases.every((p) => p.date <= snap.date)).toBe(true);
  }
});
