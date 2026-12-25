"use client";

import { useState } from "react";
import { sendAudio, sendText } from "@/lib/api";
import type { Heard, Item } from "@/lib/items";
import { useRecorder } from "@/lib/useRecorder";
import { ItemCard } from "./ItemCard";
import { MicButton } from "./MicButton";

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2, minimumFractionDigits: 0 });
type Row = { id: number; item: Item };

export default function Speak() {
  const [heard, setHeard] = useState<Heard | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const [text, setText] = useState("");

  async function run(job: Promise<Heard>) {
    setBusy(true);
    setProblem("");
    try {
      const result = await job;
      setHeard(result);
      setRows(result.items.map((item, id) => ({ id, item })));
      setText("");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const mic = useRecorder((clip) => run(sendAudio(clip)), setProblem);
  const spent = rows.filter((r) => r.item.kind === "purchase").reduce((sum, r) => sum + Math.round((r.item.amount ?? 0) * 100), 0) / 100;

  return (
    <>
      <header>
        <h1>Ask My Wallet</h1>
        <p className="tagline">The family budget you can talk to.</p>
        <p>Say what you spent, need or plan. Tamil, Hindi, English or a mix.</p>
      </header>

      <MicButton state={mic.state} busy={busy} onStart={mic.start} onStop={mic.stop} />

      <form
        className="type-row"
        onSubmit={(e) => {
          e.preventDefault();
          if (text.trim()) run(sendText(text));
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Or type: auto 120" aria-label="Type what you spent" />
        <button type="submit" disabled={busy || !text.trim()}>Read it</button>
      </form>

      {problem && <p className="problem" role="alert">{problem}</p>}

      {heard && (
        <section aria-live="polite">
          <p className="heard">“{heard.transcript}”</p>
          {rows.length === 0 && <p>No amounts to add from that.</p>}
          <ul className="cards">
            {rows.map(({ id, item }, i) => (
              <ItemCard
                key={id}
                item={item}
                index={i}
                onChange={(next) => setRows((all) => all.map((r) => (r.id === id ? { id, item: next } : r)))}
                onRemove={() => setRows((all) => all.filter((r) => r.id !== id))}
              />
            ))}
          </ul>
          {spent > 0 && <p className="total">Spent in total: {rupees.format(spent)}</p>}
        </section>
      )}
      <p className="note">Your voice and words go to Sarvam to be understood. Nothing is saved yet.</p>
    </>
  );
}
