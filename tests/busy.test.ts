import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { busyWait, call, Friendly, transcribe } from "../worker/sarvam";

const busy = (after = "1") => new Response("{}", { status: 429, headers: { "retry-after": after } });
const good = () => Response.json({ fine: true });
const go = () => call("/x", "key", { body: "{}", json: true });

beforeEach(() => { vi.useFakeTimers(); vi.spyOn(console, "error").mockImplementation(() => {}); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test("a busy reply is retried quietly", async () => {
  const fetch = vi.fn().mockResolvedValueOnce(busy()).mockResolvedValueOnce(busy()).mockResolvedValueOnce(good());
  vi.stubGlobal("fetch", fetch);
  const out = go();
  await vi.runAllTimersAsync();
  expect(await out).toEqual({ fine: true });
  expect(fetch).toHaveBeenCalledTimes(3);
});

test("it gives up after four retries and says so", async () => {
  const fetch = vi.fn().mockImplementation(async () => busy());
  vi.stubGlobal("fetch", fetch);
  const failed = go().catch((e) => e);
  await vi.runAllTimersAsync();
  expect(await failed).toBeInstanceOf(Friendly);
  expect(await failed).toMatchObject({ status: 429, code: "busy" });
  expect(fetch).toHaveBeenCalledTimes(5);
});

test("other problems are not retried", async () => {
  for (const status of [400, 401, 402, 500]) {
    const fetch = vi.fn().mockResolvedValue(new Response("{}", { status }));
    vi.stubGlobal("fetch", fetch);
    await expect(go()).rejects.toBeInstanceOf(Friendly);
    expect(fetch).toHaveBeenCalledTimes(1);
  }
});

test("waits follow what Sarvam asks, within reason", () => {
  expect(busyWait(0, "1", 0)).toBe(1000);
  expect(busyWait(0, null, 1)).toBe(1500);
  expect(busyWait(0, "3", 0)).toBe(3000);
  expect(busyWait(0, "60", 0)).toBeNull();
  expect(busyWait(0, "not a number", 0)).toBe(1000);
  expect(busyWait(4, "1", 0)).toBeNull();
});

test("a retried recording is sent again in full", async () => {
  const sizes: number[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const sent = await new Request(url, { method: "POST", body: init.body }).formData();
    sizes.push((sent.get("file") as File).size);
    return sizes.length === 1 ? busy() : Response.json({ transcript: "auto 120", language_code: "en-IN" });
  });
  vi.useRealTimers();
  const out = await transcribe("key", "codemix", new File([new Uint8Array(5000)], "a.webm", { type: "audio/webm" }));
  expect(out.transcript).toBe("auto 120");
  expect(sizes).toEqual([5000, 5000]);
});
