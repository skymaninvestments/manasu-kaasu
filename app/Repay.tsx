import { IconArrowLeft, IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import { blankLender, type Due, type Lender, LENDER_KINDS, type LenderDraft, type LenderKind, owedInAll, owedTo, readLender, sameMonth } from "@/lib/borrow";
import { mainAccount, openAccounts, type Paid } from "@/lib/accounts";
import { walletShare } from "@/lib/cardbill";
import { dayMonth, readAmount, rupees } from "@/lib/money";
import { duesOf } from "@/lib/snap";
import type { Snapshot } from "@/lib/store";
import { CardCheck } from "./CardCheck";
import { LENDER_ICONS, LENDER_NAMES, LenderFields, ordinal } from "./Lender";
import type { Act } from "./page";
import { intoView, PaidWith } from "./PaidWith";
import { useGlide } from "./useGlide";

/** What to pay back, and when. The head marks it as paid; the partner can see it. */
export function Repay({ snap, act, asked = "" }: { snap: Snapshot; act: Act; /** The card whose bill to open, from a question asked aloud. */ asked?: string }) {
  const head = snap.me.role === "head";
  const dues = duesOf(snap).filter((d) => d.left > 0);
  const first = dues.find((d) => d.lender.id === asked);
  const paid = snap.repayments.filter((r) => sameMonth(r.paidOn, snap.date));
  const owed = owedInAll(snap);
  const shown = useGlide(owed);
  const [adding, setAdding] = useState<LenderKind | null>(null);
  return (
    <>
      <header className="bar">
        <a className="round" href="#plan" aria-label="Back to the plan"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>Repayments</h1>
      </header>
      <section className={`hero${owed ? "" : " done"}`} aria-live="polite">
        <span>{owed ? "You owe" : "Nothing to pay back"}</span>
        <strong>{rupees(shown)}</strong>
        <span>{dues[0] ? `Next: ${rupees(dues[0].left)} by ${dayMonth(dues[0].dueOn)}` : "Cards, loans and people, all together"}</span>
      </section>
      {dues.length > 0 && (
        <section className="stack">
          <h2>What to pay, and when</h2>
          <ul className="cards">{dues.map((d) => <DueCard key={d.lender.id + d.dueOn} due={d} snap={snap} act={act} checking={d === first} />)}</ul>
        </section>
      )}
      {paid.length > 0 && (
        <section className="card stack">
          <h2>Paid this month</h2>
          {paid.map((r) => (
            <div className="line" key={r.id}>
              <span>{snap.lenders.find((l) => l.id === r.lenderId)?.name}<span className="paid">{rupees(r.amount)} on {dayMonth(r.paidOn)}</span></span>
              {head && <button type="button" className="quiet" onClick={() => act((s) => s.removeRepayment(r.id))}>Undo</button>}
            </div>
          ))}
        </section>
      )}
      <section className="stack">
        <h2>Cards, loans and people</h2>
        {snap.lenders.length === 0 && <p className="note">Add your credit card, and every purchase on it gets a pay-by date.</p>}
        {snap.lenders.length > 0 && <ul className="cards">{snap.lenders.map((l) => <LenderCard key={l.id} lender={l} snap={snap} act={act} />)}</ul>}
        {head && (adding
          ? <AddLender key={adding} kind={adding} snap={snap} act={act} onDone={() => setAdding(null)} />
          : LENDER_KINDS.map((k) => <button key={k} type="button" className="soft" onClick={() => setAdding(k)}><IconPlus size={18} stroke={1.75} aria-hidden /> {k === "card" ? "Add a credit card" : k === "loan" ? "Add a loan" : "Add family or friend"}</button>))}
      </section>
    </>
  );
}

const Chip = ({ kind }: { kind: LenderKind }) => {
  const Icon = LENDER_ICONS[kind];
  return <span className={`chip square s-${kind}`}><Icon size={20} stroke={1.75} aria-hidden /></span>;
};

function DueCard({ due: d, snap, act, checking }: { due: Due; snap: Snapshot; act: Act; checking: boolean }) {
  const [open, setOpen] = useState(false);
  const [check, setCheck] = useState(checking);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [id, setId] = useState(() => crypto.randomUUID());
  const [paid, setPaid] = useState<Paid>({ lenderId: null, accountId: mainAccount(snap.accounts) });
  const accounts = openAccounts(snap.accounts);
  const late = d.dueOn < snap.date;
  const amount = readAmount(text);
  const purse = amount ? walletShare(d, Math.min(amount, d.left), paid.accountId, snap) : 0;
  const pay = (n: number) => { setText(String(n)); setNote(""); setCheck(false); setOpen(true); };
  async function save() {
    if (!amount) return setNote("Enter an amount above zero.");
    if (amount > d.left) return setNote(`Only ${rupees(d.left)} is left to pay here.`);
    setBusy(true);
    if (await act((s) => s.addRepayment({ id, lenderId: d.lender.id, amount, dueOn: d.dueOn, fromPurse: purse, accountId: paid.accountId }))) { setOpen(false); setId(crypto.randomUUID()); }
    setBusy(false);
  }
  return (
    <li className="card stack">
      <div className="line">
        <span className="name"><Chip kind={d.lender.kind} /><span>{d.lender.name}<span className="note block">{late ? `Was due ${dayMonth(d.dueOn)}, not marked as paid` : `Pay by ${dayMonth(d.dueOn)}`}{d.paid > 0 && ` · ${rupees(d.paid)} paid`}</span></span></span>
        <strong>{rupees(d.left)}</strong>
        {snap.me.role === "head" && !open && <button type="button" className="quiet" aria-label={`Mark ${d.lender.name}, ${dayMonth(d.dueOn)}, as paid`} onClick={() => pay(d.left)}>Mark as paid</button>}
      </div>
      {d.lender.kind === "card" && !open && <button type="button" className="soft" aria-expanded={check} onClick={() => setCheck(!check)}>{check ? "Close" : "Pay full, part or minimum?"}</button>}
      {check && !open && <CardCheck due={d} snap={snap} onPaid={snap.me.role === "head" ? pay : undefined} />}
      {open && (
        <>
          <label>How much did you pay? (₹)<input inputMode="decimal" value={text} onChange={(e) => { setText(e.target.value); setNote(""); }} /></label>
          {accounts.length > 0 && <PaidWith ways={{ accounts, cards: [] }} value={paid} onChange={setPaid} label="Paid from" />}
          {purse > 0 && <p className="effect short">{rupees(purse)} of this comes out of the wallet, because this month&apos;s plan had not kept it aside.</p>}
          {note && <p className="problem" role="alert">{note}</p>}
          <div className="pair" ref={intoView}>
            <button type="button" className="soft" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
            <button type="button" disabled={busy} onClick={save}>{busy ? "Saving…" : "Paid"}</button>
          </div>
        </>
      )}
    </li>
  );
}

function AddLender({ kind, snap, act, onDone }: { kind: LenderKind; snap: Snapshot; act: Act; onDone: () => void }) {
  const [draft, setDraft] = useState<LenderDraft>(blankLender(kind === "person" ? "" : LENDER_NAMES[kind]));
  const [id] = useState(() => crypto.randomUUID());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    const lender = readLender(kind, id, draft);
    if (typeof lender === "string") return setNote(lender);
    setBusy(true);
    if (await act((s) => s.addMoney([lender], []))) onDone();
    setBusy(false);
  }
  return (
    <div className="card stack">
      <div className="name"><Chip kind={kind} /><strong>{LENDER_NAMES[kind]}</strong></div>
      <LenderFields kind={kind} draft={draft} date={snap.date} askOwed onChange={(d) => { setNote(""); setDraft(d); }} />
      {note && <p className="problem" role="alert">{note}</p>}
      <div className="pair" ref={intoView}>
        <button type="button" className="soft" disabled={busy} onClick={onDone}>Cancel</button>
        <button type="button" disabled={busy} onClick={save}>{busy ? "Saving…" : "Add"}</button>
      </div>
    </div>
  );
}

function LenderCard({ lender: l, snap, act }: { lender: Lender; snap: Snapshot; act: Act }) {
  const [mode, setMode] = useState<"" | "edit" | "sure">("");
  const [draft, setDraft] = useState(blankLender());
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const owed = owedTo(l, snap);
  const about = l.kind === "card" ? `Statement on the ${ordinal(l.statementDay!)}, pay by the ${ordinal(l.dueDay!)}`
    : l.kind === "loan" ? `${rupees(l.emi!)} on the ${ordinal(Number(l.dueOn!.slice(8)))} of every month` : `Agreed to repay by ${dayMonth(l.dueOn!)}`;
  const state = l.finished ? (l.kind === "card" ? "Not in use" : "Finished") : "";
  async function run(change: Parameters<Act>[0]) {
    setBusy(true);
    if (await act(change)) setMode("");
    setBusy(false);
  }
  function save() {
    const next = readLender(l.kind, l.id, draft);
    if (typeof next === "string") return setNote(next);
    run((s) => s.editLender({ ...next, finished: l.finished }));
  }
  const text = (n: number | null) => (n ? String(n) : "");
  return (
    <li className={`card stack s-${l.kind}`}>
      <div className="line">
        <span className="name"><Chip kind={l.kind} /><span>{l.name}<span className="note block">{state || about}</span></span></span>
        {(owed > 0 || l.kind !== "loan") && <strong>{owed > 0 ? rupees(owed) : "Nothing owed"}</strong>}
        {snap.me.role === "head" && !mode && (
          <button type="button" className="quiet" aria-label={`Change ${l.name}`}
            onClick={() => { setDraft({ name: l.name, statementDay: text(l.statementDay), dueDay: text(l.dueDay), emi: text(l.emi), dueOn: l.dueOn ?? "", owed: text(l.owed) }); setNote(""); setMode("edit"); }}>Change</button>
        )}
      </div>
      {mode === "edit" && (
        <>
          <LenderFields kind={l.kind} draft={draft} date={l.dueOn && l.dueOn < snap.date ? l.dueOn : snap.date} askOwed onChange={(d) => { setNote(""); setDraft(d); }} />
          {note && <p className="problem" role="alert">{note}</p>}
          <div className="pair" ref={intoView}>
            <button type="button" className="soft" disabled={busy} onClick={() => setMode("")}>Cancel</button>
            <button type="button" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save"}</button>
          </div>
          {l.kind !== "person" && (
            <button type="button" className="quiet" disabled={busy} onClick={() => run((s) => s.editLender({ ...l, finished: !l.finished }))}>
              {l.kind === "card" ? (l.finished ? "Use this card again" : "Stop using this card") : l.finished ? "Not finished yet" : "Mark the loan as finished"}
            </button>
          )}
          <button type="button" className="quiet" disabled={busy} onClick={() => setMode("sure")}>Remove</button>
        </>
      )}
      {mode === "sure" && (
        <>
          <p>Remove {l.name}? Its repayments, and any money it added to a plan, are removed too.</p>
          <div className="pair" ref={intoView}>
            <button type="button" className="soft" disabled={busy} onClick={() => setMode("")}>Keep it</button>
            <button type="button" disabled={busy} onClick={() => run((s) => s.removeLender(l.id))}>Remove</button>
          </div>
        </>
      )}
    </li>
  );
}
