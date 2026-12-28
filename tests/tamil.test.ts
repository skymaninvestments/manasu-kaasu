import { expect, test } from "vitest";
import { tamilAmounts, tamilMoney, tamilNumber } from "../lib/tamil";

test.each([[2500, "ரெண்டாயிரத்தி ஐநூறு"], [120, "நூத்தி இருபது"], [35, "முப்பத்தஞ்சு"], [22, "இருபத்திரெண்டு"], [99, "தொண்ணூத்தொம்பது"], [900, "தொள்ளாயிரம்"], [1000, "ஆயிரம்"], [1450, "ஆயிரத்தி நானூத்தி அம்பது"], [5930, "ஐயாயிரத்தி தொள்ளாயிரத்தி முப்பது"], [125480, "ஒரு லட்சத்தி இருபத்தஞ்சாயிரத்தி நானூத்தி எண்பது"], [10_000_000, "ஒரு கோடி"]])(
  "%s in words", (n, words) => expect(tamilNumber(n)).toBe(words));
test("rupees and paise", () => {
  expect([0, 1, 45.5, 0.75, -700].map(tamilMoney)).toEqual(["பூஜ்ஜியம் ரூபாய்", "ஒரு ரூபாய்", "நாப்பத்தஞ்சு ரூபாய் அம்பது பைசா", "எழுபத்தஞ்சு பைசா", "எழுநூறு ரூபாய்"]);
});
test("amounts, days and counts change, and nothing else", () => {
  expect(tamilAmounts("இந்த மாசம் plan பண்ண இன்னும் 1,250 ரூபாய் இருக்கு. 2 request waiting-ல இருக்கு. அடுத்து ஜனவரி 5ஆம் தேதிக்குள்ள 450.50 ரூபாய் கட்டணும்."))
    .toBe("இந்த மாசம் plan பண்ண இன்னும் ஆயிரத்தி இருநூத்தி அம்பது ரூபாய் இருக்கு. ரெண்டு request waiting-ல இருக்கு. அடுத்து ஜனவரி அஞ்சாம் தேதிக்குள்ள நானூத்தி அம்பது ரூபாய் அம்பது பைசா கட்டணும்.");
});
test("no two numbers sound the same", () => {
  const said = [...Array.from({ length: 12_000 }, (_, i) => i + 1), 100_000, 101_000, 1_100_000, 10_100_000, 10_000_000_000].map(tamilNumber);
  expect(new Set(said).size).toBe(said.length);
  expect(said.join()).not.toMatch(/undefined|\s\s/);
});
