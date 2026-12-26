import { expect, test } from "vitest";
import { snackFix } from "../worker/sarvam";

test.each([
  ["D 15, வடை 20.", "tea 15, வடை 20."],
  ["T ₹15.", "tea ₹15."],
  ["T15, Vade20.", "tea 15, Vada 20."],
  ["tea15, Vade20.", "tea 15, Vada 20."],
  ["D 15, வட 20.", "tea 15, வடை 20."],
  ["coffee 40, D 15", "coffee 40, tea 15"],
  ["ரெண்டு D 30", "ரெண்டு tea 30"],
])("a lone letter before a price is tea: %s", (heard, meant) => expect(snackFix(heard)).toBe(meant));

test.each(["Vitamin D 240", "Vitamin D tablets 240", "D-Mart-ல ₹1200", "T-shirt 600", "T20 match 900", "T 20 match ticket 900", "BSNL 4G 200", "AT&T 300", "Medicine 240, no, 260.", "வட சென்னை auto 200"])(
  "a letter inside a name is left alone: %s", (heard) => expect(snackFix(heard)).toBe(heard));
