// Closes the pauses the copied voice leaves inside a sentence, in every language, mostly around an amount.
// Only silence is taken out. The pause at the end of each sentence stays.

/** Longest silence kept between words, and at the end of a sentence, in seconds. */
const INSIDE = 0.05, END = 0.22;
type Gap = { at: number; long: number };

/** Silences of 60 ms or more after the first sound and before the last, in seconds. */
export function gaps(sound: Float32Array, rate: number): Gap[] {
  const step = Math.floor(rate / 100), loud: number[] = [];
  for (let i = 0; i + step <= sound.length; i += step) {
    let total = 0;
    for (let j = i; j < i + step; j++) total += sound[j] * sound[j];
    loud.push(Math.sqrt(total / step));
  }
  const quiet = Math.max(([...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.9)] ?? 0) * 0.07, 0.002);
  const found: Gap[] = [];
  let last = -1;
  loud.forEach((x, i) => {
    if (x <= quiet) return;
    if (last >= 0 && i - last - 1 >= 6) found.push({ at: (last + 1) / 100, long: (i - last - 1) / 100 });
    last = i;
  });
  return found;
}

/** Which gaps end a sentence: for each full stop, a long one near where it should fall. */
function ends(found: Gap[], text: string, seconds: number): Set<number> {
  // An amount in digits takes far longer to say than to write: "27,630" is about 30 letters.
  const letters = (s: string) => s.replace(/[\s.,।?!]/g, "").replace(/[1-9]/g, "1234567").length;
  const parts = text.split(/(?<=[.।?!])\s+/), all = letters(text), speech = seconds - found.reduce((n, g) => n + g.long, 0);
  const chosen = new Set<number>();
  let read = 0;
  for (const part of parts.slice(0, -1)) {
    read += letters(part);
    const due = (read / all) * speech;
    let gone = 0, best = -1, score = Infinity;
    found.forEach((g, i) => {
      const off = Math.abs(g.at - gone - due);
      gone += g.long;
      if (!chosen.has(i) && off < 0.9 && off - 1.5 * g.long < score) [best, score] = [i, off - 1.5 * g.long];
    });
    if (best >= 0) chosen.add(best);
  }
  return chosen;
}

/** `text` is what was read aloud. */
export function tighten(sound: Float32Array, rate: number, text: string): Float32Array<ArrayBuffer> {
  const found = gaps(sound, rate), stops = ends(found, text, sound.length / rate), fade = Math.floor(rate / 200);
  const out = new Float32Array(sound.length);
  let from = 0, size = 0;
  found.forEach((g, i) => {
    const keep = stops.has(i) ? END : INSIDE;
    if (g.long - keep < 0.02) return;
    const cut = Math.round((g.at + keep / 2) * rate), back = Math.round((g.at + g.long - keep / 2) * rate);
    out.set(sound.subarray(from, cut), size);
    size += cut - from;
    // A 5 ms blend, so the join makes no click.
    for (let j = 0; j < fade; j++) out[size - fade + j] = out[size - fade + j] * (1 - j / fade) + sound[back - fade + j] * (j / fade);
    from = back;
  });
  out.set(sound.subarray(from), size);
  return out.slice(0, size + sound.length - from);
}

export function toWav(sound: Float32Array, rate: number): Blob {
  const data = new DataView(new ArrayBuffer(44 + sound.length * 2));
  const word = (at: number, s: string) => [...s].forEach((c, i) => data.setUint8(at + i, c.charCodeAt(0)));
  word(0, "RIFF"); data.setUint32(4, 36 + sound.length * 2, true); word(8, "WAVEfmt ");
  data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, 1, true);
  data.setUint32(24, rate, true); data.setUint32(28, rate * 2, true); data.setUint16(32, 2, true); data.setUint16(34, 16, true);
  word(36, "data"); data.setUint32(40, sound.length * 2, true);
  sound.forEach((x, i) => data.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Blob([data], { type: "audio/wav" });
}
