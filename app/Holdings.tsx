import { IconPlus } from "@tabler/icons-react";
import { type FormEvent, useState } from "react";
import { type Holding, HOLDING_NAMES, HOLDINGS, type HoldingEdit, readHolding } from "@/lib/holdings";
import { dayMonth, rupees, sum } from "@/lib/money";
import type { Snapshot } from "@/lib/store";
import type { Act } from "./page";
import { intoView } from "./PaidWith";

/** Savings outside the bank accounts. Typed in by hand, and never part of the money left to spend. */
export function Holdings({ snap, act }: { snap: Snapshot; act: Act }) {
  const [open, setOpen] = useState<string | null>(null);
  const [fresh, setFresh] = useState("");
  return (
    <section className="card stack">
      <div className="line"><h2>Savings and investments</h2>{snap.holdings.length > 0 && <strong>{rupees(sum(snap.holdings.map((h) => h.amount)))}</strong>}</div>
      {snap.holdings.length === 0 && <p className="note">A fixed deposit, funds, stocks or gold. The app looks at these only when a card bill is bigger than what&apos;s free.</p>}
      {snap.holdings.map((h) => open === h.id
        ? <HoldingForm key={h.id} was={h} onCancel={() => setOpen(null)} onRemove={() => act((s) => s.removeHolding(h.id), () => setOpen(null))} onSave={(e) => act((s) => s.editHolding(h.id, e), () => setOpen(null))} />
        : <div className="line" key={h.id}><span>{h.name}<span className="note block">{h.name === HOLDING_NAMES[h.kind] ? "" : `${HOLDING_NAMES[h.kind]} · `}Worth this on {dayMonth(h.asOf)}</span></span><span className="fixed">{rupees(h.amount)}</span>
            <button type="button" className="quiet" aria-label={`Change ${h.name}`} onClick={() => setOpen(h.id)}>Change</button></div>)}
      {open === "new" ? <HoldingForm key={fresh} onCancel={() => setOpen(null)} onSave={(e) => act((s) => s.addHolding({ id: fresh, ...e }), () => setOpen(null))} />
        : <button type="button" className="soft" onClick={() => { setFresh(crypto.randomUUID()); setOpen("new"); }}><IconPlus size={18} stroke={1.75} aria-hidden /> Add savings</button>}
    </section>
  );
}

function HoldingForm({ was, onSave, onCancel, onRemove }: { was?: Holding; onSave: (edit: HoldingEdit) => Promise<boolean>; onCancel: () => void; onRemove?: () => Promise<boolean> }) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const run = async (job: () => Promise<boolean>) => { setBusy(true); if (!(await job())) setBusy(false); };
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget), text = (k: string) => String(form.get(k) ?? "");
    const read = readHolding(text("kind"), text("called"), text("worth"));
    if (typeof read === "string") return setNote(read);
    run(() => onSave(read));
  }
  return (
    <form className="stack" onSubmit={submit} noValidate>
      <div className="fields">
        <label className="full">Kind<select name="kind" defaultValue={was?.kind ?? "deposit"}>{HOLDINGS.map((k) => <option key={k} value={k}>{HOLDING_NAMES[k]}</option>)}</select></label>
        <label className="full">What do you call it?<input name="called" autoComplete="off" maxLength={40} defaultValue={was?.name} placeholder="SBI deposit" /></label>
        <label className="full">Worth today (₹)<input name="worth" inputMode="decimal" defaultValue={was?.amount} /></label>
      </div>
      <p className="note">Never enter an account or folio number.</p>
      {note && <p className="problem" role="alert">{note}</p>}
      <div className="pair" ref={intoView}><button type="button" className="soft" disabled={busy} onClick={onCancel}>Cancel</button><button type="submit" disabled={busy}>{busy ? "Saving…" : was ? "Save" : "Add"}</button></div>
      {onRemove && <button type="button" className="quiet" disabled={busy} onClick={() => run(onRemove)}>Remove</button>}
    </form>
  );
}
