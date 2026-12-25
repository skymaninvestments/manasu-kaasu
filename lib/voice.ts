import { type Lang, langOf } from "./say";

// One player for the whole app. iPhones let a sound start later only on a player that was first used within a tap.
let player: HTMLAudioElement | null = null;
let turn = 0;
let ended: () => void = () => {};
const SILENCE = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA";

/** Call this inside a tap, so an answer may be spoken a few seconds later. */
export function wakeVoice() {
  hush();
  player ??= new Audio();
  player.src = SILENCE;
  player.play().catch(() => {}); // If the phone refuses, the Listen button still works.
}

export function hush() {
  turn++;
  player?.pause();
  ended();
  ended = () => {};
}

/** Plays the clip `fetchClip` brings. Resolves when it finishes or is stopped. */
export async function play(fetchClip: () => Promise<Blob>, onStart: () => void): Promise<void> {
  hush();
  const mine = turn;
  const clip = await fetchClip();
  if (mine !== turn) return;
  player ??= new Audio();
  const url = URL.createObjectURL(clip);
  try {
    player.src = url;
    await player.play();
    if (mine !== turn) return;
    onStart();
    await new Promise<void>((done) => {
      ended = done;
      player!.onended = () => done();
      player!.onerror = () => done();
    });
  } catch (e) {
    if (mine === turn) throw e;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const KEY = "voice-language";
export function savedLang(): Lang {
  try { return langOf(localStorage.getItem(KEY)) ?? "en"; } catch { return "en"; }
}
export function saveLang(lang: Lang) {
  try { localStorage.setItem(KEY, lang); } catch { /* Private browsing: it is remembered only for now. */ }
}
