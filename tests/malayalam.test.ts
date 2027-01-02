import { expect, it } from "vitest";
import { aloud } from "../lib/aloud";
import { endsInFifty, malayalamAmounts } from "../lib/malayalam";

it("writes only amounts ending in fifty as words", () => {
  expect(malayalamAmounts("ഫുഡ് ബജറ്റിൽ ഇനി 1,450 രൂപ ഉണ്ട്. പേഴ്സിൽ 26,000 രൂപ കാണും.")).toBe("ഫുഡ് ബജറ്റിൽ ഇനി ആയിരത്തി നാനൂറ്റി അമ്പത് രൂപ ഉണ്ട്. പേഴ്സിൽ 26,000 രൂപ കാണും.");
  for (const same of ["50 രൂപ", "1,451 രൂപ", "1,450.5 രൂപ", "0.50 രൂപ", "1,250 റിക്വസ്റ്റ്"]) expect(malayalamAmounts(same)).toBe(same);
  expect(aloud("1,450 രൂപ", "ml")).toBe("ആയിരത്തി നാനൂറ്റി അമ്പത് രൂപ");
  expect(aloud("1,450 rupees", "en")).toBe("1,450 rupees");
});
it("knows the thousands and lakhs", () => {
  expect([150, 1050, 12350, 20050, 27650, 95950, 100050, 227650].map(endsInFifty)).toEqual([
    "നൂറ്റി അമ്പത്", "ആയിരത്തി അമ്പത്", "പന്ത്രണ്ടായിരത്തി മുന്നൂറ്റി അമ്പത്", "ഇരുപതിനായിരത്തി അമ്പത്", "ഇരുപത്തിയേഴായിരത്തി അറുനൂറ്റി അമ്പത്", "തൊണ്ണൂറ്റിയയ്യായിരത്തി തൊള്ളായിരത്തി അമ്പത്", "ഒരു ലക്ഷത്തി അമ്പത്", "2 ലക്ഷത്തി ഇരുപത്തിയേഴായിരത്തി അറുനൂറ്റി അമ്പത്",
  ]);
  for (let n = 150; n < 1_00_000; n += 100) expect(endsInFifty(n)).not.toMatch(/undefined|\d/);
});
