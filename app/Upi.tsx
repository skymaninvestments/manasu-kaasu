import { useRef, useState } from "react";
import { mainAccount, type Paid } from "@/lib/accounts";
import { CATEGORIES, CATEGORY_NAMES, type Category } from "@/lib/items";
import { dayMonth, readAmount, rupees, sum } from "@/lib/money";
import { smallPhoto } from "@/lib/photo";
import type { Row } from "@/lib/save";
import type { Snapshot } from "@/lib/store";
import { type Found, leftOut, rowsOf, type Sorted, WHY } from "@/lib/upi";
import { BasketIcon } from "./icons";
import { anyWay, intoView, PaidWith, waysOf } from "./PaidWith";

/** Says what happens to the screenshot before one is chosen. */
export function PickList({ sample, onPick }: { sample: boolean; onPick: (photo: () => Promise<Blob>) => void }) {
  const box = useRef<HTMLInputElement>(null);
  return (
    <div className="card stack" ref={intoView}>
      <p>Open your payment history in GPay, PhonePe or any UPI app, take a screenshot, and choose it here.</p>
      <p className="note">It can show names of people you paid. Sarvam reads it and keeps it for 8 days. This app does not keep it.</p>
      <button type="button" onClick={() => box.current?.click()}>Choose screenshot</button>
      <input ref={box} type="file" accept="image/*" hidden aria-label="Screenshot of your UPI history" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) onPick(() => smallPhoto(file)); }} />
      {sample && <button type="button" className="soft" onClick={() => onPick(async () => (await fetch("/sample-upi.png")).blob())}>Try a sample list</button>}
    </div>
  );
}

// Kept outside, or the page would jump back here on every change.
const toTop = (el: HTMLElement | null) => el?.scrollIntoView({ block: "center" });

/** Every payment found, ticked unless it seems to be counted already. Nothing is added until the button is tapped. */
export function PaymentList({ found, snap, onAdd, onCancel }: { found: Sorted; snap: Snapshot; onAdd: (rows: Row[]) => Promise<void>; onCancel: () => void }) {
  const [list, setList] = useState(found.list);
  const [open, setOpen] = useState("");
  const [paid, setPaid] = useState<Paid>({ lenderId: null, accountId: mainAccount(snap.accounts) });
  const [busy, setBusy] = useState(false);
  const ways = waysOf(snap), out = leftOut(found), on = list.filter((f) => f.on);
  const change = (id: string, next: Partial<Found>) => setList((all) => all.map((f) => (f.id === id ? { ...f, ...next } : f)));
  if (!list.length) return <><p>No payments to add from this month. {out}</p><button type="button" className="soft" onClick={onCancel}>OK</button></>;
  const wrong = on.some((f) => !(f.amount > 0));
  return (
    <>
      <h2 ref={toTop}>{list.length} {list.length === 1 ? "payment" : "payments"} found</h2>
      <section className="card stack">
        <ul className="found">{list.map((f) => (
          <li key={f.id}>
            <div className={f.on ? "pay-row" : "pay-row off"}>
              <input type="checkbox" checked={f.on} aria-label={`Add ${f.label}, ${rupees(f.amount)}`} onChange={(e) => change(f.id, { on: e.target.checked })} />
              <button type="button" aria-expanded={open === f.id} onClick={() => setOpen(open === f.id ? "" : f.id)}>
                <span className={`chip c-${f.category}`}><BasketIcon of={f.category} size={20} /></span>
                <span>{f.label}<span className="note block">{dayMonth(f.date)} · {f.why ? WHY[f.why] : CATEGORY_NAMES[f.category]}</span></span>
                <strong>{rupees(f.amount)}</strong>
              </button>
            </div>
            {open === f.id && (
              <div className="fields">
                <label className="full">What was it?<input defaultValue={f.label} maxLength={60} autoComplete="off" onChange={(e) => change(f.id, { label: e.target.value.trim() })} /></label>
                <label>Amount (₹)<input inputMode="decimal" autoComplete="off" defaultValue={f.amount} onChange={(e) => change(f.id, { amount: readAmount(e.target.value) ?? 0 })} /></label>
                <label>Basket<select value={f.category} onChange={(e) => change(f.id, { category: e.target.value as Category })}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_NAMES[c]}</option>)}</select></label>
              </div>
            )}
          </li>
        ))}</ul>
      </section>
      <p className="note">{out} Tap a payment to change it.</p>
      {anyWay(ways) && <PaidWith ways={ways} value={paid} onChange={setPaid} label="Paid from" />}
      {wrong && <p className="note" role="status">Fill in the missing amount first.</p>}
      <div className="pair">
        <button type="button" className="soft" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" disabled={busy || !on.length || wrong} onClick={async () => { setBusy(true); await onAdd(rowsOf(list, paid)); setBusy(false); }}>{busy ? "Saving…" : on.length ? `Add ${on.length} · ${rupees(sum(on.map((f) => f.amount)))}` : "Add"}</button>
      </div>
    </>
  );
}
