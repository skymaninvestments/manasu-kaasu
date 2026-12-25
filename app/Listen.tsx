import { IconPlayerStopFilled, IconVolume } from "@tabler/icons-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetchVoice } from "@/lib/api";
import { isShort, LANG_NAMES, LANGS, type Lang, type Say, sentence } from "@/lib/say";
import { hush, play, savedLang, saveLang } from "@/lib/voice";

/** A sentence on screen that can also be heard. `auto` speaks it once, for a question that was asked aloud. */
export function Listen({ say, auto = false }: { say: Say; auto?: boolean }) {
  const [lang, setLang] = useState<Lang>(savedLang);
  const [state, setState] = useState<"idle" | "loading" | "playing">("idle");
  const [note, setNote] = useState("");
  const words = sentence(say, lang);
  const now = useRef({ say, lang });
  useEffect(() => { now.current = { say, lang }; });

  const start = useCallback(async (byItself: boolean) => {
    setNote("");
    setState("loading");
    try {
      await play(() => fetchVoice(now.current.say, now.current.lang), () => setState("playing"));
    } catch (e) {
      // A phone may refuse a sound that did not follow a tap. The button is right there, so say nothing.
      const refused = e instanceof DOMException;
      if (!(byItself && refused)) setNote(refused ? "The sound could not play. Tap Listen again." : e instanceof Error ? e.message : "The voice is not available right now.");
    }
    setState("idle");
  }, []);

  // New numbers or another language make the old recording wrong, so it stops.
  useEffect(() => () => hush(), [words]);
  const spoken = useRef(false);
  useEffect(() => {
    if (!auto || spoken.current) return;
    spoken.current = true;
    start(true);
  }, [auto, start]);

  return (
    <div className={`listen effect${isShort(say) ? " short" : ""}`}>
      <p lang={lang}>{words}</p>
      <div className="listen-row">
        <button type="button" className="hear" disabled={state === "loading"} onClick={() => (state === "playing" ? hush() : start(false))}>
          {state === "playing" ? <IconPlayerStopFilled size={18} aria-hidden /> : <IconVolume size={20} stroke={1.75} aria-hidden />}
          {state === "loading" ? "One moment…" : state === "playing" ? "Stop" : "Listen"}
        </button>
        <select aria-label="Language of the voice" value={lang} onChange={(e) => { const next = e.target.value as Lang; saveLang(next); setLang(next); }}>
          {LANGS.map((l) => <option key={l} value={l}>{LANG_NAMES[l]}</option>)}
        </select>
      </div>
      {note && <p className="note" role="alert">{note}</p>}
    </div>
  );
}
