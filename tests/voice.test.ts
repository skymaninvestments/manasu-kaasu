import { afterEach, describe, expect, it, vi } from "vitest";
import { speak } from "../worker/sarvam";

const reply = (size: number) => Response.json({ audios: [btoa("a".repeat(size))] });
afterEach(() => vi.unstubAllGlobals());

it("asks again when the voice stopped halfway, and only then", async () => {
  const text = "x".repeat(100);
  const cut = vi.fn().mockImplementationOnce(async () => reply(67_000)).mockImplementation(async () => reply(120_000));
  vi.stubGlobal("fetch", cut);
  expect((await speak("k", text, "ta")).length).toBe(120_000);
  expect(cut).toHaveBeenCalledTimes(2);
  const whole = vi.fn(async () => reply(95_000));
  vi.stubGlobal("fetch", whole);
  await speak("k", text, "ta");
  expect(whole).toHaveBeenCalledTimes(1);
});
it("still plays the short one if the second try fails", async () => {
  vi.stubGlobal("fetch", vi.fn().mockImplementationOnce(async () => reply(100)).mockImplementation(async () => new Response("{}", { status: 400 })));
  expect((await speak("k", "x".repeat(100), "ta")).length).toBe(100);
});

describe("the app's own voice", () => {
  const text = "x".repeat(100), mp3 = (size: number) => Response.json({ audio_b64: btoa("b".repeat(size)) });
  const backup = () => reply(99_000);
  it("speaks first, and the ready-made voice stays quiet", async () => {
    const own = vi.fn(async (_url: string, _init: RequestInit) => mp3(130_000));
    vi.stubGlobal("fetch", own);
    expect((await speak("k", text, "ta", "svc-1")).length).toBe(130_000);
    expect(own).toHaveBeenCalledTimes(1);
    expect((own.mock.calls[0][1].body as FormData).get("voice_id")).toBe("svc-1");
  });
  it("hands over when it fails, is cut short, or takes too long", async () => {
    const bad = [async () => new Response("{}", { status: 429 }), async () => mp3(20_000), async () => { throw new DOMException("slow", "TimeoutError"); }];
    for (const first of bad) {
      vi.stubGlobal("fetch", vi.fn().mockImplementationOnce(first).mockImplementation(async () => backup()));
      expect((await speak("k", text, "ta", "svc-1")).length).toBe(99_000);
    }
  });
  it("is not asked for when there is no copy", async () => {
    const only = vi.fn(async (_url: string) => backup());
    vi.stubGlobal("fetch", only);
    await speak("k", text, "ta");
    expect(only.mock.calls.map(([url]) => url)).toEqual(["https://api.sarvam.ai/text-to-speech"]);
  });
});
