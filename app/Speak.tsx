import { useEffect, useRef, useState } from "react";
import { sendAudio, sendText } from "@/lib/api";
import { CATEGORY_NAMES, ownFeelings, type Heard, type Item } from "@/lib/items";
import { rupees, sum } from "@/lib/money";
import { blocker, type Row } from "@/lib/save";
import type { Snapshot } from "@/lib/store";
import { useRecorder } from "@/lib/useRecorder";
import { ItemCard } from "./ItemCard";
import { MicButton } from "./MicButton";

type Props = { snap: Snapshot; left: number; planning?: boolean; hint: string; onSave: (rows: Row[]) => Promise<boolean> };

const blank = (planning: boolean): Item => ({ kind: planning ? "budget" : "purchase", label: "", amount: null, category: "food", feeling: null });

/** One mic for everything: speak or type, check the cards, then confirm. */
export function Speak({ snap, left, planning = false, hint, onSave }: Props) {
  const [said, setSaid] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const confirmBox = useRef<HTMLDivElement>(null);

  const show = (items: Item[]) => setRows(items.map((item) => ({ id: crypto.randomUUID(), item })));
  function clear() { setSaid(null); setRows([]); setProblem(""); }

  async function run(job: Promise<Heard>) {
    setBusy(true);
    clear();
    try {
      const heard = await job;
      setSaid(heard.transcript);
      // On the plan page every amount is a budget, however it was worded.
      show(ownFeelings(heard).map((item) => ({ ...item, kind: planning ? "budget" : item.kind })));
      setText("");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setTyping(true);
    }
    setBusy(false);
  }
  const mic = useRecorder((clip) => run(sendAudio(clip)), (message) => { setProblem(message); setTyping(true); });
  const problemBox = useRef<HTMLParagraphElement>(null);

  // The mic sits low on a phone, so a message must bring itself into view or the button looks dead.
  useEffect(() => {
    if (problem) problemBox.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [problem]);

  useEffect(() => {
    if (rows.length) confirmBox.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [rows.length]);

  const stop = rows.length ? blocker(rows, snap) : null;
  const buying = rows.length > 0 && rows.every((r) => r.item.kind === "ask");
  const costs = rows.filter((r) => r.item.kind === "purchase" || r.item.kind === "ask");
  const effect = (item: Item) => {
    if (item.kind !== "ask" || item.amount === null) return null;
    const basket = sum([snap.budgets[item.category], -snap.spent[item.category], -item.amount]);
    const wallet = sum([left, -item.amount]);
    const tell = (n: number, where: string) => (n < 0 ? `${rupees(-n)} over in ${where}` : `${rupees(n)} left in ${where}`);
    return `If you buy it: ${tell(basket, CATEGORY_NAMES[item.category])}, ${tell(wallet, "the wallet")}.`;
  };

  return (
    <section className="speak">
      {problem && <p className="problem" role="alert" ref={problemBox}>{problem}</p>}
      {rows.length === 0 && (
        <>
          <MicButton state={mic.state} busy={busy} hint={hint} onStart={() => { setProblem(""); setSaid(null); mic.start(); }} onStop={mic.stop} />
          {!typing && <button type="button" className="quiet" onClick={() => setTyping(true)}>Type instead</button>}
          {typing && (
            <form className="type-row" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run(sendText(text)); }}>
              <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label={planning ? "Type a budget amount" : "Type what you spent"}
                placeholder={planning ? "Groceries 8,000" : "Auto 120, coffee 40"} />
              <button type="submit" disabled={busy || !text.trim()}>Read it</button>
              <button type="button" className="quiet" disabled={busy} onClick={() => { clear(); show([blank(planning)]); }}>Fill in a card myself</button>
            </form>
          )}
        </>
      )}
      <div aria-live="polite">
        {said && <p className="heard">“{said}”</p>}
        {said && rows.length === 0 && !busy && <p>No amounts in that. Try again, with the amount.</p>}
      </div>
      {rows.length > 0 && (
        <>
          <ul className="cards">
            {rows.map(({ id, item }, i) => (
              <ItemCard key={id} item={item} index={i} planning={planning} effect={effect(item)}
                onChange={(next) => setRows((all) => all.map((r) => (r.id === id ? { id, item: next } : r)))}
                onRemove={() => { setRows((all) => all.filter((r) => r.id !== id)); if (rows.length === 1) clear(); }} />
            ))}
          </ul>
          {costs.length > 1 && <p className="total">In total: {rupees(sum(costs.map((r) => r.item.amount ?? 0)))}</p>}
          {stop && <p className="note" role="status">{stop}</p>}
          <div className="pair" ref={confirmBox}>
            <button type="button" className="soft" disabled={saving} onClick={clear}>{buying ? "Skip" : "Cancel"}</button>
            <button type="button" disabled={saving || stop !== null}
              onClick={async () => {
                setSaving(true);
                if (await onSave(rows)) clear();
                setSaving(false);
              }}>
              {saving ? "Saving…" : buying ? "Buy" : planning ? "Set" : "Add"}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
