import { IconMicrophone, IconX } from "@tabler/icons-react";
import { type ReactNode, useContext, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { keepRows } from "@/lib/kept";
import { rupees, sum } from "@/lib/money";
import { type Row, saveRows } from "@/lib/save";
import { purseOf } from "@/lib/snap";
import type { Purchase, Snapshot } from "@/lib/store";
import { keepBill, keptText } from "@/lib/topay";
import { receivedText, saveMoves } from "@/lib/upi";
import { wakeVoice } from "@/lib/voice";
import { pastText } from "@/lib/when";
import type { Act } from "./page";
import { intoView } from "./PaidWith";
import { Speak } from "./Speak";
import { StoreContext } from "./StoreContext";

const openSheet = (el: HTMLDialogElement | null) => { if (el && !el.open) { el.showModal(); el.focus(); } };

const EXAMPLES = ["How much is left for food?", "2,500 ரூபாக்கு ஷூ வாங்கலாமா?", "Auto 120, coffee 40"] as const;
const TRY = { budget: "“Groceries 8,000”", request: "“New shoes, 2,000”", any: "“Auto 120, coffee 40”, or “How much is left for food?”" };

/** The one mic, in the bar at the bottom of the main screens and in the corner of the others. One tap records, and closing the sheet leaves the person where they were. */
export function FloatingMic({ snap, act, problem, docked, only, onAdded }: { snap: Snapshot; act: Act; /** It sits in the bar. */ docked?: boolean; /** On the plan every card is a budget, and on the requests page every card is a request. */ only?: "budget" | "request"; /** Runs in the same moment the new numbers appear, so the coins can start. */ onAdded?: (bought: Purchase[], rows: Row[]) => void; /** Why the last save failed. The sheet covers the usual message. */ problem: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<Row[] | null>(null);
  /** What to say instead of "Added". */
  const [told, setTold] = useState("");
  const left = purseOf(snap).left;
  const learning = useContext(StoreContext)?.sample || snap.purchases.length === 0;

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
      {!open && <button type="button" className={docked ? "mic" : "fab"} aria-label={only === "budget" ? "Say a budget" : only === "request" ? "Say what you need" : "Say what you spent, or ask"} onClick={() => { place.current = window.scrollY; wakeVoice(); flushSync(() => { setDone(null); setFailed(false); setOpen(true); }); }}><IconMicrophone size={docked ? 34 : 28} stroke={2} aria-hidden /></button>}
      {open && (
        <dialog className="sheet" tabIndex={-1} ref={openSheet} aria-labelledby="sheet-title" onClose={close}>
          <div className="bar">
            <h2 id="sheet-title">{only === "budget" ? "Fill a basket" : only === "request" ? "Ask the family" : "Say it or ask it"}</h2>
            <button type="button" className="round" aria-label="Close" onClick={close}><IconX size={20} stroke={1.75} aria-hidden /></button>
          </div>
          <p className="note example">{TRY[only ?? "any"]}</p>
          <Speak snap={snap} left={left} only={only} hint="Tap and speak" startNow examples={learning && !only ? EXAMPLES : undefined}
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
              let bought: Purchase[] = [];
              const saved = await act(async (s) => { await saveMoves(s, moves); bought = await saveRows(s, rows, snap, said); }, () => {
                setTold([pastText(rows, snap.date), receivedText(moves, snap)].filter(Boolean).join(" ")); setDone(rows); close();
                if (onAdded && bought.length) place.current = null; // The coins need the screen to stay where it is.
                onAdded?.(bought, rows);
              });
              if (!saved) setFailed(true);
              return saved;
            }} />
          {failed && problem && <div ref={intoView}>{problem}</div>}
        </dialog>
      )}
    </>
  );
}
