// Sarvam's Malayalam voice often reads "1,450" as 1,499 or 1,409. Written in words, amounts that end in fifty are read correctly. Other amounts are read correctly as digits.
/** 1 to 9 thousand, ready for more to follow. */
const THOUSANDS = ["", "ആയിരത്തി", "രണ്ടായിരത്തി", "മൂവായിരത്തി", "നാലായിരത്തി", "അയ്യായിരത്തി", "ആറായിരത്തി", "ഏഴായിരത്തി", "എണ്ണായിരത്തി", "ഒമ്പതിനായിരത്തി"];
/** 10 to 19 thousand. */
const TEENS = ["പതിനായിരത്തി", "പതിനൊന്നായിരത്തി", "പന്ത്രണ്ടായിരത്തി", "പതിമൂവായിരത്തി", "പതിനാലായിരത്തി", "പതിനയ്യായിരത്തി", "പതിനാറായിരത്തി", "പതിനേഴായിരത്തി", "പതിനെണ്ണായിരത്തി", "പത്തൊമ്പതിനായിരത്തി"];
/** 20, 30 … 90 thousand, and how each begins 21, 31 … 91. */
const TENS = ["", "", "ഇരുപതിനായിരത്തി", "മുപ്പതിനായിരത്തി", "നാൽപ്പതിനായിരത്തി", "അമ്പതിനായിരത്തി", "അറുപതിനായിരത്തി", "എഴുപതിനായിരത്തി", "എൺപതിനായിരത്തി", "തൊണ്ണൂറായിരത്തി"];
const BEGIN = ["", "", "ഇരുപത്തി", "മുപ്പത്തി", "നാൽപ്പത്തി", "അമ്പത്തി", "അറുപത്തി", "എഴുപത്തി", "എൺപത്തി", "തൊണ്ണൂറ്റി"];
const JOINED = ["", "യൊന്നായിരത്തി", "രണ്ടായിരത്തി", "മൂവായിരത്തി", "നാലായിരത്തി", "യയ്യായിരത്തി", "യാറായിരത്തി", "യേഴായിരത്തി", "യെണ്ണായിരത്തി", "യൊമ്പതിനായിരത്തി"];
const HUNDREDS = ["", "നൂറ്റി", "ഇരുന്നൂറ്റി", "മുന്നൂറ്റി", "നാനൂറ്റി", "അഞ്ഞൂറ്റി", "അറുനൂറ്റി", "എഴുനൂറ്റി", "എണ്ണൂറ്റി", "തൊള്ളായിരത്തി"];

const thousands = (n: number) => {
  const ten = Math.floor(n / 10), one = n % 10;
  return n < 10 ? THOUSANDS[n] : n < 20 ? TEENS[one] : one ? BEGIN[ten] + JOINED[one] : TENS[ten];
};
/** 150, 1,450, 2,27,650 … up to a crore. */
export const endsInFifty = (n: number) => [
  n >= 1_00_000 && `${Math.floor(n / 1_00_000) === 1 ? "ഒരു" : Math.floor(n / 1_00_000)} ലക്ഷത്തി`, thousands(Math.floor(n / 1000) % 100), HUNDREDS[Math.floor(n / 100) % 10], "അമ്പത്",
].filter(Boolean).join(" ");

export const malayalamAmounts = (text: string) =>
  text.replace(/(?<![\d,.])[\d,]*\d(?= രൂപ)/g, (digits) => {
    const n = Number(digits.replace(/,/g, ""));
    return n % 100 === 50 && n > 100 && n < 1_00_00_000 ? endsInFifty(n) : digits;
  });
