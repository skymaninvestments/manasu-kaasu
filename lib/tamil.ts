// Amounts in spoken Tamil, the way they are said at home: 2,500 is "ரெண்டாயிரத்தி ஐநூறு".
// Read from digits, the voice stops between the parts of a number. Only the voice uses this; the screen keeps the digits.
const ONES = ["", "ஒண்ணு", "ரெண்டு", "மூணு", "நாலு", "அஞ்சு", "ஆறு", "ஏழு", "எட்டு", "ஒம்பது"];
const TEENS = ["பத்து", "பதினொண்ணு", "பன்னெண்டு", "பதிமூணு", "பதினாலு", "பதினஞ்சு", "பதினாறு", "பதினேழு", "பதினெட்டு", "பத்தொம்பது"];
const TENS = ["", "", "இருபது", "முப்பது", "நாப்பது", "அம்பது", "அறுபது", "எழுபது", "எண்பது", "தொண்ணூறு"];
/** The same tens with something after them. The last sign goes when a vowel follows: இருபத்தி + அஞ்சு = இருபத்தஞ்சு. */
const TENS_AND = ["", "", "இருபத்தி", "முப்பத்தி", "நாப்பத்தி", "அம்பத்தி", "அறுபத்தி", "எழுபத்தி", "எண்பத்தி", "தொண்ணூத்தி"];
const HUNDREDS = ["", "நூறு", "இருநூறு", "முன்னூறு", "நானூறு", "ஐநூறு", "அறுநூறு", "எழுநூறு", "எண்ணூறு", "தொள்ளாயிரம்"];
const HUNDREDS_AND = ["", "நூத்தி", "இருநூத்தி", "முன்னூத்தி", "நானூத்தி", "ஐநூத்தி", "அறுநூத்தி", "எழுநூத்தி", "எண்ணூத்தி", "தொள்ளாயிரத்தி"];
const VOWEL: Record<string, string> = { "அ": "", "ஆ": "ா", "ஏ": "ே", "எ": "ெ", "ஒ": "ொ" };

function below100(n: number): string {
  if (n < 10) return ONES[n];
  if (n < 20) return TEENS[n - 10];
  const one = ONES[n % 10], ten = Math.floor(n / 10);
  if (!one) return TENS[ten];
  const sign = VOWEL[one[0]];
  return sign === undefined ? TENS_AND[ten] + one : TENS_AND[ten].slice(0, -1) + sign + one.slice(1);
}

function thousands(n: number): string {
  if (n === 1) return "ஆயிரம்";
  if (n === 3) return "மூவாயிரம்";
  if (n === 5) return "ஐயாயிரம்";
  return `${below100(n).slice(0, -1)}ாயிரம்`;
}

/** A whole number from 1 up. */
export function tamilNumber(n: number): string {
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000), lakh = Math.floor(n / 100_000) % 100, thousand = Math.floor(n / 1000) % 100, hundred = Math.floor(n / 100) % 10, rest = n % 100;
  if (crore) parts.push(`${crore === 1 ? "ஒரு" : tamilNumber(crore)} ${n % 10_000_000 ? "கோடியே" : "கோடி"}`);
  if (lakh) parts.push(`${lakh === 1 ? "ஒரு" : below100(lakh)} ${n % 100_000 ? "லட்சத்தி" : "லட்சம்"}`);
  if (thousand) parts.push(n % 1000 ? thousands(thousand).replace(/ம்$/, "த்தி") : thousands(thousand));
  if (hundred) parts.push(rest ? HUNDREDS_AND[hundred] : HUNDREDS[hundred]);
  if (rest) parts.push(below100(rest));
  return parts.join(" ");
}

/** 5 becomes "அஞ்சாம்", as in the 5th. */
export const tamilDay = (n: number) => `${below100(n).slice(0, -1)}ாம்`;

/** ₹45.50 becomes "நாப்பத்தஞ்சு ரூபாய் அம்பது பைசா". */
export function tamilMoney(n: number): string {
  const paise = Math.round(Math.abs(n) * 100), rupees = Math.floor(paise / 100), rest = paise % 100;
  return [(rupees || !rest) && `${rupees ? (rupees === 1 ? "ஒரு" : tamilNumber(rupees)) : "பூஜ்ஜியம்"} ரூபாய்`, rest && `${below100(rest)} பைசா`].filter(Boolean).join(" ");
}

/** The app's sentence with its amounts, days and counts in words. */
export const tamilAmounts = (sentence: string) => sentence
  .replace(/([\d,]*\d(?:\.\d+)?) ரூபாய்/g, (_, n: string) => tamilMoney(Number(n.replaceAll(",", ""))))
  .replace(/(\d+)ஆம்/g, (_, n: string) => tamilDay(Number(n)))
  .replace(/(\d+) request/g, (_, n: string) => `${tamilNumber(Number(n))} request`);
