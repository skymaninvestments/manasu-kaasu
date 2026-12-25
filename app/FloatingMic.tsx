import { IconMicrophone, IconX } from "@tabler/icons-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { rupees } from "@/lib/money";
import { type Row, saveRows } from "@/lib/save";
import { purseOf } from "@/lib/snap";
import type { Snapshot } from "@/lib/store";
import { wakeVoice } from "@/lib/voice";
import type { Act } from "./page";
import { intoView } from "./PaidWith";
import { Speak } from "./Speak";

const openSheet = (el: HTMLDialogElement | null) => { if (el && !el.open) { el.showModal(); el.focus(); } };

/** The Home mic, on every other screen. One tap records, and closing the sheet leaves the person where they were. */
export function FloatingMic({ snap, act, named, problem }: { snap: Snapshot; act: Act; /** This screen has a mic of its own, so say what this one is for. */ named: boolean; /** Why the last save failed. The sheet covers the usual message. */ problem: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<Row[] | null>(null);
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
        {done && <p>{all("request") ? "Request sent." : all("budget") ? "Plan updated." : `Added. ${left < 0 ? `${rupees(-left)} over this month.` : `${rupees(left)} left in the wallet.`}`}</p>}
      </div>
      {/* Drawn within the tap itself, so phones let the mic and the spoken answer start. */}
      {!open && <button type="button" className={`fab${named ? " named" : ""}`} aria-label={named ? "I spent… Record what you spent" : "Record what you spent"} onClick={() => { place.current = window.scrollY; wakeVoice(); flushSync(() => { setDone(null); setFailed(false); setOpen(true); }); }}><IconMicrophone size={28} stroke={2} aria-hidden />{named && "I spent…"}</button>}
      {open && (
        <dialog className="sheet" tabIndex={-1} ref={openSheet} aria-labelledby="sheet-title" onClose={close}>
          <div className="bar">
            <h2 id="sheet-title">What did you spend?</h2>
            <button type="button" className="round" aria-label="Close" onClick={close}><IconX size={20} stroke={1.75} aria-hidden /></button>
          </div>
          <p className="note example">“Auto 120, coffee 40”, or “Can I buy shoes for 2,000?”</p>
          <Speak snap={snap} left={left} hint="Tap and speak" startNow
            onSave={async (rows, said) => {
              setFailed(false);
              const saved = await act((s) => saveRows(s, rows, snap, said));
              if (saved) { setDone(rows); close(); } else setFailed(true);
              return saved;
            }} />
          {failed && problem && <div ref={intoView}>{problem}</div>}
        </dialog>
      )}
    </>
  );
}
