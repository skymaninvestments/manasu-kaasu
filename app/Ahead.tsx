import { IconArrowLeft, IconCalendarStar, IconPlus } from "@tabler/icons-react";
import { type FormEvent, useState } from "react";
import { mainAccount, type Paid } from "@/lib/accounts";
import { asideBy, asideText, type Big, type BigEdit, eachMonth, freeFor, freeText, neededBy, payBig, pieceIn, piecesIn, planText, readBig, unpayBig, waitingCosts } from "@/lib/big";
import { dayMonth, fullness, monthStart, nextMonth, rupees } from "@/lib/money";
import type { Snapshot } from "@/lib/store";
import type { Act } from "./page";
import { anyWay, intoView, PaidWith, waysOf } from "./PaidWith";
import { useGlide } from "./useGlide";

/** Big costs that come now and then, each with how much of it is set aside. */
export function Ahead({ snap, act }: { snap: Snapshot; act: Act }) {
  const waiting = waitingCosts(snap), paid = snap.big.filter((b) => b.paidOn);
  const now = piecesIn(waiting, monthStart(snap.date)), next = piecesIn(waiting, nextMonth(snap.date));
  const shown = useGlide(now || next);
  const [adding, setAdding] = useState<string | null>(null);
  return (
    <>
      <header className="bar">
        <a className="round" href="#plan" aria-label="Back to the plan"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>Big costs ahead</h1>
      </header>
      {waiting.length > 0 && (
        <section className="hero pay-hero" aria-live="polite">
          <span>{now > 0 ? "Set aside this month" : next > 0 ? "Set aside each month, from next month" : "Nothing more to set aside"}</span>
          <strong>{rupees(shown)}</strong>
          <span>It stays in your own account. It is only kept out of “Money left”.</span>
        </section>
      )}
      {waiting.length === 0 && !adding && <p className="note">Insurance, a festival, school fees or a trip. Set a little aside each month, so it doesn&apos;t land all at once.</p>}
      <ul className="cards">{waiting.map((b) => <li key={b.id} className="card stack"><BigCard cost={b} snap={snap} act={act} /></li>)}</ul>
      {adding
        ? <section className="card stack" key={adding}><h2>Add a big cost</h2><BigForm snap={snap} text="Add" onCancel={() => setAdding(null)}
            onSave={async (b) => { if (await act((s) => s.addBig({ id: adding, ...b }))) setAdding(null); }} /></section>
        : <button type="button" className="soft" onClick={() => setAdding(crypto.randomUUID())}><IconPlus size={18} stroke={1.75} aria-hidden /> Add a big cost</button>}
      {paid.length > 0 && (
        <section className="card stack"><h2>Paid this month</h2>{paid.map((b) => (
          <div className="line" key={b.id}><span>{b.label}<span className="note block">{rupees(b.amount)} on {dayMonth(b.paidOn!)}</span></span>
            <button type="button" className="quiet" aria-label={`${b.label} is not paid`} onClick={() => act((s) => unpayBig(s, b, snap))}>Undo</button></div>
        ))}</section>
      )}
    </>
  );
}

/** Also shown on Home when the date is close: there "Not yet" closes it. */
export function BigCard({ cost: b, snap, act, onNotYet }: { cost: Big; snap: Snapshot; act: Act; onNotYet?: () => void }) {
  const [mode, setMode] = useState<"" | "pay" | "edit">("");
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState<Paid>({ lenderId: null, accountId: mainAccount(snap.accounts) });
  const ways = waysOf({ ...snap, lenders: [] }); // Set aside money, so never a card.
  const got = asideBy(b, snap.date);
  async function run(change: Parameters<Act>[0]) { setBusy(true); if (await act(change)) setMode(""); setBusy(false); }
  const pay = () => run((s) => payBig(s, b, paid.accountId, snap));
  return (
    <>
      <div className="line">
        <span className="name"><span className="chip c-save"><IconCalendarStar size={20} stroke={1.75} aria-hidden /></span>
          <span>{b.label}<span className={b.dueOn < snap.date ? "late block" : "note block"}>{neededBy(b, snap.date)}</span></span></span>
        <strong className="fixed">{rupees(b.amount)}</strong>
      </div>
      {mode === "edit" ? (
        <>
          <BigForm cost={b} snap={snap} text="Save" onCancel={() => setMode("")} onSave={(next) => run((s) => s.editBig(b.id, next))} />
          <button type="button" className="quiet" disabled={busy} onClick={() => run((s) => s.removeBig(b.id))}>Remove this cost</button>
        </>
      ) : (
        <>
          <div className="track" aria-hidden="true"><span style={{ width: `${fullness(got, b.amount) * 100}%` }} /></div>
          <span className="note">{asideText(b, snap.date)}{got < b.amount && `. ${rupees(eachMonth(b))} a month${pieceIn(b, monthStart(snap.date)) > 0 ? "" : " from next month"}`}</span>
          {mode === "pay" && <PaidWith ways={ways} value={paid} onChange={setPaid} label="Paid from" />}
          <div className="pair" ref={mode === "pay" ? intoView : undefined}>
            {mode === "pay" ? <button type="button" className="soft" disabled={busy} onClick={() => setMode("")}>Cancel</button>
              : onNotYet ? <button type="button" className="soft" disabled={busy} onClick={onNotYet}>Not yet</button>
              : <button type="button" className="soft" disabled={busy} aria-label={`Change ${b.label}`} onClick={() => setMode("edit")}>Change</button>}
            <button type="button" className={onNotYet || mode === "pay" || got >= b.amount ? "" : "soft"} disabled={busy} aria-label={`${b.label} is paid`} onClick={() => (mode === "" && anyWay(ways) ? setMode("pay") : pay())}>{busy ? "Saving…" : "Paid"}</button>
          </div>
        </>
      )}
    </>
  );
}

function BigForm({ cost, snap, text, onCancel, onSave }: { cost?: Big; snap: Snapshot; text: string; onCancel: () => void; onSave: (next: BigEdit) => Promise<unknown> }) {
  const [f, setF] = useState({ label: cost?.label ?? "", amount: cost ? String(cost.amount) : "", on: cost?.dueOn ?? "" });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const sofar = readBig({ ...f, label: f.label.trim() || "x" }, snap.date, cost);
  const shown = typeof sofar === "string" ? null : sofar;
  async function submit(e: FormEvent) {
    e.preventDefault();
    const read = readBig(f, snap.date, cost);
    if (typeof read === "string") return setNote(read);
    setNote("");
    setBusy(true);
    await onSave(read);
    setBusy(false);
  }
  return (
    <form className="sub-form stack" onSubmit={submit} noValidate>
      <div className="fields">
        <label className="full">What for?<input autoComplete="off" maxLength={60} value={f.label} placeholder="Car insurance" onChange={(e) => setF({ ...f, label: e.target.value })} /></label>
        <label>Amount (₹)<input inputMode="decimal" autoComplete="off" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></label>
        <label>Needed by<input type="date" className={f.on ? "" : "empty"} min={snap.date} value={f.on} onChange={(e) => setF({ ...f, on: e.target.value })} /></label>
      </div>
      {shown && <div className="set-aside" role="status"><strong>{planText(shown, snap.date)}</strong>{shown.had < shown.amount && <span>{freeText(eachMonth(shown), freeFor(shown.startOn, snap, cost), shown.startOn <= snap.date)}</span>}</div>}
      {note && <p className="problem" role="alert">{note}</p>}
      <div className="pair" ref={intoView}><button type="button" className="soft" disabled={busy} onClick={onCancel}>Cancel</button><button type="submit" disabled={busy}>{busy ? "Saving…" : text}</button></div>
    </form>
  );
}
