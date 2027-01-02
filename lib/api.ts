import type { Bill } from "./bill";
import type { Heard } from "./items";
import { kannadaAmounts } from "./kannada";
import { type Lang, type Say, sentence } from "./say";
import type { HeardSub } from "./subs";
import { tamilAmounts } from "./tamil";
import { tighten, toWav } from "./tighten";
import type { Payment } from "./upi";

async function post(path: string, init: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", signal: AbortSignal.timeout(30_000), ...init });
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError") throw new Error("That took too long. Please try again.");
    throw new Error("No internet connection. Please try again.");
  }
  if (res.ok) return res;
  const body = await res.json().catch(() => null);
  throw new Error(body?.error?.message ?? "Something went wrong. Please try again.");
}

async function send<T = Heard>(path: string, init: RequestInit): Promise<T> {
  const body = await (await post(path, init)).json().catch(() => null);
  if (!body) throw new Error("Something went wrong. Please try again.");
  return body as T;
}

/** The sentence spoken aloud. Only its numbers are sent. */
export async function fetchVoice(say: Say, lang: Lang): Promise<Blob> {
  const res = await post("/api/speak", { body: JSON.stringify({ say, lang }), headers: { "content-type": "application/json" } });
  const clip = await res.blob().catch(() => { throw new Error("The connection dropped. Please try again."); });
  const words = sentence(say, lang), read = lang === "ta" ? tamilAmounts(words) : lang === "kn" ? kannadaAmounts(words) : words; // As the server reads it out.
  try {
    const sound = await new OfflineAudioContext(1, 1, 24_000).decodeAudioData(await clip.arrayBuffer());
    return toWav(tighten(sound.getChannelData(0), sound.sampleRate, read), sound.sampleRate);
  } catch {
    return clip; // It still plays, with its pauses.
  }
}

export function sendAudio(audio: Blob) {
  const form = new FormData();
  form.set("audio", audio, "clip");
  return send("/api/listen", { body: form });
}

/** Usually about five seconds, but the server waits for up to forty. */
export function sendBill(photo: Blob) {
  const form = new FormData();
  form.set("photo", photo, "bill.jpg");
  return send<Bill>("/api/bill", { body: form, signal: AbortSignal.timeout(60_000) });
}

/** A screenshot of a UPI history. The server waits for up to a minute. */
export async function sendList(photo: Blob) {
  const form = new FormData();
  form.set("photo", photo, "list.jpg");
  return (await send<{ payments: Payment[] }>("/api/bill?for=list", { body: form, signal: AbortSignal.timeout(75_000) })).payments;
}

export function sendText(text: string) {
  return send("/api/understand", { body: JSON.stringify({ text }), headers: { "content-type": "application/json" } });
}

type HeardSubs = { transcript: string; items: HeardSub[] };
export function hearSub(audio: Blob) {
  const form = new FormData();
  form.set("audio", audio, "clip");
  return send<HeardSubs>("/api/listen?for=subscription", { body: form });
}
export function readSubText(text: string) {
  return send<HeardSubs>("/api/understand?for=subscription", { body: JSON.stringify({ text }), headers: { "content-type": "application/json" } });
}
