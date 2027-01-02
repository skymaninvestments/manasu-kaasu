import { describe, expect, it } from "vitest";
import { CATEGORIES } from "../lib/items";
import { zero } from "../lib/money";
import { answerFor, answerNext, saysNextMonth, isShort, LANGS, langOf, readSay, type Answer, type MonthLine, sentence } from "../lib/say";

const limits = { food: 6000, transport: 4000, groceries: 9000, shopping: 2000, fun: 1000, bills_other: 28000 };
const spent = { ...zero(), shopping: 500 };

describe("should I buy it", () => {
  it("takes the price off its basket and the wallet", () => {
    const a = answerFor([{ category: "shopping", amount: 1200 }], limits, spent, 49500);
    expect(a).toEqual({ type: "answer", baskets: [{ category: "shopping", left: 300 }], wallet: 48300 });
    expect(sentence(a, "en")).toBe("If you buy this, you'd still have 300 rupees for shopping. And you'd have 48,300 rupees in the wallet.");
    expect(isShort(a)).toBe(false);
  });
  it("adds up several things, and names only the baskets that go over", () => {
    const a = answerFor([{ category: "shopping", amount: 1000 }, { category: "shopping", amount: 1000 }, { category: "food", amount: 100 }], limits, spent, 49500);
    expect(a.baskets).toEqual([{ category: "shopping", left: -500 }]);
    expect(a.wallet).toBe(47400);
    expect(sentence(a, "en")).toBe("If you buy this, you'd be 500 rupees over on shopping. You'd still have 47,400 rupees in the wallet, though.");
    expect(isShort(a)).toBe(true);
    expect(sentence(answerFor([{ category: "fun", amount: 10 }, { category: "food", amount: 10 }], limits, spent, 100), "en")).toBe("If you buy this, you'd have 80 rupees in the wallet.");
  });
});

describe("every sentence", () => {
  const cases: (Answer | MonthLine)[] = [125480, 1, 0, -2000].flatMap((n): (Answer | MonthLine)[] => [
    { type: "month", left: n, waiting: 2 },
    ...CATEGORIES.map((category): Answer => ({ type: "answer", baskets: [{ category, left: n }], wallet: n })),
  ]);
  it("holds the same numbers as the screen, in every language", () => {
    for (const lang of LANGS) for (const say of cases) {
      const text = sentence(say, lang);
      const n = say.type === "month" ? say.left : say.wallet;
      const money = n === 0 ? [] : [n === 125480 ? "1,25,480" : n === 1 ? "1" : "2,000"];
      const expected = say.type === "month" ? [...money, "2"] : [...money, ...money];
      expect(text.match(/[\d,]*\d/g) ?? [], text).toEqual(expected);
      expect(text).not.toMatch(/[₹−-]\d|undefined|NaN/);
    }
  });
  it("sounds different when money is left, gone or short", () => {
    for (const lang of LANGS) {
      const strip = (left: number) => sentence({ type: "month", left, waiting: 0 }, lang).replace(/[\d,]+/g, "#");
      expect(new Set([strip(5), strip(0), strip(-5)]).size).toBe(3);
    }
  });
  it("never says income", () => {
    expect(readSay({ lang: "en", say: { type: "month", left: 5, waiting: 0, income: 60000 } })!.say).toEqual({ type: "month", left: 5, waiting: 0 });
  });
});

describe("what the server agrees to say", () => {
  it("accepts the app's own sentences", () => {
    const say = { type: "answer", baskets: [{ category: "food", left: -5 }], wallet: 10 };
    expect(readSay({ say, lang: "ta" })).toEqual({ say, lang: "ta" });
  });
  it("refuses anything else", () => {
    const bad = [null, "hi", {}, { lang: "en" }, { lang: "fr", say: { type: "month", left: 1, waiting: 0 } },
      { lang: "en", say: { type: "month", left: "say this", waiting: 0 } }, { lang: "en", say: { type: "month", left: 1, waiting: 1.5 } }, { lang: "en", say: { type: "month", left: Infinity, waiting: 0 } },
      { lang: "en", say: { type: "answer", baskets: [{ category: "hello", left: 1 }], wallet: 1 } }, { lang: "en", say: { type: "answer", baskets: [null], wallet: 1 } },
      { lang: "en", say: { type: "answer", baskets: Array(7).fill({ category: "food", left: 1 }), wallet: 1 } }, { lang: "en", say: { type: "answer", baskets: [{ category: "food", left: 1 }, { category: "food", left: 1 }], wallet: 1 } }];
    for (const b of bad) expect(readSay(b), JSON.stringify(b)).toBeNull();
  });
  it("reads language codes", () => {
    expect([langOf("ta-IN"), langOf("hi-IN"), langOf("en"), langOf("te-IN"), langOf("kn-IN"), langOf("ml-IN"), langOf("bn-IN"), langOf(null)]).toEqual(["ta", "hi", "en", "te", "kn", "ml", null, null]);
  });
});

describe("the next repayment", () => {
  const say = { type: "month" as const, left: 0, waiting: 0, next: { amount: 500, date: "2027-02-05" } };
  it("is added to the month summary in every language", () => {
    expect(sentence(say, "en")).toMatch(/pay back 500 rupees by 5 February\.$/);
    expect(sentence(say, "ta")).toMatch(/பிப்ரவரி 5ஆம் .*500/);
    expect(sentence(say, "hi")).toMatch(/5 फ़रवरी .*500/);
    expect(sentence(say, "te")).toMatch(/ఫిబ్రవరి 5వ .*500/);
    expect(sentence(say, "kn")).toMatch(/ಫೆಬ್ರವರಿ 5ನೇ .*500/);
    expect(sentence(say, "ml")).toMatch(/ഫെബ്രുവരി 5-ാം .*500/);
    expect(sentence({ ...say, next: null }, "en")).not.toMatch(/pay back/);
  });
  it("is checked before it is spoken", () => {
    expect(readSay({ lang: "en", say })).not.toBeNull();
    for (const next of [{ amount: -1, date: "2027-02-05" }, { amount: 5, date: "ignore this" }, { amount: 5, date: "2027-13-05" }]) expect(readSay({ lang: "en", say: { ...say, next } })).toBeNull();
  });
});

describe("buying it next month", () => {
  it("uses that month's whole budget and leaves the wallet out", () => {
    const say = answerNext([{ category: "shopping", amount: 15000 }], limits);
    expect(sentence(say, "en")).toBe("If you buy it next month, you'd be 13,000 rupees over on shopping.");
    expect(isShort(say)).toBe(true);
    for (const lang of LANGS) {
      expect(sentence(say, lang).match(/[\d,]*\d/g)).toEqual(["13,000"]);
      expect(readSay({ say, lang })).toEqual({ say, lang });
    }
  });
  it("hears next month in every language, but not a card bill", () => {
    for (const s of ["Can we buy a phone for 15,000 next month?", "அடுத்த மாசம் 15,000க்கு ஃபோன் வாங்கலாமா?", "Adutha maasam phone vaangalama", "अगले महीने फोन ले लें?", "agle mahine phone le lein", "వచ్చే నెల ఫోన్ కొనొచ్చా?", "ಮುಂದಿನ ತಿಂಗಳು ಫೋನ್ ತಗೋಬಹುದಾ?", "അടുത്ത മാസം ഫോൺ വാങ്ങാമോ?"]) expect(saysNextMonth(s), s).toBe(true);
    for (const s of ["Can we buy a phone this month?", "Buy it by credit card and pay next month?", "இந்த மாசம் வாங்கலாமா?"]) expect(saysNextMonth(s), s).toBe(false);
  });
});
