import { useRef, useState } from "react";
import { mainAccount, type NewMove, openAccounts, type Paid } from "@/lib/accounts";
import { CATEGORIES, CATEGORY_NAMES, type Category } from "@/lib/items";
import { dayMonth, readAmount, rupees, sum } from "@/lib/money";
import { smallPhoto } from "@/lib/photo";
import type { Row } from "@/lib/save";
import type { Snapshot } from "@/lib/store";
import { type Found, inBalance, leftOut, movesOf, type Received, rowsOf, type Sorted, WHY } from "@/lib/upi";
import { monthAgo } from "@/lib/when";
import { BasketIcon } from "./icons";
import { anyWay, intoView, paidName, PaidWith, waysOf } from "./PaidWith";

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
export function PaymentList({ found, snap, onAdd, onCancel }: { found: Sorted; snap: Snapshot; onAdd: (rows: Row[], moves: NewMove[]) => Promise<void>; onCancel: () => void }) {
  const [list, setList] = useState(found.list);
  const [open, setOpen] = useState("");
  const [money, setMoney] = useState(found.money);
  const ways = waysOf(snap), accounts = openAccounts(snap.accounts);
  // With more than one, the person says which. A guess would put the wrong balance on the screen.
  const [paid, setPaid] = useState<Paid | null>(ways.accounts.length + ways.cards.length > 1 ? null : { lenderId: null, accountId: mainAccount(snap.accounts) });
  const [busy, setBusy] = useState(false);
  const out = leftOut(found), on = list.filter((f) => f.on);
  const change = (id: string, next: Partial<Found>) => setList((all) => all.map((f) => (f.id === id ? { ...f, ...next } : f)));
  const take = (id: string, next: Partial<Received>) => setMoney((all) => all.map((r) => (r.id === id ? { ...r, ...next } : r)));
  if (!list.length && !money.length) return <><p>No payments to add. {out}</p><button type="button" className="soft" onClick={onCancel}>OK</button></>;
  const moves = movesOf(money, snap);
  const wrong = on.some((f) => !(f.amount > 0)) ? "Fill in the missing amount first." : !paid && on.some((f) => !f.paid) ? "Choose where these were paid from." : money.some((r) => r.on && !r.accountId) ? "Choose which account got the money." : "";
  return (
    <>
      <h2 ref={toTop}>{list.length + money.length} {list.length + money.length === 1 ? "payment" : "payments"} found</h2>
      {list.length > 0 && <section className="card stack">
        {anyWay(ways) && <PaidWith ways={ways} value={paid} onChange={setPaid} label="Paid from" />}
        <ul className="found">{list.map((f) => (
          <li key={f.id}>
            <div className={f.on ? "pay-row" : "pay-row off"}>
              <input type="checkbox" checked={f.on} aria-label={`Add ${f.label}, ${rupees(f.amount)}`} onChange={(e) => change(f.id, { on: e.target.checked })} />
              <button type="button" aria-expanded={open === f.id} onClick={() => setOpen(open === f.id ? "" : f.id)}>
                <span className={`chip c-${f.category}`}><BasketIcon of={f.category} size={20} /></span>
                <span>{f.label}<span className="note block">{f.why !== "unsure" && `${dayMonth(f.date)} · `}{f.why ? WHY[f.why] : CATEGORY_NAMES[f.category]}{f.paid && ` · ${paidName(ways, f.paid)}`}</span></span>
                <strong>{rupees(f.amount)}</strong>
              </button>
            </div>
            {open === f.id && (
              <div className="fields">
                <label className="full">What was it?<input defaultValue={f.label} maxLength={60} autoComplete="off" onChange={(e) => change(f.id, { label: e.target.value.trim() })} /></label>
                <label>Amount (₹)<input inputMode="decimal" autoComplete="off" defaultValue={f.amount} onChange={(e) => change(f.id, { amount: readAmount(e.target.value) ?? 0 })} /></label>
                <label>Basket<select value={f.category} onChange={(e) => change(f.id, { category: e.target.value as Category })}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_NAMES[c]}</option>)}</select></label>
                <label className="full">Date<input type="date" min={monthAgo(snap.date)} max={snap.date} value={f.date} onChange={(e) => e.target.value && change(f.id, { date: e.target.value, why: f.why === "unsure" ? null : f.why, on: f.why === "unsure" || f.on })} /></label>
                {ways.accounts.length + ways.cards.length > 1 && <PaidWith ways={ways} value={f.paid ?? paid} onChange={(p) => change(f.id, { paid: p })} label="This one was paid from" />}
              </div>
            )}
          </li>
        ))}</ul>
      </section>}
      {money.length > 0 && (
        <section className="card stack" aria-label="Money received">
          <div><h2>Money received</h2><span className="note">It goes into the account&apos;s balance. “Money left” stays the same.</span></div>
          <ul className="found">{money.map((r) => (
            <li key={r.id}>
              <label className={r.on ? "pay-row" : "pay-row off"}>
                <input type="checkbox" checked={r.on} onChange={(e) => take(r.id, { on: e.target.checked })} />
                <span>{r.label}<span className="note block">{r.why !== "unsure" && dayMonth(r.date)}{r.why ? `${r.why === "unsure" ? "" : " · "}${WHY[r.why]}` : r.income ? ` · ${r.income.label}` : ""}</span></span>
                <strong>+ {rupees(r.amount)}</strong>
              </label>
              {r.on && <label className="into">Into<select value={r.accountId ?? "?"} aria-label={`${r.label} went into`} onChange={(e) => take(r.id, { accountId: e.target.value })}>
                {!r.accountId && <option value="?" disabled>Choose the account</option>}
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name === a.bank ? a.name : `${a.name}, ${a.bank}`}</option>)}
              </select></label>}
              {r.on && inBalance(r, snap) && <span className="note" role="status">This came before you added the account, so its balance has it already. It won&apos;t be added again.</span>}
            </li>
          ))}</ul>
        </section>
      )}
      <p className="note">{out}{list.length > 0 && " Tap a payment to change it."}</p>
      {wrong && <p className="note" role="status">{wrong}</p>}
      <div className="pair">
        <button type="button" className="soft" disabled={busy} onClick={onCancel}>Cancel</button>
        <button type="button" disabled={busy || !(on.length + moves.length) || !!wrong} onClick={async () => { setBusy(true); await onAdd(rowsOf(list, paid ?? undefined), moves); setBusy(false); }}>{busy ? "Saving…" : moves.length ? `Add ${on.length + moves.length}` : on.length ? `Add ${on.length} · ${rupees(sum(on.map((f) => f.amount)))}` : "Add"}</button>
      </div>
    </>
  );
}
