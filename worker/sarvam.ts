import { readItems, type Feeling, type Item } from "../lib/items";
import { kannadaAmounts } from "../lib/kannada";
import { tamilAmounts } from "../lib/tamil";
import { readPlain } from "../lib/plain";
import type { Lang } from "../lib/say";
import { readHeardSubs } from "../lib/subs";
import { type Asked, readQuestion, soundsLikeAsking } from "../lib/look";
import { hintsFor, QUESTION_PROMPT, SUBSCRIPTION_PROMPT, SYSTEM_PROMPT } from "./prompt";

export const BASE = "https://api.sarvam.ai";

// Words this app hears often. They nudge recognition and do not force a match.
const KEYTERMS = [
  "Swiggy", "Zomato", "Amazon", "Myntra", "Flipkart", "Uber", "Ola", "Rapido", "Blinkit", "Zepto",
  "auto", "petrol", "coffee", "recharge", "EMI", "school fees", "current bill", "rooba", "rupees",
  "Netflix", "Hotstar", "JioHotstar", "Spotify", "Amazon Prime", "YouTube Premium", "subscription",
];

/** A problem we can explain to the person using the app. */
export class Friendly extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

function explain(status: number): Friendly {
  if (status === 402) return new Friendly(503, "no_credits", "Voice is not available right now. You can still type the amount.");
  if (status === 401 || status === 403) return new Friendly(503, "bad_key", "Voice is not set up yet.");
  if (status === 429) return new Friendly(429, "busy", "Many people are speaking right now. Try again in a few seconds.");
  if (status === 400 || status === 422) return new Friendly(400, "bad_audio", "That recording could not be read. Please try again.");
  return new Friendly(502, "upstream", "Something went wrong while listening. Please try again.");
}

// Sarvam's limit is shared by everyone using the app and frees up about once a second. So when it
// is busy we wait and try again, up to four times and about ten seconds, before telling the person.
const BUSY_WAITS = [1000, 1500, 2500, 4000];
const LONGEST_WAIT = 5000;

/** How long to wait before trying again, or null to give up. The random part stops people retrying in step. */
export function busyWait(attempt: number, retryAfter: string | null, random = Math.random()): number | null {
  if (attempt >= BUSY_WAITS.length) return null;
  const asked = Number(retryAfter) * 1000 || 0;
  if (asked > LONGEST_WAIT) return null;
  return Math.max(BUSY_WAITS[attempt], asked) + Math.round(random * 500);
}

export async function call(path: string, key: string, init: { body: BodyInit; json?: boolean; hurry?: boolean }): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    let res: Response;
    try {
      res = await fetch(BASE + path, {
        method: "POST",
        headers: { "api-subscription-key": key, ...(init.json ? { "content-type": "application/json" } : {}) },
        body: init.body,
        signal: AbortSignal.timeout(25_000),
      });
    } catch {
      throw new Friendly(504, "timeout", "That took too long. Please try again.");
    }
    if (res.ok) return res.json();
    const wait = res.status === 429 && !init.hurry ? busyWait(attempt, res.headers.get("retry-after")) : null;
    // Status only: never log what a person said.
    console.error("sarvam", path, res.status, wait === null ? "gave up" : `retry in ${wait} ms`);
    if (wait === null) throw explain(res.status);
    await res.body?.cancel();
    await new Promise((done) => setTimeout(done, wait));
  }
}

/** Puts back a missing space ("tea15"), and fixes two everyday words that are often written down wrongly. The Tamil word for tea, "டீ", is often written down as a lone "D" or "T". Before a price it means tea; "Vitamin D 240" and "T20" do not. */
export const snackFix = (text: string) =>
  text.replace(/(^|[,.;]\s*|(?:ஒரு|ரெண்டு|மூணு|oru|rendu|and|aur|\d)\s+)[DT](?=,?\s*(?:₹|rs\.?|rupees)?\s*\d)(?!\s*20\s*(?:match|world|ticket|cricket))/giu, "$1tea")
    .replace(/([a-z]{3,})(?=\d)/gi, "$1 ")
    .replace(/\bvade(?= ?\d)/gi, "Vada")
    .replace(/வட(?=,?\s*(?:₹\s*)?\d)/gu, "வடை"); // வடை, the snack, often loses its ending. வட alone means "north".

export async function transcribe(key: string, mode: string, audio: File) {
  const type = (audio.type || "audio/webm").split(";")[0];
  const ext = type.includes("mp4") ? "m4a" : type.includes("ogg") ? "ogg" : type.includes("wav") ? "wav" : "webm";
  const form = new FormData();
  form.set("file", new File([await audio.arrayBuffer()], `clip.${ext}`, { type }));
  form.set("model", "saaras:v4");
  form.set("mode", mode);
  form.set("language_code", "unknown");
  form.set("keyterms", JSON.stringify(KEYTERMS));
  const out = (await call("/speech-to-text", key, { body: form })) as { transcript?: string; language_code?: string | null };
  return { transcript: snackFix((out.transcript ?? "").trim()), language: out.language_code ?? null };
}

const VOICES: Record<Lang, string> = { ta: "nila_ta_customer", hi: "roopa_hi_conversational", te: "kavitha_te_conversation", kn: "chaitra_kn_conversation", ml: "anagha_ml_companion", en: "roopa_en_conversational" };

/** Bytes of sound for each letter. Whole sentences measured 930 to 1,550 in the six languages, and one that was cut off 670. */
const SHORTEST = 800;

const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));

/** How long the app's own voice may take before a ready-made one answers instead. It is usually about two seconds. */
const OWN_VOICE_WAIT = 5000;
/** Whole sentences measured 1,330 to 2,250 bytes for each letter in the six languages. */
const OWN_SHORTEST = 850;
/** Left alone, the copy talks slower than its maker does. This brings it back to their speed. */
const OWN_PACE = "1.1";
/** Amounts in words have more letters: whole Tamil sentences measured 880 to 1,180. */
const OWN_SHORTEST_TAMIL = 650;

/** The app's own voice, a copy of its maker's. null when it is slow, busy, broken or cut short. */
async function ownVoice(key: string, voice: string, text: string, lang: Lang): Promise<Uint8Array<ArrayBuffer> | null> {
  const body = new FormData();
  for (const [name, value] of Object.entries({ voice_id: voice, text, language_code: `${lang}-IN`, output_audio_codec: "mp3", speech_sample_rate: "24000", pace: OWN_PACE })) body.set(name, value);
  try {
    const res = await fetch(`${BASE}/voices/clone`, { method: "POST", headers: { "api-subscription-key": key }, body, signal: AbortSignal.timeout(OWN_VOICE_WAIT) });
    if (!res.ok) {
      console.error("sarvam", "/voices/clone", res.status, "used the backup voice");
      return null;
    }
    const { audio_b64 } = (await res.json()) as { audio_b64?: string };
    const audio = audio_b64 ? bytes(audio_b64) : null;
    return audio && audio.length >= text.length * (lang === "ta" ? OWN_SHORTEST_TAMIL : OWN_SHORTEST) ? audio : null;
  } catch {
    console.error("sarvam", "/voices/clone", "too slow, used the backup voice");
    return null;
  }
}

/** One short sentence as an MP3. */
export async function speak(key: string, sentence: string, lang: Lang, voice?: string): Promise<Uint8Array<ArrayBuffer>> {
  const text = lang === "kn" ? kannadaAmounts(sentence) : lang === "ta" ? tamilAmounts(sentence) : sentence;
  const own = voice ? await ownVoice(key, voice, text, lang) : null;
  if (own) return own;
  const body = JSON.stringify({
    text, language_code: `${lang}-IN`, model: "bulbul:v4-flash", speaker: VOICES[lang],
    output_audio_codec: "mp3", speech_sample_rate: 24000,
  });
  const once = async () => {
    const out = (await call("/text-to-speech", key, { body, json: true })) as { audios?: string[] };
    if (!out.audios?.[0]) throw new Friendly(502, "no_voice", "The voice is not available right now.");
    return bytes(out.audios[0]);
  };
  const audio = await once();
  if (audio.length >= text.length * SHORTEST) return audio;
  // Now and then Sarvam stops in the middle of a sentence. Ask once more, and keep whichever says more.
  const second = await once().catch(() => audio);
  return second.length > audio.length ? second : audio;
}

function json(text: string): unknown {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end < start) throw new Error("The reply was not JSON");
  return JSON.parse(text.slice(start, end + 1));
}
export const parseReply = (text: string, sentence?: string): { items: Item[]; feeling: Feeling | null } => readItems(json(text), sentence);

/** Sarvam reads every sentence. If it can't answer and the sentence is simple, our own reader does, so nobody waits. */
export async function understand(key: string, sentence: string): Promise<{ items: Item[]; feeling: Feeling | null; question?: Asked }> {
  const plain = readPlain(sentence);
  try {
    const read = await ask(key, SYSTEM_PROMPT + hintsFor(sentence), sentence, (text) => parseReply(text, sentence), plain !== null);
    if (read.items.some((i) => i.amount !== null)) return read;
    // No amount in it, so it may be a question about their own money. If this step fails, the first reading still stands.
    const question = await ask(key, QUESTION_PROMPT, sentence, (text) => readQuestion(json(text))).catch(() => null);
    if (!soundsLikeAsking(sentence) && (question === "other" ? read.items.length : read.items.some((i) => i.kind === "purchase"))) return read;
    return question ? { items: [], feeling: null, question } : read;
  } catch (e) {
    if (!plain) throw e;
    console.error("sarvam", "used the backup reader");
    return plain;
  }
}
export const understandSubs = async (key: string, sentence: string) => ({ items: await ask(key, SUBSCRIPTION_PROMPT, sentence, (text) => readHeardSubs(json(text))) });

async function ask<T>(key: string, system: string, sentence: string, parse: (text: string) => T, hurry = false): Promise<T> {
  const body = JSON.stringify({
    model: "sarvam-105b",
    temperature: 0,
    max_tokens: 1200,
    // Thinking off. No response_format either: strict JSON mode sometimes pads the reply with
    // blanks until it is cut off. the reader checks every field instead.
    reasoning_effort: "none",
    messages: [
      { role: "system", content: system },
      { role: "user", content: JSON.stringify({ sentence }) },
    ],
  });
  // One retry, only when the reply itself was unusable.
  for (let attempt = 0; ; attempt++) {
    const out = (await call("/v2/chat/completions", key, { body, json: true, hurry })) as {
      choices?: { message?: { content?: string | null } }[];
    };
    try {
      return parse(out.choices?.[0]?.message?.content ?? "");
    } catch {
      if (attempt === 1) throw new Friendly(502, "unclear", "I couldn't make sense of that. Please say it again.");
    }
  }
}
