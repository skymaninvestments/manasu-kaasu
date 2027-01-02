import { expect, it } from "vitest";
import { ownKind } from "../lib/save";
import { LANGS, readSay, sentence } from "../lib/say";
import { zero } from "../lib/money";
import { answerFor } from "../lib/say";

it("hears a question about the money, even after a wish", () => {
  for (const s of [
    "I want to spend 4000 for a new watch. can you check whether I have the budget for that?", "I want to buy a watch for 4000. Do I have the money?", "Is there budget for a 4000 watch?",
    "I want a watch for 4000. Will it fit my budget?", "I want a watch for 4000, tell me if we can afford it", "I want a 4000 watch. How much will be left?", "I want a watch for 4000, do we have enough?",
    "4000-ku oru watch vaanganum, budget irukka?", "4000 ரூபாய்க்கு ஒரு வாட்ச் வாங்கணும். பட்ஜெட் இருக்கா?", "मुझे 4000 की घड़ी लेनी है, बजट है क्या?", "నాకు 4000 కి వాచ్ కొనాలి. బడ్జెట్ ఉందా చూడు", "ನಾನು 4000ಕ್ಕೆ ವಾಚ್ ತಗೋಬೇಕು. ಬಜೆಟ್ ಇದೆಯಾ ನೋಡು", "എനിക്ക് 4000-ന് ഒരു വാച്ച് വാങ്ങണം. ബജറ്റ് ഉണ്ടോ?",
  ]) for (const role of ["head", "partner", "member"] as const) expect(ownKind("request", s, role), s).toBe("ask");
  expect(ownKind("purchase", "I want to spend 4000 on a watch. Do we have the budget?", "head")).toBe("ask");
});
it("only the head's “is it ok?” is for the wallet", () => {
  const s = "I want to buy a watch for 4000, is it ok?";
  expect([ownKind("request", s, "head"), ownKind("request", s, "member")]).toEqual(["ask", "request"]);
});
it("leaves requests, purchases and budgets alone", () => {
  for (const s of ["I need a new watch, 4000", "Can I have 500 for the school trip?", "Can you give me my pocket money, 500?", "Can I have some money for a book, 200?", "எனக்கு புது ஷூ வேணும் 2000 ரூபாய்", "मुझे 500 रुपये चाहिए"]) expect(ownKind("request", s, "member"), s).toBe("request");
  for (const s of ["I bought a watch for 4000, it was over my budget", "I spent 4000, do we have enough left?", "Watch 4000"]) expect(ownKind("purchase", s, "head"), s).toBe("purchase");
  for (const s of ["Shopping budget 4000", "Set my shopping budget to 4000", "Keep 4000 for shopping this month"]) expect(ownKind("budget", s, "head"), s).toBe("budget");
});
it("begins with yes or no, and the server reads it the same", () => {
  const ask = (amount: number, wallet = 20000) => ({ ...answerFor([{ category: "shopping", amount }], { ...zero(), shopping: 5000 }, zero(), wallet), fits: true as const });
  expect(sentence(ask(4000), "en")).toBe("Yes, that fits the budget. You'd still have 1,000 rupees for shopping. And you'd have 16,000 rupees in the wallet.");
  expect(sentence(ask(6000), "en")).toMatch(/^Hmm, no, that's over the budget\. You'd be 1,000 rupees over on shopping\. You'd still have 14,000 rupees in the wallet, though\.$/);
  expect(sentence(ask(4000, 3000), "en")).toMatch(/^Hmm, no, /);
  for (const lang of LANGS) expect(sentence(readSay({ say: ask(4000), lang })!.say, lang)).toBe(sentence(ask(4000), lang));
});
