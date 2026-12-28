import type { Bill } from "../lib/bill";
import type { Heard } from "../lib/items";
import { readSay, sentence } from "../lib/say";
import type { HeardSub } from "../lib/subs";
import type { Payment } from "../lib/upi";
import { understandBill, understandList } from "./bill";
import { Friendly, speak, transcribe, understand, understandSubs } from "./sarvam";
import type { Usage } from "./usage";

export { Usage } from "./usage";

type Env = {
  ASSETS: Fetcher;
  USAGE: DurableObjectNamespace<Usage>;
  SARVAM_API_KEY?: string;
  /** The saved copy of the maker's voice at Sarvam. Without it, the ready-made voices speak. */
  VOICE_ID?: string;
  /** The same person, copied from their Tamil talk. */
  VOICE_ID_TA?: string;
  STT_MODE: string;
  PER_MINUTE: string;
  DAILY_PER_PERSON: string;
  DAILY_TOTAL: string;
};

const MAX_AUDIO_BYTES = 1_500_000;
const MAX_TEXT = 500;

const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: { "cache-control": "no-store" } });

async function guard(request: Request, env: Env): Promise<string> {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) throw new Friendly(403, "origin", "Not allowed.");
  if (Number(request.headers.get("content-length") ?? 0) > MAX_AUDIO_BYTES + 10_000) {
    throw new Friendly(413, "too_long", "That is too large to send. Keep a recording under 25 seconds, or take the photo again.");
  }
  if (!env.SARVAM_API_KEY) throw new Friendly(503, "no_key", "Voice is not set up yet.");

  const usage = env.USAGE.get(env.USAGE.idFromName("all"));
  const verdict = await usage.take(request.headers.get("cf-connecting-ip") ?? "local", {
    perMinute: Number(env.PER_MINUTE),
    perPerson: Number(env.DAILY_PER_PERSON),
    total: Number(env.DAILY_TOTAL),
  });
  if (verdict === "minute") throw new Friendly(429, "minute", "That was quick! Wait a minute and try again.");
  if (verdict !== "ok") throw new Friendly(429, "daily", "Voice has reached today's limit. You can still fill in a card yourself.");
  return env.SARVAM_API_KEY;
}

type Reply = Heard | { transcript: string; language: string | null; items: HeardSub[] };
/** The Subscriptions screen listens for a name, a price and a date instead of things bought. */
const reader = (request: Request) => (new URL(request.url).searchParams.get("for") === "subscription" ? understandSubs : understand);

async function listen(request: Request, env: Env): Promise<Reply> {
  const key = await guard(request, env);
  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio") as unknown;
  if (!(audio instanceof File) || audio.size === 0) throw new Friendly(400, "no_audio", "I didn't hear anything. Please try again.");
  if (audio.size > MAX_AUDIO_BYTES) throw new Friendly(413, "too_long", "That recording is too long. Keep it under 25 seconds.");
  const { transcript, language } = await transcribe(key, env.STT_MODE, audio);
  if (!transcript) throw new Friendly(400, "silent", "I didn't hear any words. Please try again.");
  return { transcript, language, ...(await reader(request)(key, transcript.slice(0, MAX_TEXT))) };
}

async function read(request: Request, env: Env): Promise<Reply> {
  const key = await guard(request, env);
  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > MAX_TEXT) throw new Friendly(400, "text", "Type a sentence of up to 500 letters.");
  return { transcript: text, language: null, ...(await reader(request)(key, text)) };
}

async function bill(request: Request, env: Env): Promise<Bill | { payments: Payment[] }> {
  const key = await guard(request, env);
  const form = await request.formData().catch(() => null);
  const photo = form?.get("photo") as unknown;
  if (!(photo instanceof File) || photo.size === 0 || !["image/jpeg", "image/png"].includes(photo.type)) throw new Friendly(400, "no_photo", "That photo could not be opened. Try taking it again.");
  if (photo.size > MAX_AUDIO_BYTES) throw new Friendly(413, "too_large", "That photo is too large. Try taking it again.");
  return new URL(request.url).searchParams.get("for") === "list" ? { payments: await understandList(key, photo) } : understandBill(key, photo);
}

async function say(request: Request, env: Env): Promise<Response> {
  const key = await guard(request, env);
  const wanted = readSay(await request.json().catch(() => null));
  if (!wanted) throw new Friendly(400, "say", "That can't be read aloud.");
  const audio = await speak(key, sentence(wanted.say, wanted.lang), wanted.lang, (wanted.lang === "ta" && env.VOICE_ID_TA) || env.VOICE_ID);
  return new Response(audio, { headers: { "content-type": "audio/mpeg", "cache-control": "no-store" } });
}

export default {
  async fetch(request, env): Promise<Response> {
    // Phones allow the mic only on a secure address, and one address keeps people signed in.
    const at = new URL(request.url);
    if (at.hostname.endsWith("askmywallet.com") && (at.protocol === "http:" || at.hostname !== "askmywallet.com")) {
      return Response.redirect(`https://askmywallet.com${at.pathname}${at.search}`, 301);
    }
    const { pathname } = at;
    try {
      if (request.method === "POST" && pathname === "/api/listen") return json(await listen(request, env));
      if (request.method === "POST" && pathname === "/api/understand") return json(await read(request, env));
      if (request.method === "POST" && pathname === "/api/bill") return json(await bill(request, env));
      if (request.method === "POST" && pathname === "/api/speak") return await say(request, env);
      if (pathname.startsWith("/api/")) return json({ error: { code: "not_found", message: "Not found." } }, 404);
      return env.ASSETS.fetch(request);
    } catch (e) {
      if (e instanceof Friendly) return json({ error: { code: e.code, message: e.message } }, e.status);
      console.error("unexpected", e instanceof Error ? e.name : "error");
      return json({ error: { code: "unexpected", message: "Something went wrong. Please try again." } }, 500);
    }
  },
} satisfies ExportedHandler<Env>;
