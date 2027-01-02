import { expect, test } from "vitest";
import { gaps, tighten, toWav } from "../lib/tighten";

const RATE = 24_000;
/** Seconds of sound and silence in turn. */
const clip = (...parts: number[]) => Float32Array.from(parts.flatMap((s, n) => Array.from({ length: Math.round(s * RATE) }, (_, i) => (n % 2 ? 0 : 0.3 * Math.sin(i / 8)))));

test("closes pauses inside a sentence and keeps the one at its end", () => {
  const out = tighten(clip(1, 0.3, 1, 0.45, 1, 0.25, 1), RATE, "aaaaa bbbbb. ccccc ddddd.");
  // The two pauses inside are now too short to count as pauses. Only the one between the sentences is left.
  const left = gaps(out, RATE);
  expect(left).toHaveLength(1);
  expect(left[0].at).toBeCloseTo(2.05, 1);
  expect(left[0].long).toBeCloseTo(0.22, 1);
  expect(out.length / RATE).toBeCloseTo(4 + 0.05 + 0.22 + 0.05, 1);
});
test("finds the end of a Hindi sentence, and knows an amount in digits takes longer to say", () => {
  const hindi = gaps(tighten(clip(1, 0.3, 1, 0.45, 1, 0.25, 1), RATE, "aaaaa bbbbb। ccccc ddddd।"), RATE);
  expect(hindi.map((g) => g.at.toFixed(1))).toEqual(["2.0"]);
  // "27,630" is said for about two seconds, so the sentence ends at the second pause, not the first.
  const amount = gaps(tighten(clip(1, 0.4, 2, 0.4, 1.2), RATE, "aaaaaaaaaaaaaaaa 27,630. bbbbbbbbbbbbbbbbbb."), RATE);
  expect(amount).toHaveLength(1);
  expect(amount[0].at).toBeCloseTo(3.05, 1);
});
test("takes out silence only", () => {
  const before = clip(1, 0.4, 1), after = tighten(before, RATE, "aaaaa bbbbb.");
  const energy = (s: Float32Array) => s.reduce((n, x) => n + x * x, 0);
  expect(before.length - after.length).toBeCloseTo(0.35 * RATE, -3);
  expect(energy(after) / energy(before)).toBeCloseTo(1, 2);
});
test("leaves a clip without pauses as it is, and an empty one empty", () => {
  expect(tighten(clip(2), RATE, "aaaaa.").length).toBe(2 * RATE);
  expect(tighten(new Float32Array(0), RATE, "aaaaa.").length).toBe(0);
});
test("writes a sound file a phone can play", async () => {
  const data = new DataView(await toWav(clip(0.1), RATE).arrayBuffer());
  expect([data.getUint32(0), data.getUint32(24, true), data.byteLength]).toEqual([0x52494646, RATE, 44 + 0.1 * RATE * 2]);
});
