import { IconMicrophone, IconX } from "@tabler/icons-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { keepRows } from "@/lib/kept";
import { rupees, sum } from "@/lib/money";
import { type Row, saveRows } from "@/lib/save";
import { purseOf } from "@/lib/snap";
import type { Snapshot } from "@/lib/store";
import { keepBill, keptText } from "@/lib/topay";
import { receivedText, saveMoves } from "@/lib/upi";
import { wakeVoice } from "@/lib/voice";
import type { Act } from "./page";
import { intoView } from "./PaidWith";
import { Speak } from "./Speak";

const openSheet = (el: HTMLDialogElement | null) => { if (el && !el.open) { el.showModal(); el.focus(); } };

/** The Home mic, on every other screen that has no mic of its own. One tap records, and closing the sheet leaves the person where they were. */
export function FloatingMic({ snap, act, problem }: { snap: Snapshot; act: Act; /** Why the last save failed. The sheet covers the usual message. */ problem: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<Row[] | null>(null);
  /** What to say instead of "Added". */
  const [told, setTold] = useState("");
  const left = purseOf(snap).left;

  // An iPhone keyboard pushes the page behind the sheet, so put it back afterwards.
  const place = useRef<number | null>(null);
  const close = () => setOpen(false);
  useEffect(() => {
    if (open || place.current === null) return;
    window.scrollTo(0, place.current);
    place.current = null;
  }, [open]);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => setDone(null), 5000);
    return () => clearTimeout(timer);
  }, [done]);

  const all = (kind: Row["item"]["kind"]) => done?.every((r) => r.item.kind === kind);
  return (
    <>
      <div className="done" role="status">
        {done && <p>{told ? told : all("request") ? "Request sent." : all("budget") ? "Plan updated." : `Added. ${left < 0 ? `${rupees(-left)} over this month.` : `${rupees(left)} left in the wallet.`}`}</p>}
      </div>
      {/* Drawn within the tap itself, so phones let the mic and the spoken answer start. */}
      {!open && <button type="button" className="fab" aria-label="Say what you spent, or ask" onClick={() => { place.current = window.scrollY; wakeVoice(); flushSync(() => { setDone(null); setFailed(false); setOpen(true); }); }}><IconMicrophone size={28} stroke={2} aria-hidden /></button>}
      {open && (
        <dialog className="sheet" tabIndex={-1} ref={openSheet} aria-labelledby="sheet-title" onClose={close}>
          <div className="bar">
            <h2 id="sheet-title">Say it or ask it</h2>
            <button type="button" className="round" aria-label="Close" onClick={close}><IconX size={20} stroke={1.75} aria-hidden /></button>
          </div>
          <p className="note example">“Auto 120, coffee 40”, or “How much is left for food?”</p>
          <Speak snap={snap} left={left} hint="Tap and speak" startNow
            onKeep={async (rows) => {
              setFailed(false);
              const saved = await act((s) => keepRows(s, rows, snap));
              if (saved) { setTold(`${rupees(sum(rows.map((r) => r.item.amount ?? 0)))} stays in your wallet.`); setDone(rows); close(); } else setFailed(true);
              return saved;
            }}
            onLater={async (bill) => {
              setFailed(false);
              const saved = await act((s) => keepBill(s, bill, snap));
              if (saved) { setTold(keptText(bill.amount, bill.dueOn, snap.date)); setDone([]); close(); } else setFailed(true);
              return saved;
            }}
            onSave={async (rows, said, moves = []) => {
              setFailed(false);
              const saved = await act(async (s) => { await saveMoves(s, moves); await saveRows(s, rows, snap, said); });
              if (saved) { setTold(receivedText(moves, snap)); setDone(rows); close(); } else setFailed(true);
              return saved;
            }} />
          {failed && problem && <div ref={intoView}>{problem}</div>}
        </dialog>
      )}
    </>
  );
}
