import { IconArrowLeft, IconChevronDown, IconPlus } from "@tabler/icons-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { mainAccount, type Paid } from "@/lib/accounts";
import { hearSub, readSubText } from "@/lib/api";
import { CATEGORIES, CATEGORY_NAMES, type Category } from "@/lib/items";
import { dayMonth, monthStart, rupees } from "@/lib/money";
import { spokenPaid } from "@/lib/save";
import type { Snapshot } from "@/lib/store";
import { alreadyIn, costOf, dateFrom, EVERY, EVERY_NAMES, EVERY_SHORT, type Every, nextOn, type Nudge, nudgesOf, readSub, renewalsIn, type Sub } from "@/lib/subs";
import { useRecorder } from "@/lib/useRecorder";
import { MicButton } from "./MicButton";
import type { Act } from "./page";
import { anyWay, intoView, paidName, PaidWith, waysOf } from "./PaidWith";
import { beadOf, letterOf, monthName, SubCalendar } from "./SubCalendar";
import { calm } from "./useGlide";

type Draft = { id: string; name: string; amount: string; every: Every; on: string; usedBy: string; category: Category; paid: Paid };

/** What renews and when, what it all costs, and what to stop paying for. */
export function Subs({ snap, act }: { snap: Snapshot; act: Act }) {
  const nudges = nudgesOf(snap.subs, snap.date).filter((n) => n.kind !== "cancel"); // Those have their own list here.
  const [month, setMonth] = useState(monthStart(snap.date));
  const [open, setOpen] = useState<string | null>(null);
  const stopping = snap.subs.filter((s) => s.stopping).sort((a, b) => nextOn(a).localeCompare(nextOn(b)));
  const inMonth = renewalsIn(snap.subs, month).filter((r) => !r.sub.stopping);
  const others = snap.subs.filter((s) => !s.stopping && !inMonth.some((r) => r.sub.id === s.id)).map((sub) => ({ sub, on: nextOn(sub) })).sort((a, b) => a.on.localeCompare(b.on));
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const done = (id: string) => setDrafts((all) => all.filter((d) => d.id !== id));
  const blank = (): Draft => ({ id: crypto.randomUUID(), name: "", amount: "", every: "month", on: "", usedBy: "", category: "fun", paid: { lenderId: null, accountId: mainAccount(snap.accounts) } });
  const list = (title: string, rows: { sub: Sub; on: string }[]) => rows.length > 0 && (
    <section>
      <h2>{title}</h2>
      <ul className="cards">{rows.map(({ sub, on }) => <SubCard key={sub.id} sub={sub} shownOn={on} snap={snap} act={act} open={open === sub.id} onOpen={(yes) => setOpen(yes ? sub.id : null)} />)}</ul>
    </section>
  );
  return (
    <>
      <header className="bar">
        <a className="round" href="#plan" aria-label="Back to the plan"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>Subscriptions</h1>
      </header>
      {snap.subs.length > 0 && <SubCalendar subs={snap.subs} date={snap.date} month={month} onMonth={setMonth} onPick={(id) => {
        setOpen(id);
        document.getElementById(`sub-${id}`)?.scrollIntoView({ block: "center", behavior: calm() ? "auto" : "smooth" });
      }} />}
      {nudges.map((n) => <NudgeCard key={`${n.sub.id}${n.kind}${n.on}`} nudge={n} snap={snap} act={act} />)}
      {stopping.length > 0 && (
        <section className="card stack">
          <h2>To cancel</h2>
          <p className="note">Cancel in its own app or website. Then tell me here. You&apos;ll save {rupees(costOf(stopping).year)} a year.</p>
          {stopping.map((s) => <Stopping key={s.id} sub={s} act={act} />)}
        </section>
      )}
      {list(`In ${monthName(month)}`, inMonth)}
      {list(inMonth.length ? "In other months" : "Coming up", others)}
      {drafts.length === 0 && <SubMic onHeard={(list, said) => setDrafts(list.map((h) => ({ ...blank(), name: h.name, amount: h.amount ? String(h.amount) : "", every: h.every, on: dateFrom(h, snap.date), paid: spokenPaid(said, snap).paid })))} />}
      {drafts.map((d) => <SubForm key={d.id} draft={d} snap={snap} text="Add" onCancel={() => done(d.id)}
        onSave={async (next) => { const ok = await act((s) => s.addSub({ id: d.id, name: next.name, amount: next.amount, every: next.every, firstOn: next.on, usedBy: next.usedBy, category: next.category, ...next.paid })); if (ok) done(d.id); }} />)}
      {drafts.length === 0 && <button type="button" className="soft" onClick={() => setDrafts([blank()])}><IconPlus size={18} stroke={1.75} aria-hidden /> Add one myself</button>}
    </>
  );
}

function useBusy(act: Act) {
  const [busy, setBusy] = useState(false);
  return { busy, run: async (change: Parameters<Act>[0]) => { setBusy(true); const ok = await act(change); setBusy(false); return ok; } };
}

/** One question at a time. Also shown on Home. */
export function NudgeCard({ nudge: { sub: s, on, kind }, snap, act }: { nudge: Nudge; snap: Snapshot; act: Act }) {
  const { busy, run } = useBusy(act);
  const [id] = useState(() => crypto.randomUUID());
  const when = on === snap.date ? "today" : `on ${dayMonth(on)}`;
  const same = kind === "due" && alreadyIn(s, on, snap.purchases);
  const settle = (add: boolean) => run((st) => st.settleSub(s.id, on, add ? id : null));
  const pair = (no: string, onNo: () => void, yes: string, onYes: () => void) => (
    <div className="pair"><button type="button" className="soft" disabled={busy} onClick={onNo}>{no}</button><button type="button" disabled={busy} onClick={onYes}>{yes}</button></div>
  );
  return (
    <section className="card stack nudge" aria-label={s.name}>
      <p>{kind === "check" ? <><strong>Still using {s.name}?</strong> {rupees(s.amount)} goes out {when}. Cancelling saves {rupees(costOf([s]).year)} a year.</>
        : kind === "cancel" ? <><strong>Cancel {s.name} before {dayMonth(on)}</strong> in its own app or website, or {rupees(s.amount)} goes out.</>
        : same ? <><strong>{s.name} is already in your spending.</strong> Is that the {rupees(s.amount)} due {when}?</>
        : <><strong>Did {rupees(s.amount)} go out for {s.name}?</strong> It was due {when}.</>}</p>
      {kind === "check" ? pair("No, cancel it", () => run((st) => st.editSub(s.id, { stopping: true })), "Yes", () => run((st) => st.editSub(s.id, { checkedOn: on })))
        : kind === "cancel" ? pair("Keep it", () => run((st) => st.editSub(s.id, { stopping: false, checkedOn: on })), "It's cancelled", () => run((st) => st.removeSub(s.id)))
        : same ? pair("No, add it", () => settle(true), "Yes, same one", () => settle(false))
        : pair("No", () => settle(false), "Yes, add it", () => settle(true))}
    </section>
  );
}

function Stopping({ sub: s, act }: { sub: Sub; act: Act }) {
  const { busy, run } = useBusy(act);
  return (
    <div className="stack" id={`sub-${s.id}`}>
      <div className="line"><span>{s.name}<span className="note block">Before {dayMonth(nextOn(s))}</span></span><span className="fixed">{rupees(s.amount)}<span className="note block">{EVERY_SHORT[s.every]}</span></span></div>
      <div className="pair">
        <button type="button" className="soft" disabled={busy} aria-label={`Keep ${s.name}`} onClick={() => run((st) => st.editSub(s.id, { stopping: false, checkedOn: nextOn(s) }))}>Keep it</button>
        <button type="button" disabled={busy} aria-label={`${s.name} is cancelled`} onClick={() => run((st) => st.removeSub(s.id))}>It&apos;s cancelled</button>
      </div>
    </div>
  );
}

function SubCard({ sub: s, shownOn, snap, act, open, onOpen: setOpen }: { sub: Sub; /** The renewal in the month on screen. */ shownOn: string; snap: Snapshot; act: Act; open: boolean; onOpen: (yes: boolean) => void }) {
  const { busy, run } = useBusy(act);
  const on = nextOn(s), paid = { lenderId: s.lenderId, accountId: s.accountId }, ways = waysOf(snap, paid);
  return (
    <li className="card stack" id={`sub-${s.id}`}>
      <button type="button" className="pick line wide" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="name"><span className={`bead ${beadOf(s, snap.subs)}`} aria-hidden="true">{letterOf(s.name)}</span>
          <span>{s.name}<span className="note block">{[`${shownOn < snap.date ? "Was due" : "Renews"} ${dayMonth(shownOn)}`, s.usedBy, anyWay(ways) && paidName(ways, paid)].filter(Boolean).join(" · ")}</span></span></span>
        <span className="fixed"><strong>{rupees(s.amount)}</strong><span className="note block">{EVERY_SHORT[s.every]}</span></span>
        <IconChevronDown size={20} stroke={1.75} aria-hidden className={open ? "turned" : ""} />
      </button>
      {open && (
        <>
          <SubForm bare draft={{ id: s.id, name: s.name, amount: String(s.amount), every: s.every, on, usedBy: s.usedBy ?? "", category: s.category, paid }} snap={snap} text="Save" onCancel={() => setOpen(false)}
            onSave={async ({ on: day, paid: way, ...next }) => {
              // A new date or rhythm starts the count again. Otherwise the answers so far are kept.
              const moved = day !== on || next.every !== s.every;
              if (await run((st) => st.editSub(s.id, { ...next, ...way, ...(moved && { firstOn: day, settledOn: null, checkedOn: null }) }))) setOpen(false);
            }} />
          <button type="button" className="quiet" disabled={busy} onClick={() => run((st) => st.editSub(s.id, { stopping: true }))}>I want to cancel this</button>
          <button type="button" className="quiet" disabled={busy} onClick={() => run((st) => st.removeSub(s.id))}>Added by mistake? Remove it</button>
        </>
      )}
    </li>
  );
}

type Ready = { name: string; amount: number; every: Every; on: string; usedBy: string | null; category: Category; paid: Paid };
function SubForm({ draft: d, snap, text, bare, onCancel, onSave }: { draft: Draft; snap: Snapshot; text: string; /** Already inside a card. */ bare?: boolean; onCancel: () => void; onSave: (next: Ready) => Promise<unknown> }) {
  const [paid, setPaid] = useState(d.paid);
  const [on, setOn] = useState(d.on);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const ways = waysOf(snap, d.paid);
  const box = useRef<HTMLFormElement>(null);
  useEffect(() => { if (!bare) box.current?.scrollIntoView({ block: "nearest" }); }, [bare]);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? "");
    const read = readSub({ name: get("called"), amount: get("amount"), on }, snap.date, d.on);
    if (typeof read === "string") return setNote(read);
    setNote("");
    setBusy(true);
    await onSave({ ...read, every: get("every") as Every, usedBy: get("who").trim() || null, category: get("basket") as Category, paid });
    setBusy(false);
  }
  return (
    <form ref={box} className={`sub-form ${bare ? "stack" : "card stack"}`} onSubmit={submit} noValidate>
      <div className="fields">
        <label className="full">Name<input name="called" autoComplete="off" maxLength={40} defaultValue={d.name} placeholder="Netflix" /></label>
        <label>Amount (₹)<input name="amount" inputMode="decimal" autoComplete="off" defaultValue={d.amount} /></label>
        <label>How often<select name="every" defaultValue={d.every}>{EVERY.map((e) => <option key={e} value={e}>{EVERY_NAMES[e]}</option>)}</select></label>
        <label>Next renewal<input type="date" className={on ? "" : "empty"} min={snap.date} value={on} onChange={(e) => setOn(e.target.value)} /></label>
        <label>Who uses it?<input name="who" autoComplete="off" maxLength={40} defaultValue={d.usedBy} placeholder="Optional" /></label>
        {anyWay(ways) && <PaidWith ways={ways} value={paid} onChange={setPaid} label="Paid from" />}
        <label className="full">Basket<select name="basket" defaultValue={d.category}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_NAMES[c]}</option>)}</select></label>
      </div>
      {note && <p className="problem" role="alert">{note}</p>}
      <div className="pair" ref={bare ? intoView : undefined}><button type="button" className="soft" disabled={busy} onClick={onCancel}>Cancel</button><button type="submit" disabled={busy}>{busy ? "Saving…" : text}</button></div>
    </form>
  );
}

/** Speak or type a subscription. It only fills in the form; nothing is saved until Add. */
function SubMic({ onHeard }: { onHeard: (list: Awaited<ReturnType<typeof readSubText>>["items"], said: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  const fail = (message: string) => { setProblem(message); setTyping(true); };
  async function run(job: ReturnType<typeof readSubText>) {
    setBusy(true);
    setProblem("");
    try {
      const { transcript, items } = await job;
      if (items.length) return onHeard(items, transcript);
      fail(`I heard “${transcript}”, but no subscription in it. Say its name and price.`);
    } catch (e) { fail(e instanceof Error ? e.message : "Something went wrong. Please try again."); }
    setBusy(false);
  }
  const mic = useRecorder((clip) => run(hearSub(clip)), fail);
  return (
    <section className="speak">
      {problem && <p className="problem" role="alert" ref={intoView}>{problem}</p>}
      <MicButton state={mic.state} busy={busy} hint="“Netflix 649 every month on the 12th”" onStart={() => { setProblem(""); mic.start(); }} onStop={mic.stop} />
      {typing ? (
        <form className="type-row" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run(readSubText(text)); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label="Type a subscription" placeholder="Netflix 649 every month on the 12th" />
          <button type="submit" disabled={busy || !text.trim()}>Read it</button>
        </form>
      ) : <button type="button" className="quiet" onClick={() => setTyping(true)}>Type instead</button>}
    </section>
  );
}
