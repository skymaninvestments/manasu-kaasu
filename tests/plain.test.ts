import { afterEach, expect, test, vi } from "vitest";
import phrases from "../lib/phrases.json";
import { readPlain } from "../lib/plain";
import { score, type Phrase } from "../lib/score";
import { understand } from "../worker/sarvam";
import extra from "./extra-phrases.json";
import questions from "./question-phrases.json";
import south from "./south-phrases.json";

const brief = (say: string) => readPlain(say)?.items.map((i) => `${i.kind} ${i.label} ${i.amount} ${i.category}`) ?? null;
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test("over every test sentence it may skip, but is never wrong", () => {
  const all = [...phrases, ...extra, ...questions, ...south] as Phrase[];
  const read = all.filter((p) => readPlain(p.say));
  expect(read.filter((p) => !score(p, readPlain(p.say)!).passed).map((p) => p.say)).toEqual([]);
  console.log(`read ${read.length} of ${all.length}`);
});

test.each([
  ["auto 120, coffee 40.", ["purchase Auto ride 120 transport", "purchase Coffee 40 food"]],
  ["tea 15, வடை 20.", ["purchase Tea 15 food", "purchase Vadai 20 food"]],
  ["பால் 60, தயிர் 35.", ["purchase Milk 60 groceries", "purchase Curd 35 groceries"]],
  ["காய்கறி ₹350.", ["purchase Vegetables 350 groceries"]],
  ["petrol ₹500 போட்டேன்.", ["purchase Petrol 500 transport"]],
  ["Swiggy-ல பிரியாணி 280.", ["purchase Biryani 280 food"]],
  ["current bill 1450 கட்டிட்டேன்.", ["purchase Electricity bill 1450 bills_other"]],
  ["₹1800-க்கு headphone வாங்கலாமா?", ["ask Headphones 1800 shopping"]],
  ["2500 ரூபாய்க்கு shoe வாங்கலாமா?", ["ask Shoes 2500 shopping"]],
  ["Can we buy shoes for ₹2,500?", ["ask Shoes 2500 shopping"]],
  ["School bag வேணும், ₹800.", ["request School bag 800 shopping"]],
  ["ಹಾಲು 60, ಮೊಸರು 35", ["purchase Milk 60 groceries", "purchase Curd 35 groceries"]],
  ["ചായ 15, വട 20.", ["purchase Tea 15 food", "purchase Vadai 20 food"]],
  ["Phone 1,20,000", ["purchase Phone 120000 shopping"]],
])("reads %s", (say, want) => expect(brief(say)).toEqual(want));

test.each([
  "Medicine 240, no, 260.", "ரெண்டு coffee 30", "3 idli 45", "two shirts 500 each", "tea vada 40", "coffee", "120", "", "இந்த மாசம் மளிகைக்கு 8000.",
  "Can we keep 1000 for a movie", "coffee 40 romba stressed", "didn't buy shoes 2500", "phone cover 300", "120 auto 40 coffee", "auto 120 coffee", "shoes 0",
])("leaves this to Sarvam: %s", (say) => expect(readPlain(say)).toBeNull());

const reply = (status: number) => vi.fn().mockImplementation(async () => new Response("{}", { status, headers: { "retry-after": "1" } }));
test.each([429, 402, 500])("a simple sentence is still read when Sarvam answers %s, at once", async (status) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const fetch = reply(status);
  vi.stubGlobal("fetch", fetch);
  expect((await understand("key", "auto 120, coffee 40")).items).toHaveLength(2);
  expect(fetch).toHaveBeenCalledTimes(1);
});
test("Sarvam's own reading is used whenever it answers", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ choices: [{ message: { content: '{"items":[{"kind":"purchase","label":"From Sarvam","quantity":1,"unit_amount":120,"category":"transport","feeling":"not_said"}],"feeling":"not_said"}' } }] })));
  expect((await understand("key", "auto 120")).items[0].label).toBe("From Sarvam");
});
