import { kannadaAmounts } from "./kannada";
import { malayalamAmounts } from "./malayalam";
import type { Lang } from "./say";
import { tamilAmounts } from "./tamil";

/** The sentence as the voice is given it: some amounts are only read correctly when they are written in words. */
export const aloud = (sentence: string, lang: Lang) =>
  lang === "ta" ? tamilAmounts(sentence) : lang === "kn" ? kannadaAmounts(sentence) : lang === "ml" ? malayalamAmounts(sentence) : sentence;
