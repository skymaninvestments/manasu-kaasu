import type { Heard } from "./items";

async function send(path: string, init: RequestInit): Promise<Heard> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", signal: AbortSignal.timeout(30_000), ...init });
  } catch (e) {
    if (e instanceof Error && e.name === "TimeoutError") throw new Error("That took too long. Please try again.");
    throw new Error("No internet connection. Please try again.");
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error(body?.error?.message ?? "Something went wrong. Please try again.");
  return body as Heard;
}

export function sendAudio(audio: Blob) {
  const form = new FormData();
  form.set("audio", audio, "clip");
  return send("/api/listen", { body: form });
}

export function sendText(text: string) {
  return send("/api/understand", { body: JSON.stringify({ text }), headers: { "content-type": "application/json" } });
}
