import { IconArrowLeft } from "@tabler/icons-react";
import { type FormEvent, useState } from "react";
import { CATEGORIES, CATEGORY_NAMES, type Category } from "@/lib/items";
import { dueOf, statementOf } from "@/lib/borrow";
import { dayMonth as day, readAmount, rupees, sum } from "@/lib/money";
import type { Purchase, Snapshot } from "@/lib/store";
import { FeelingField } from "./ItemCard";
import { BasketIcon, MoodIcon } from "./icons";
import type { Act } from "./page";
import { anyWay, PaidWith, waysOf } from "./PaidWith";

export function Spending({ snap, act, basket }: { snap: Snapshot; act: Act; basket: Category | null }) {
  const [editing, setEditing] = useState<string | null>(null);
  const list = snap.purchases.filter((p) => !basket || p.category === basket);
  const spent = basket ? snap.spent[basket] : sum(Object.values(snap.spent));
  const left = basket ? sum([snap.limits[basket], -spent]) : null;
  return (
    <>
      <header className="bar">
        <a className="round" href="#" aria-label="Back to home"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>{basket ? CATEGORY_NAMES[basket] : "This month"}</h1>
      </header>
      <label>
        Basket
        <select value={basket ?? ""} onChange={(e) => location.replace(`#spending/${e.target.value}`)}>
          <option value="">All baskets</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_NAMES[c]}</option>)}
        </select>
      </label>
      <p className="total">
        {rupees(spent)} spent{left !== null && (left < 0 ? `, ${rupees(-left)} over` : `, ${rupees(left)} left`)}
      </p>
      {snap.me.role === "member" && <p className="note">The total is for the whole family. Below are only your own purchases.</p>}
      {list.length === 0 && <p>Nothing here yet this month.</p>}
      <ul className="cards">
        {list.map((p) => (
          <li key={p.id} className={`card tint-${p.category}`}>
            {editing === p.id
              ? <Edit purchase={p} snap={snap} act={act} onDone={() => setEditing(null)} />
              : <Row purchase={p} snap={snap} onEdit={() => setEditing(p.id)} />}
          </li>
        ))}
      </ul>
    </>
  );
}

function Row({ purchase: p, snap, onEdit }: { purchase: Purchase; snap: Snapshot; onEdit: () => void }) {
  const who = snap.members.length > 1 ? snap.members.find((m) => m.id === p.userId)?.name : null;
  const name = p.label || CATEGORY_NAMES[p.category];
  return (
    <div className="line">
      <span className="name">
        <span className={`chip c-${p.category}`}><BasketIcon of={p.category} size={20} /></span>
        <span>{name}<span className="note block">{[day(p.date), who, (snap.lenders.find((l) => l.id === p.lenderId) ?? snap.accounts.find((a) => a.id === p.accountId))?.name].filter(Boolean).join(" · ")}{p.feeling && <> · <span className="mood"><MoodIcon of={p.feeling} size={16} />{p.feeling}</span></>}</span></span>
      </span>
      <strong>{rupees(p.amount)}</strong>
      {(snap.me.role === "head" || p.userId === snap.me.id) && <button type="button" className="quiet" onClick={onEdit} aria-label={`Edit ${name}`}>Edit</button>}
    </div>
  );
}

function Edit({ purchase: p, snap, act, onDone }: { purchase: Purchase; snap: Snapshot; act: Act; onDone: () => void }) {
  const [category, setCategory] = useState(p.category);
  const [feeling, setFeeling] = useState(p.feeling);
  const mine = p.userId === snap.me.id; // Only the person who felt it sees or changes it.
  const [date, setDate] = useState(p.date);
  const [paid, setPaid] = useState({ lenderId: p.lenderId, accountId: p.accountId });
  const { lenderId, accountId } = paid;
  const [moved, setMoved] = useState(p.nextStatement);
  const ways = waysOf(snap, p);
  const card = ways.cards.find((c) => c.id === lenderId);
  const account = ways.accounts.find((a) => a.id === accountId);
  const onStatementDay = card && date && statementOf(card, date) === date;
  const [sure, setSure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function run(change: Parameters<Act>[0]) {
    setBusy(true);
    if (await act(change)) onDone();
    setBusy(false);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const amount = readAmount(String(form.get("amount")));
    if (!amount) return setNote("Enter an amount above zero.");
    run((s) => s.editPurchase(p.id, { label: String(form.get("label")).trim(), amount, category, feeling: mine ? feeling : undefined, date, lenderId, accountId, nextStatement: card ? Boolean(onStatementDay && moved) : p.nextStatement && lenderId === p.lenderId }));
  }
  if (sure) {
    return (
      <div className="stack">
        <p>Delete {p.label || "this purchase"}, {rupees(p.amount)}? The money goes back to the wallet.</p>
        <div className="pair">
          <button type="button" className="soft" disabled={busy} onClick={() => setSure(false)}>Keep it</button>
          <button type="button" disabled={busy} onClick={() => run((s) => s.removePurchase(p.id))}>Delete</button>
        </div>
      </div>
    );
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div className="fields">
        <label>What for?<input name="label" defaultValue={p.label} maxLength={60} /></label>
        <label>Amount (₹)<input name="amount" inputMode="decimal" defaultValue={p.amount} required /></label>
        {!p.billId && (
          <label>Basket<select value={category} onChange={(e) => setCategory(e.target.value as Category)}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_NAMES[c]}</option>)}</select></label>
        )}
        <label>Date<input name="date" type="date" value={date} onChange={(e) => setDate(e.target.value)} max={snap.date} required /></label>
        {mine && <FeelingField value={feeling} onChange={setFeeling} />}
        {anyWay(ways) && <PaidWith ways={ways} value={paid} onChange={setPaid} />}
      </div>
      {onStatementDay && <label className="check"><input type="checkbox" checked={moved} onChange={(e) => setMoved(e.target.checked)} />The bank put this on the next statement</label>}
      {account && date && date < account.openedOn && <p className="note">This was before you added {account.name}, so its balance stays the same.</p>}
      {card && date && <p className="effect">Pay by {day(dueOf(card, date, Boolean(onStatementDay && moved)))}. It doesn&apos;t come out of the wallet now.</p>}
      {note && <p className="problem" role="alert">{note}</p>}
      <div className="pair">
        <button type="button" className="soft" disabled={busy} onClick={onDone}>Cancel</button>
        <button type="submit" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
      </div>
      <button type="button" className="quiet" disabled={busy} onClick={() => setSure(true)}>Delete</button>
    </form>
  );
}
