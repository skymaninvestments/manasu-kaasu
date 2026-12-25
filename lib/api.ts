import type { Heard } from "./items";
import type { Lang, Say } from "./say";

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

async function send(path: string, init: RequestInit): Promise<Heard> {
  const body = await (await post(path, init)).json().catch(() => null);
  if (!body) throw new Error("Something went wrong. Please try again.");
  return body as Heard;
}

/** The sentence spoken by Bulbul. Only its numbers are sent. */
export async function fetchVoice(say: Say, lang: Lang): Promise<Blob> {
  const res = await post("/api/speak", { body: JSON.stringify({ say, lang }), headers: { "content-type": "application/json" } });
  return res.blob().catch(() => { throw new Error("The connection dropped. Please try again."); });
}

export function sendAudio(audio: Blob) {
  const form = new FormData();
  form.set("audio", audio, "clip");
  return send("/api/listen", { body: form });
}

export function sendText(text: string) {
  return send("/api/understand", { body: JSON.stringify({ text }), headers: { "content-type": "application/json" } });
}
