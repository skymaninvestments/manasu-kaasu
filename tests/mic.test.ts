import { expect, it } from "vitest";
import { micHelp } from "../lib/useRecorder";

const chromeOnIphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/143.0 Mobile/15E148 Safari/604.1";
const safariOnIphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";

it("points each phone to the right switch when the mic is blocked", () => {
  expect(micHelp("NotAllowedError", chromeOnIphone)).toMatch(/Apps, then Chrome/);
  expect(micHelp("NoAnswer", chromeOnIphone)).toMatch(/did not answer.*Apps, then Chrome/);
  expect(micHelp("NotAllowedError", safariOnIphone)).toMatch(/Tap the mic again and choose Allow.*then Safari/);
  expect(micHelp("NotAllowedError", "Android Chrome/143")).toMatch(/for this site/);
});
it("tells other faults apart", () => {
  expect(micHelp("NotReadableError", chromeOnIphone)).toMatch(/Another app/);
  expect(micHelp("SecurityError", chromeOnIphone)).toMatch(/SecurityError/);
});
