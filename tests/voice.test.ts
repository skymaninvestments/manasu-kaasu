import { afterEach, expect, it, vi } from "vitest";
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
