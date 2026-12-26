import { expect, test } from "vitest";
import { kannadaAmounts, kannadaNumber } from "../lib/kannada";

test.each([[0, "ಸೊನ್ನೆ"], [15, "ಹದಿನೈದು"], [50, "ಐವತ್ತು"], [35, "ಮೂವತ್ತೈದು"], [100, "ನೂರು"], [450, "ನಾನೂರ ಐವತ್ತು"], [1450, "ಒಂದು ಸಾವಿರದ ನಾನೂರ ಐವತ್ತು"], [18000, "ಹದಿನೆಂಟು ಸಾವಿರ"], [125480, "ಒಂದು ಲಕ್ಷದ ಇಪ್ಪತ್ತೈದು ಸಾವಿರದ ನಾನೂರ ಎಂಬತ್ತು"]])(
  "%s in words", (n, words) => expect(kannadaNumber(n)).toBe(words));
test("only amounts change", () => {
  expect(kannadaAmounts("2 ರಿಕ್ವೆಸ್ಟ್. ಜನವರಿ 5ನೇ ತಾರೀಖಿನೊಳಗೆ 1,250 ರೂಪಾಯಿ")).toBe("2 ರಿಕ್ವೆಸ್ಟ್. ಜನವರಿ 5ನೇ ತಾರೀಖಿನೊಳಗೆ ಒಂದು ಸಾವಿರದ ಇನ್ನೂರ ಐವತ್ತು ರೂಪಾಯಿ");
  expect(kannadaAmounts("450.5 ರೂಪಾಯಿ")).toBe("ನಾನೂರ ಐವತ್ತು ಪಾಯಿಂಟ್ ಐದು ರೂಪಾಯಿ");
});
test("no two numbers sound the same", () => {
  const said = Array.from({ length: 1200 }, (_, n) => kannadaNumber(n));
  expect(new Set(said).size).toBe(1200);
  expect(said.join()).not.toMatch(/undefined/);
});
