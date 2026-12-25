"use client";

import { useEffect, useState } from "react";
import { sendAudio } from "@/lib/api";
import { CATEGORY_NAMES, KIND_NAMES, type Category, type Heard, type Kind } from "@/lib/items";
import phrases from "@/lib/phrases.json";
import { score, type Phrase } from "@/lib/score";
import { useRecorder } from "@/lib/useRecorder";
import { MicButton } from "../MicButton";

const LIST = phrases as Phrase[];
const STORE = "manasu-kaasu-speech-test";
type Result = { heard: Heard; passed: boolean; feelingRight: boolean | null };

export default function SpeechTest() {
  const [at, setAt] = useState(0);
  const [results, setResults] = useState<Record<number, Result>>({});
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const phrase = LIST[at];
  const result = results[phrase.id];

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "{}");
      // Read after the first paint so the saved results match the static page.
      queueMicrotask(() => setResults(saved));
    } catch {}
  }, []);

  function keep(next: Record<number, Result>) {
    setResults(next);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {}
  }

  const mic = useRecorder(async (clip) => {
    setBusy(true);
    setProblem("");
    try {
      const heard = await sendAudio(clip);
      keep({ ...results, [phrase.id]: { heard, ...score(phrase, heard) } });
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }, setProblem);

  const done = Object.values(results);
  const passed = done.filter((r) => r.passed).length;
  const wrong = LIST.filter((p) => results[p.id] && !results[p.id].passed).map((p) => p.id);
  const locked = busy || mic.state !== "idle";

  return (
    <>
      <header>
        <h1>Speech test</h1>
        <p>{passed} passed of {done.length} tried. Goal: 32 of 40.</p>
      </header>

      <section className="card">
        <p className="note">Phrase {phrase.id} of {LIST.length}</p>
        <p className="say">{phrase.say}</p>
        <p className="note">
          Expected: {phrase.items.length ? phrase.items.map((i) => `${KIND_NAMES[i.kind as Kind]} ₹${i.amount}, ${i.categories.map((c) => CATEGORY_NAMES[c as Category]).join(" or ")}`).join(" · ") : "nothing added"}
        </p>
      </section>

      <MicButton state={mic.state} busy={busy} onStart={mic.start} onStop={mic.stop} />
      {problem && <p className="problem" role="alert">{problem}</p>}

      {result && (
        <section aria-live="polite" className={`card ${result.passed ? "pass" : "fail"}`}>
          <strong>{result.passed ? "Passed" : "Not right"}</strong>
          {result.feelingRight !== null && <span> · Feeling {result.feelingRight ? "right" : "wrong"}</span>}
          <p className="heard">“{result.heard.transcript}”</p>
          <p className="note">
            Got: {result.heard.items.length ? result.heard.items.map((i) => `${KIND_NAMES[i.kind]} ₹${i.amount ?? "?"}, ${CATEGORY_NAMES[i.category]}`).join(" · ") : "nothing added"}
          </p>
        </section>
      )}

      <div className="pager">
        <button type="button" disabled={at === 0 || locked} onClick={() => setAt(at - 1)}>Back</button>
        <button type="button" disabled={at === LIST.length - 1 || locked} onClick={() => setAt(at + 1)}>Next</button>
      </div>
      {wrong.length > 0 && <p className="note">Not right so far: {wrong.join(", ")}</p>}
      {done.length > 0 && (
        <button type="button" className="quiet" disabled={locked} onClick={() => confirm("Clear all results on this phone?") && keep({})}>Clear results</button>
      )}
    </>
  );
}
