// Sarvam's Kannada voice reads "450" as four hundred: it drops a final fifty. Written in words, every amount is read correctly.
const SMALL = "ಸೊನ್ನೆ ಒಂದು ಎರಡು ಮೂರು ನಾಲ್ಕು ಐದು ಆರು ಏಳು ಎಂಟು ಒಂಬತ್ತು ಹತ್ತು ಹನ್ನೊಂದು ಹನ್ನೆರಡು ಹದಿಮೂರು ಹದಿನಾಲ್ಕು ಹದಿನೈದು ಹದಿನಾರು ಹದಿನೇಳು ಹದಿನೆಂಟು ಹತ್ತೊಂಬತ್ತು".split(" ");
const TENS = ["", "", "ಇಪ್ಪತ್ತ", "ಮೂವತ್ತ", "ನಲವತ್ತ", "ಐವತ್ತ", "ಅರವತ್ತ", "ಎಪ್ಪತ್ತ", "ಎಂಬತ್ತ", "ತೊಂಬತ್ತ"];
/** How 1 to 9 join on to the tens: ಇಪ್ಪತ್ತ + ೊಂದು. */
const JOIN = ["ು", "ೊಂದು", "ೆರಡು", "ಮೂರು", "ನಾಲ್ಕು", "ೈದು", "ಾರು", "ೇಳು", "ೆಂಟು", "ೊಂಬತ್ತು"];
const HUNDREDS = ["", "ನೂರ", "ಇನ್ನೂರ", "ಮುನ್ನೂರ", "ನಾನೂರ", "ಐನೂರ", "ಆರುನೂರ", "ಏಳುನೂರ", "ಎಂಟುನೂರ", "ಒಂಬೈನೂರ"];

export function kannadaNumber(n: number): string {
  if (n < 20) return SMALL[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + JOIN[n % 10];
  if (n < 1000) return HUNDREDS[Math.floor(n / 100)] + (n % 100 ? ` ${kannadaNumber(n % 100)}` : "ು");
  const [size, name, joined] = n < 1_00_000 ? [1000, "ಸಾವಿರ", "ಸಾವಿರದ"] : n < 1_00_00_000 ? [1_00_000, "ಲಕ್ಷ", "ಲಕ್ಷದ"] : [1_00_00_000, "ಕೋಟಿ", "ಕೋಟಿಯ"];
  const rest = n % size;
  return `${kannadaNumber(Math.floor(n / size))} ${rest ? `${joined} ${kannadaNumber(rest)}` : name}`;
}

/** Only amounts change. Dates and counts are read correctly as they are. */
export const kannadaAmounts = (text: string) =>
  text.replace(/([\d,]+)(?:\.(\d+))?(?= ರೂಪಾಯಿ)/g, (_, whole: string, paise?: string) =>
    kannadaNumber(Number(whole.replace(/,/g, ""))) + (paise ? ` ಪಾಯಿಂಟ್ ${[...paise].map((d) => SMALL[Number(d)]).join(" ")}` : ""));
