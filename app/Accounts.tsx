import { IconArrowLeft, IconBuildingBank, IconChevronDown, IconPlus } from "@tabler/icons-react";
import { type FormEvent, useState } from "react";
import { type Account, effectOn, type Move, type MoveKind, openAccounts, readAccount } from "@/lib/accounts";
import { sameMonth } from "@/lib/borrow";
import { CATEGORY_NAMES } from "@/lib/items";
import { dayMonth, readAmount, rupees, sum } from "@/lib/money";
import type { Snapshot } from "@/lib/store";
import type { Act } from "./page";
import { intoView } from "./PaidWith";
import { Holdings } from "./Holdings";
import { useGlide } from "./useGlide";

/** What is in each bank account. The wallet is the month's budget; this is where the money sits. */
export function Accounts({ snap, act }: { snap: Snapshot; act: Act }) {
  const open = openAccounts(snap.accounts);
  const closed = snap.accounts.filter((a) => a.closed);
  const total = sum(open.map((a) => a.balance));
  const shown = useGlide(total);
  const [adding, setAdding] = useState(false);
  return (
    <>
      <header className="bar">
        <a className="round" href="#plan" aria-label="Back to the plan"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>Bank accounts</h1>
      </header>
      {open.length > 0 && (
        <section className="hero" aria-live="polite">
          <span>In your accounts</span><strong>{rupees(shown)}</strong>
          <span>Home shows what is safe to spend</span>
        </section>
      )}
      {open.length === 0 && !adding && <p className="note">Add an account with what is in it today. Then the balance follows what you spend, pay and receive.</p>}
      {open.length > 0 && <ul className="cards">{open.map((a, i) => <AccountCard key={a.id} account={a} main={i === 0} snap={snap} act={act} />)}</ul>}
      {adding ? <AddAccount act={act} onDone={() => setAdding(false)} />
        : <button type="button" className="soft" onClick={() => setAdding(true)}><IconPlus size={18} stroke={1.75} aria-hidden /> Add a bank account</button>}
      {open.length > 0 && <p className="note">The app isn&apos;t connected to your bank. If a balance looks wrong, correct it here.</p>}
      <Holdings snap={snap} act={act} />
      {closed.length > 0 && (
        <section className="card stack">
          <h2>Closed</h2>
          {closed.map((a) => (
            <div className="line" key={a.id}><span>{a.name}<span className="note block">{a.bank}</span></span><span className="fixed">{rupees(a.balance)}</span>
              <button type="button" className="quiet" aria-label={`Open ${a.name} again`} onClick={() => act((s) => s.closeAccount(a.id, false))}>Open again</button></div>
          ))}
        </section>
      )}
    </>
  );
}

type Line = { id: string; label: string; date: string; amount: number; move?: Move };
/** This month in one account, newest first. */
function history(a: Account, snap: Snapshot): Line[] {
  const name = (id: string | null) => snap.accounts.find((x) => x.id === id)?.name ?? "";
  const words = (m: Move) => m.kind === "transfer" ? (m.accountId === a.id ? `To ${name(m.toAccountId)}` : `From ${name(m.accountId)}`)
    : m.label || { income: "Income", in: "Money in", out: "Money out", correct: "Balance corrected", transfer: "" }[m.kind];
  return [
    ...snap.moves.filter((m) => m.accountId === a.id || m.toAccountId === a.id).map((m) => ({ id: m.id, label: words(m), date: m.date, amount: effectOn(m, a.id), move: m })),
    ...snap.purchases.filter((p) => p.accountId === a.id && p.date >= a.openedOn).map((p) => ({ id: p.id, label: p.label || CATEGORY_NAMES[p.category], date: p.date, amount: -p.amount })),
    ...snap.repayments.filter((r) => r.accountId === a.id && r.paidOn >= a.openedOn && sameMonth(r.paidOn, snap.date)).map((r) => ({ id: r.id, label: `Paid ${snap.lenders.find((l) => l.id === r.lenderId)?.name ?? "back"}`, date: r.paidOn, amount: -r.amount })),
  ].sort((x, y) => y.date.localeCompare(x.date));
}

type Mode = "" | "in" | "out" | "transfer" | "correct" | "name" | "close";

function AccountCard({ account: a, main, snap, act }: { account: Account; main: boolean; snap: Snapshot; act: Act }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("");
  const [all, setAll] = useState(false);
  const shown = useGlide(a.balance);
  const lines = open ? history(a, snap) : [];
  const others = openAccounts(snap.accounts).filter((x) => x.id !== a.id);
  const button = (m: Mode, text: string) => <button type="button" className="soft" aria-pressed={mode === m} onClick={() => setMode(mode === m ? "" : m)}>{text}</button>;
  return (
    <li className="card stack">
      <button type="button" className="pick line wide" aria-expanded={open} onClick={() => { setOpen(!open); setMode(""); }}>
        <span className="name"><span className="chip square s-loan"><IconBuildingBank size={20} stroke={1.75} aria-hidden /></span>
          <span>{a.name}<span className="note block">{[a.name !== a.bank && a.bank, main && "Main"].filter(Boolean).join(" · ")}</span></span></span>
        <strong>{rupees(shown)}</strong>
        <IconChevronDown size={20} stroke={1.75} aria-hidden className={open ? "turned" : ""} />
      </button>
      {open && (
        <>
          <div className="chips">
            {button("in", "Money in")}{button("out", "Money out")}{others.length > 0 && button("transfer", "Move money")}{button("correct", "Correct balance")}
          </div>
          {(mode === "in" || mode === "out" || mode === "transfer") && <MoveForm key={mode} kind={mode} account={a} others={others} act={act} onDone={() => setMode("")} />}
          {mode === "correct" && <Correct account={a} act={act} onDone={() => setMode("")} />}
          <strong>This month</strong>
          {lines.length === 0 && <p className="note">Nothing yet. It started with {rupees(a.opening)} on {dayMonth(a.openedOn)}.</p>}
          {lines.slice(0, all ? undefined : 5).map((l) => (
            <div className="line" key={l.id}>
              <span>{l.label}<span className="note block">{dayMonth(l.date)}</span></span>
              <span className={l.amount > 0 ? "fixed plus" : "fixed"}>{l.amount > 0 ? "+" : ""}{rupees(l.amount)}</span>
              {l.move && <button type="button" className="quiet" aria-label={`Undo ${l.label}`} onClick={() => act((s) => s.removeMove(l.id))}>Undo</button>}
            </div>
          ))}
          {lines.length > 5 && !all && <button type="button" className="quiet" onClick={() => setAll(true)}>Show all {lines.length}</button>}
          {mode !== "name" && mode !== "close" && <button type="button" className="quiet" onClick={() => setMode("name")}>{main ? "Rename or close" : "Rename, close or make it the main account"}</button>}
          {(mode === "name" || mode === "close") && <Change account={a} main={main} closing={mode === "close"} act={act} onClose={() => setMode("close")} onDone={() => setMode("")} />}
        </>
      )}
    </li>
  );
}

function useSave(act: Act, onDone: () => void) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const save = async (change: Parameters<Act>[0]) => { setBusy(true); if (await act(change)) onDone(); setBusy(false); };
  return { busy, note, setNote, save };
}
const Buttons = ({ busy, text, onCancel }: { busy: boolean; text: string; onCancel: () => void }) => (
  <div className="pair" ref={intoView}><button type="button" className="soft" disabled={busy} onClick={onCancel}>Cancel</button><button type="submit" disabled={busy}>{busy ? "Saving…" : text}</button></div>
);
const field = (e: FormEvent<HTMLFormElement>, name: string) => String(new FormData(e.currentTarget).get(name) ?? "");

function MoveForm({ kind, account: a, others, act, onDone }: { kind: Extract<MoveKind, "in" | "out" | "transfer">; account: Account; others: Account[]; act: Act; onDone: () => void }) {
  const [id] = useState(() => crypto.randomUUID());
  const { busy, note, setNote, save } = useSave(act, onDone);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const amount = readAmount(field(e, "amount"));
    if (!amount) return setNote("Enter an amount above zero.");
    const toAccountId = kind === "transfer" ? field(e, "to") : null, label = field(e, "label").trim();
    save((s) => s.addMove({ id, kind, accountId: a.id, toAccountId, amount, label, incomeId: null }));
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div className="fields">
        <label>Amount (₹)<input name="amount" inputMode="decimal" autoFocus required /></label>
        {kind === "transfer" ? <label className="full">To<select name="to">{others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></label>
          : <label>What for?<input name="label" maxLength={60} placeholder={kind === "in" ? "Gift, refund" : "Cash withdrawn"} /></label>}
      </div>
      {kind === "out" && <p className="note">Bought something? Use the mic. Paid a bill? Mark it as paid in the plan. Both also fill the basket.</p>}
      {note && <p className="problem" role="alert">{note}</p>}
      <Buttons busy={busy} text={kind === "transfer" ? "Move" : "Add"} onCancel={onDone} />
    </form>
  );
}

function Correct({ account: a, act, onDone }: { account: Account; act: Act; onDone: () => void }) {
  const { busy, note, setNote, save } = useSave(act, onDone);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const read = readAccount(a.bank, a.name, (new FormData(e.currentTarget).has("below") ? "-" : "") + field(e, "actual"));
    if (typeof read === "string") return setNote("Enter the balance your bank shows.");
    save((s) => s.correctBalance(a.id, read.opening));
  }
  return (
    <form className="stack" onSubmit={submit}>
      <label>What does your bank show now? (₹)<input name="actual" inputMode="decimal" autoFocus required defaultValue={Math.abs(a.balance)} onFocus={(e) => e.target.select()} /></label>
      <label className="check"><input type="checkbox" name="below" defaultChecked={a.balance < 0} /> It is below zero</label>
      {note && <p className="problem" role="alert">{note}</p>}
      <Buttons busy={busy} text="Correct it" onCancel={onDone} />
    </form>
  );
}

function Change({ account: a, main, closing, act, onClose, onDone }: { account: Account; main: boolean; closing: boolean; act: Act; onClose: () => void; onDone: () => void }) {
  const { busy, note, setNote, save } = useSave(act, onDone);
  if (closing) {
    return (
      <div className="stack">
        <p>Close {a.name}?{a.balance !== 0 && ` It still shows ${rupees(a.balance)}.`} Its history stays, and you can open it again.</p>
        <div className="pair" ref={intoView}><button type="button" className="soft" disabled={busy} onClick={onDone}>Keep it</button><button type="button" disabled={busy} onClick={() => save((s) => s.closeAccount(a.id, true))}>Close it</button></div>
        <button type="button" className="quiet" disabled={busy} onClick={() => save((s) => s.removeAccount(a.id))}>Added by mistake? Remove it</button>
      </div>
    );
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const read = readAccount(field(e, "bank"), field(e, "called"), "0");
    if (typeof read === "string") return setNote(read);
    save((s) => s.editAccount(a.id, { bank: read.bank, name: read.name }));
  }
  return (
    <form className="stack" onSubmit={submit}>
      <div className="fields">
        <label className="full">Bank<input name="bank" autoComplete="off" maxLength={40} defaultValue={a.bank} required /></label>
        <label className="full">What do you call it?<input name="called" autoComplete="off" maxLength={40} defaultValue={a.name} /></label>
      </div>
      {note && <p className="problem" role="alert">{note}</p>}
      <Buttons busy={busy} text="Save" onCancel={onDone} />
      {!main && <button type="button" className="quiet" disabled={busy} onClick={() => save((s) => s.setMainAccount(a.id))}>Make this the main account</button>}
      <button type="button" className="quiet" disabled={busy} onClick={onClose}>Close this account</button>
    </form>
  );
}

function AddAccount({ act, onDone }: { act: Act; onDone: () => void }) {
  const [id] = useState(() => crypto.randomUUID());
  const { busy, note, setNote, save } = useSave(act, onDone);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const read = readAccount(field(e, "bank"), field(e, "called"), field(e, "balance"));
    if (typeof read === "string") return setNote(read);
    save((s) => s.addAccount({ id, ...read }));
  }
  return (
    <form className="card stack" onSubmit={submit}>
      <h2>New account</h2>
      <div className="fields">
        <label className="full">Bank<input name="bank" autoComplete="off" maxLength={40} placeholder="HDFC" autoFocus required /></label>
        <label className="full">What do you call it?<input name="called" autoComplete="off" maxLength={40} placeholder="Salary account" /></label>
        <label className="full">Balance today (₹)<input name="balance" inputMode="decimal" required /></label>
      </div>
      <p className="note">Never enter an account number.</p>
      {note && <p className="problem" role="alert">{note}</p>}
      <Buttons busy={busy} text="Add" onCancel={onDone} />
    </form>
  );
}
