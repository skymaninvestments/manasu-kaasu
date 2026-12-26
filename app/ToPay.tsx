import { IconArrowLeft, IconChevronRight, IconPlus, IconReceipt } from "@tabler/icons-react";
import { type FormEvent, useState } from "react";
import { mainAccount, type Paid } from "@/lib/accounts";
import { CATEGORIES, CATEGORY_NAMES, type Category } from "@/lib/items";
import { dayMonth, monthName, nextMonth, rupees, sum } from "@/lib/money";
import type { Snapshot } from "@/lib/store";
import { comingUp, isAside, keepBill, payBill, readToPay, type ToPay, whenDue } from "@/lib/topay";
import { BasketIcon } from "./icons";
import type { Act } from "./page";
import { anyWay, intoView, PaidWith, waysOf } from "./PaidWith";
import { useGlide } from "./useGlide";

/** Bills not paid yet and money to pay back, by month. */
export function ToPayList({ snap, act }: { snap: Snapshot; act: Act }) {
  const all = comingUp(snap);
  const now = all.filter((c) => isAside(c.on, snap.date));
  const months = [...new Set(all.filter((c) => !now.includes(c)).map((c) => c.on.slice(0, 7)))];
  const aside = sum(now.map((c) => c.amount));
  const shown = useGlide(aside);
  const [adding, setAdding] = useState<string | null>(null);
  const list = (part: typeof all) => (
    <ul className="cards">{part.map((c) => (c.bill
      ? <li key={c.key} className="card stack"><BillCard bill={c.bill} snap={snap} act={act} /></li>
      : <li key={c.key}><a className="card line go" href="#repay"><span><strong>{c.name}</strong><span className="note block">{whenDue(c.on, snap.date)}</span></span><strong className="fixed">{rupees(c.amount)}</strong><IconChevronRight size={20} stroke={1.75} aria-hidden /></a></li>))}</ul>
  );
  return (
    <>
      <header className="bar">
        <a className="round" href="#" aria-label="Back to home"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>To pay</h1>
      </header>
      <section className="hero pay-hero" aria-live="polite">
        <span>{aside > 0 ? "To pay this month" : "Nothing to pay this month"}</span>
        <strong>{rupees(shown)}</strong>
        {snap.toPay.some((b) => isAside(b.dueOn, snap.date)) && <span>“A day is safe” already leaves out your bills</span>}
      </section>
      {now.length > 0 && <section className="stack"><h2>{monthName(snap.date)}</h2>{list(now)}</section>}
      {months.map((m) => <section className="stack" key={m}><h2>{monthName(`${m}-01`)}{m.slice(0, 4) !== nextMonth(snap.date).slice(0, 4) && ` ${m.slice(0, 4)}`}</h2>{list(all.filter((c) => c.on.startsWith(m)))}</section>)}
      {all.length === 0 && <p className="note">Snap a bill and tap “Pay later”, and it waits here until you pay it.</p>}
      {adding
        ? <section className="card stack" key={adding}><h2>Add a bill</h2><BillForm snap={snap} text="Add" onCancel={() => setAdding(null)}
            onSave={async (next) => { if (await act((s) => keepBill(s, { id: adding, ...next }, snap))) setAdding(null); }} /></section>
        : <button type="button" className="soft" onClick={() => setAdding(crypto.randomUUID())}><IconPlus size={18} stroke={1.75} aria-hidden /> Add a bill</button>}
    </>
  );
}

/** One bill, with "Paid". Also shown on Home when its last date is close: there "Not yet" closes it. */
export function BillCard({ bill: b, snap, act, onNotYet }: { bill: ToPay; snap: Snapshot; act: Act; onNotYet?: () => void }) {
  const [mode, setMode] = useState<"" | "pay" | "edit">("");
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState<Paid>({ lenderId: null, accountId: mainAccount(snap.accounts) });
  const ways = waysOf(snap);
  const late = b.dueOn < snap.date;
  async function run(change: Parameters<Act>[0]) { setBusy(true); if (await act(change)) setMode(""); setBusy(false); }
  const pay = () => run((s) => payBill(s, b, paid, snap));
  return (
    <>
      <div className="line">
        <span className="name"><span className={`chip c-${b.category}`}>{b.category === "bills_other" ? <IconReceipt size={20} stroke={1.75} aria-hidden /> : <BasketIcon of={b.category} size={20} />}</span>
          <span>{b.label}<span className={late ? "late block" : "note block"}>{whenDue(b.dueOn, snap.date)}</span></span></span>
        <strong className="fixed">{rupees(b.amount)}</strong>
      </div>
      {mode === "edit" ? (
        <>
          <BillForm bill={b} snap={snap} text="Save" onCancel={() => setMode("")} onSave={(next) => run((s) => s.editToPay(b.id, next))} />
          <button type="button" className="quiet" disabled={busy} onClick={() => run((s) => s.removeToPay([b.id]))}>Remove this bill</button>
        </>
      ) : (
        <>
          {mode === "pay" && <PaidWith ways={ways} value={paid} onChange={setPaid} label="Paid from" />}
          <div className="pair" ref={mode === "pay" ? intoView : undefined}>
            {mode === "pay" ? <button type="button" className="soft" disabled={busy} onClick={() => setMode("")}>Cancel</button>
              : onNotYet ? <button type="button" className="soft" disabled={busy} onClick={onNotYet}>Not yet</button>
              : <button type="button" className="soft" disabled={busy} aria-label={`Change ${b.label}`} onClick={() => setMode("edit")}>Change</button>}
            <button type="button" disabled={busy} aria-label={`${b.label} is paid`} onClick={() => (mode === "" && anyWay(ways) ? setMode("pay") : pay())}>{busy ? "Saving…" : "Paid"}</button>
          </div>
        </>
      )}
    </>
  );
}

type Ready = { label: string; amount: number; dueOn: string; category: Category };
function BillForm({ bill, snap, text, onCancel, onSave }: { bill?: ToPay; snap: Snapshot; text: string; onCancel: () => void; onSave: (next: Ready) => Promise<unknown> }) {
  const [on, setOn] = useState(bill?.dueOn ?? "");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? "");
    const read = readToPay({ label: get("called"), amount: get("amount"), on }, snap.date, bill?.dueOn);
    if (typeof read === "string") return setNote(read);
    setNote("");
    setBusy(true);
    await onSave({ ...read, category: get("basket") as Category });
    setBusy(false);
  }
  return (
    <form className="sub-form stack" onSubmit={submit} noValidate>
      <div className="fields">
        <label className="full">What for?<input name="called" autoComplete="off" maxLength={60} defaultValue={bill?.label} placeholder="Electricity" /></label>
        <label>Amount (₹)<input name="amount" inputMode="decimal" autoComplete="off" defaultValue={bill?.amount} /></label>
        <label>Pay by<input type="date" className={on ? "" : "empty"} min={snap.date} value={on} onChange={(e) => setOn(e.target.value)} /></label>
        <label className="full">Basket<select name="basket" defaultValue={bill?.category ?? "bills_other"}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_NAMES[c]}</option>)}</select></label>
      </div>
      {note && <p className="problem" role="alert">{note}</p>}
      <div className="pair" ref={intoView}><button type="button" className="soft" disabled={busy} onClick={onCancel}>Cancel</button><button type="submit" disabled={busy}>{busy ? "Saving…" : text}</button></div>
    </form>
  );
}

/** The nearest thing to pay, as one small button on Home, so the mic stays on the first screen. */
export function nextText(amount: number, on: string, date: string) {
  return on < date ? `${rupees(amount)} was due ${dayMonth(on)}` : on === date ? `${rupees(amount)} today` : `${rupees(amount)} by ${dayMonth(on)}`;
}
