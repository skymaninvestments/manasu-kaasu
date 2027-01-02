import { IconCamera, IconListDetails } from "@tabler/icons-react";
import { useContext, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { sendAudio, sendBill, sendList, sendText } from "@/lib/api";
import { type Bill, billDate, fitText, mayBeUnpaid } from "@/lib/bill";
import { CATEGORY_NAMES, ownFeelings, type Heard, type Item, type Kind } from "@/lib/items";
import { canKeep } from "@/lib/kept";
import { openAccounts } from "@/lib/accounts";
import { cardDues } from "@/lib/cardbill";
import { lookUp, typedLang } from "@/lib/look";
import { monthName, monthStart, rupees, sum } from "@/lib/money";
import { smallPhoto } from "@/lib/photo";
import { monthBefore } from "@/lib/report";
import { blocker, cardsOf, overBudget, ownKind, type Row, saysCard, spokenPaid } from "@/lib/save";
import { answerFor, answerNext, langOf, saysNextMonth, type Look } from "@/lib/say";
import type { Snapshot } from "@/lib/store";
import { useRecorder } from "@/lib/useRecorder";
import { hush, saveLang, wakeVoice } from "@/lib/voice";
import { ItemCard } from "./ItemCard";
import { Listen } from "./Listen";
import { MicButton } from "./MicButton";
import { waysOf } from "./PaidWith";
import { StoreContext } from "./StoreContext";
import { type Sorted, sortPayments } from "@/lib/upi";
import type { NewMove } from "@/lib/accounts";
import { PaymentList, PickList } from "./Upi";
import { badDay, dayKind, earliest, isPast, monthAgo, spokenDay } from "@/lib/when";
import { asideNow, readToPay, type ToPay } from "@/lib/topay";

type Props = { snap: Snapshot; left: number; /** On the plan every card is a budget, and on the requests page every card is a request. */ only?: "budget" | "request"; hint: string; /** Record as soon as this appears. */ startNow?: boolean; /** Sentences to tap, for someone who has not used the mic yet. */ examples?: readonly string[]; /** They asked, and chose not to buy. */ onKeep?: (rows: Row[]) => Promise<boolean>; /** A bill to pay later. */ onLater?: (bill: ToPay) => Promise<boolean>; onSave: (rows: Row[], said: string | null, /** Money received, from a UPI history. */ moves?: NewMove[]) => Promise<boolean> };

const blank = (kind: Kind): Item => ({ kind, label: "", amount: null, category: "food", feeling: null });

/** One mic for everything: speak or type, check the cards, then confirm. */
export function Speak({ snap, left, only, hint, startNow = false, examples, onSave, onKeep, onLater }: Props) {
  const example = only === "budget" ? "Groceries 8,000" : only === "request" ? "New shoes 2,000" : "Auto 120, coffee 40";
  const [said, setSaid] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState("");
  const [problem, setProblem] = useState("");
  /** A question asked aloud is answered aloud, once, unless a card is changed first. */
  const [aloud, setAloud] = useState(false);
  /** The answer to a question about their own money, or why there is none. */
  const [look, setLook] = useState<Look | string | null>(null);
  /** The bill the card came from. */
  const [bill, setBill] = useState<Bill | null>(null);
  /** Its last date, while it is not paid yet. null means it is paid. */
  const [payBy, setPayBy] = useState<string | null>(null);
  const [reading, setReading] = useState<"" | "bill" | "list">("");
  /** Payments read from a UPI history, waiting to be checked. */
  const [upi, setUpi] = useState<Sorted | null>(null);
  const [picking, setPicking] = useState(false);
  const photoBox = useRef<HTMLInputElement>(null);
  const store = useContext(StoreContext);
  const lookBox = useRef<HTMLDivElement>(null);
  const answerBox = useRef<HTMLDivElement>(null);
  const confirmBox = useRef<HTMLDivElement>(null);

  const textBox = useRef<HTMLInputElement>(null);

  // iPhones open the keyboard only if the box is focused within the tap itself.
  function openTyping() { mic.cancel(); flushSync(() => setTyping(true)); textBox.current?.focus(); }
  const cards = cardsOf(snap);
  const ways = waysOf(snap);
  const show = (items: Item[], sentence = "") => { const { paid } = spokenPaid(sentence, snap), date = spokenDay(sentence, snap.date) ?? undefined; setRows(items.map((item) => ({ id: crypto.randomUUID(), item, paid, date: item.kind === "purchase" ? date : undefined }))); };
  function clear() { setSaid(null); setRows([]); setProblem(""); setAloud(false); setLook(null); setBill(null); setPayBy(null); setUpi(null); setPicking(false); }

  async function run(job: Promise<Heard>, spoken = false, typed = "") {
    setBusy(true);
    clear();
    try {
      const heard = await job;
      const lang = typed ? typedLang(typed) : langOf(heard.language);
      if (lang) saveLang(lang); // Answer in the language of the question.
      const items = ownFeelings(heard).map((item) => ({ ...item, kind: only ?? dayKind(ownKind(item.kind, heard.transcript, snap.me.role), heard.transcript, snap.date) }));
      if (heard.question) {
        const found = await answer(heard.question);
        setSaid(heard.transcript);
        setLook(found);
        setAloud(spoken);
        setText("");
        setBusy(false);
        return;
      }
      setSaid(heard.transcript);
      show(items, heard.transcript);
      setAloud(spoken && items.every((i) => i.amount !== null));
      setText("");
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setTyping(true);
    }
    setBusy(false);
  }
  async function snapBill(photo: () => Promise<Blob>) {
    setBusy(true);
    setReading("bill");
    clear();
    try {
      const found = await sendBill(await photo());
      setBill(found);
      setPayBy(mayBeUnpaid(found, snap.date) ? found.due : null);
      setRows([{ id: crypto.randomUUID(), item: found.item, paid: spokenPaid("", snap).paid, date: billDate(found, snap.date) }]);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
    setReading("");
    setBusy(false);
  }
  async function snapList(photo: () => Promise<Blob>) {
    setBusy(true);
    setReading("list");
    clear();
    try {
      const all = await sendList(await photo());
      const old = store && all.some((p) => p.kind === "paid" && isPast(p.date ?? undefined, snap.date)); // To see which of them were added back then.
      setUpi(sortPayments(all, snap, old ? (await store.report(monthAgo(snap.date))).purchases : []));
    }
    catch (e) { setProblem(e instanceof Error ? e.message : "Something went wrong. Please try again."); setPicking(true); }
    setReading("");
    setBusy(false);
  }
  async function answer(q: NonNullable<Heard["question"]>): Promise<Look | string> {
    if (q === "other") return `I can't answer that one yet. Ask what's left, what was spent this month or last month, or how much a day is safe.`;
    if (q.ask === "saving" && snap.me.role === "member") return `Only the head and partner can see savings.`;
    if (q.ask === "card") {
      if (snap.me.role === "member") return "Only the head and partner can see the card bills.";
      if (!cardDues(snap).length) return "There is no card bill to pay in the app. Add your card under Repayments.";
      if (!openAccounts(snap.accounts).length) return "Add your bank account first, so I know what is free for the card bill.";
    }
    if (!q.lastMonth) return lookUp(q, snap);
    if (!store) throw new Error("Something went wrong. Please try again.");
    const month = await store.report(monthBefore(monthStart(snap.date)));
    return lookUp(q, snap, month.purchases);
  }
  const mic = useRecorder((clip) => run(sendAudio(clip), true), (message) => { setProblem(message); setTyping(true); });
  const { start } = mic;
  useEffect(() => { if (startNow) start(); }, [startNow, start]);
  const problemBox = useRef<HTMLParagraphElement>(null);

  // The mic sits low on a phone, so a message must bring itself into view or the button looks dead.
  useEffect(() => {
    if (problem) problemBox.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, [problem]);

  useEffect(() => {
    if (rows.length) (answerBox.current ?? confirmBox.current)?.scrollIntoView({ block: "nearest", behavior: "smooth" }); // They asked, so the answer comes first.
  }, [rows.length]);

  useEffect(() => { if (look) lookBox.current?.scrollIntoView({ block: "center", behavior: "smooth" }); }, [look]);

  const stop = rows.length ? blocker(rows, snap) : null;
  const buying = rows.length > 0 && rows.every((r) => r.item.kind === "ask");
  const asking = rows.length > 0 && rows.every((r) => r.item.kind === "request");
  /** Asked about next month: nothing is bought today, so there is only an answer. */
  const later = buying && !!said && saysNextMonth(said);
  /** Not buying is remembered only when the wallet could have paid. */
  const keeps = buying && !later && canKeep(rows, left) ? onKeep : undefined;
  const costs = later ? [] : rows.filter((r) => r.item.kind === "purchase" || r.item.kind === "ask");
  /** One sentence is about one day, so one date covers all its cards. */
  const spentRows = rows.filter((r) => r.item.kind === "purchase"), on = spentRows[0]?.date ?? snap.date;
  const past = isPast(on, snap.date) && !badDay(on, snap.date);
  const nowCosts = costs.filter((r) => r.item.kind !== "purchase" || !past); // Last month's spending leaves this month's money alone.
  const found = later ? (rows.every((r) => r.item.amount !== null) ? answerNext(rows.map(({ item }) => ({ category: item.category, amount: item.amount! })), snap.budgets) : null) : buying && rows.every((r) => r.item.amount !== null)
    ? answerFor(rows.map(({ item, paid }) => ({ category: item.category, amount: item.amount!, byCard: !!paid?.lenderId })), snap.limits, snap.spent, left) : null;
  const planned = sum(Object.values(later ? snap.budgets : snap.limits)) > 0; // Without a plan there is no budget for it to fit.
  const effectOfAll = found && planned ? { ...found, fits: true as const } : found;
  const heads = snap.members.filter((m) => m.role === "head").map((m) => m.name).join(" or ");
  // Someone else decides where more money comes from.
  const askHead = snap.me.role !== "head" && nowCosts.length > 0 && sum([left, ...nowCosts.filter((r) => !r.paid?.lenderId).map((r) => -(r.item.amount ?? 0))]) < 0;
  const noCard = said && saysCard(said) && cards.length === 0 && nowCosts.length > 0 && snap.me.role !== "member";
  // The bank balance is not the budget, so it is mentioned only when it is too small.
  const tooLow = ways.accounts.filter((a) => { const from = sum(costs.filter((r) => r.paid?.accountId === a.id).map((r) => r.item.amount ?? 0)); return from > 0 && from > a.balance && a.openedOn <= on; });
  const effect = (item: Item, byCard: boolean) => {
    // One question is answered in full above its card.
    if (item.kind !== "ask" || item.amount === null || later || (effectOfAll && rows.length === 1)) return null;
    const basket = sum([snap.limits[item.category], -snap.spent[item.category], -item.amount]);
    const wallet = byCard ? left : sum([left, -item.amount]);
    const tell = (n: number, where: string) => (n < 0 ? `${rupees(-n)} over in ${where}` : `${rupees(n)} left in ${where}`);
    return `If you buy it: ${tell(basket, CATEGORY_NAMES[item.category])}, ${tell(wallet, "the wallet")}.`;
  };

  /** A bill with a last date still ahead may not be paid yet, so say whether it fits. */
  const billRow = bill && rows.length === 1 ? rows[0] : null;
  const unpaid = !!bill && !!billRow && billRow.item.kind === "purchase" && payBy !== null;
  const canWait = !!onLater && !!bill && !!billRow && !unpaid && billRow.item.kind === "purchase" && billRow.item.category === "bills_other";
  async function payLater() {
    const read = readToPay({ label: billRow!.item.label || CATEGORY_NAMES[billRow!.item.category], amount: String(billRow!.item.amount ?? ""), on: payBy! }, snap.date, bill!.due ?? undefined);
    if (typeof read === "string") return setProblem(read);
    setProblem("");
    setSaving(true);
    if (await onLater!({ id: billRow!.id, category: billRow!.item.category, ...read })) clear();
    setSaving(false);
  }
  const fits = unpaid && billRow.item.amount !== null
    ? fitText(billRow.item.amount, sum([snap.limits[billRow.item.category], -snap.spent[billRow.item.category]]), left, CATEGORY_NAMES[billRow.item.category], !!billRow.paid?.lenderId) : null;

  return (
    <section className="speak">
      {problem && <p className="problem" role="alert" ref={problemBox}>{problem}</p>}
      {upi && <PaymentList found={upi} snap={snap} onCancel={clear} onAdd={async (next, moves) => { if (await onSave(next, null, moves)) clear(); }} />}
      {rows.length === 0 && !upi && (
        <>
          <MicButton state={mic.state} busy={busy} doing={reading === "bill" ? "Reading your bill…" : reading === "list" ? "Reading your payments… it can take half a minute" : undefined} hint={hint} onStart={() => { setProblem(""); setSaid(null); wakeVoice(); mic.start(); }} onStop={mic.stop} />
          {!only && !busy && (startNow || mic.state === "idle") && (
            <>
              <div className="snaps">
                <button type="button" className="soft snap" onClick={() => { mic.cancel(); photoBox.current?.click(); }}><IconCamera size={20} stroke={1.75} aria-hidden /> Snap a bill</button>
                <button type="button" className="soft snap" aria-expanded={picking} onClick={() => { mic.cancel(); setPicking(!picking); }}><IconListDetails size={20} stroke={1.75} aria-hidden /> UPI history</button>
              </div>
              {picking && <PickList sample={!!store?.sample} onPick={snapList} />}
              <input ref={photoBox} type="file" accept="image/*" hidden aria-label="Photo of a bill" onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) snapBill(() => smallPhoto(file)); }} />
            </>
          )}
          {examples && !busy && !look && !picking && (
            <div className="examples">
              <p className="note">Or tap one to try it</p>
              {examples.map((e) => <button key={e} type="button" className="soft" onClick={() => { mic.cancel(); wakeVoice(); run(sendText(e), true, e); }}>“{e}”</button>)}
              {store?.sample && <button type="button" className="soft" onClick={() => { mic.cancel(); snapBill(async () => (await fetch("/sample-bill.jpg")).blob()); }}>Try a sample bill</button>}
            </div>
          )}
          {!typing && <button type="button" className="quiet" onClick={openTyping}>Type instead</button>}
          {typing && (
            <form className="type-row" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run(sendText(text), false, text); }}>
              <input ref={textBox} value={text} onChange={(e) => setText(e.target.value)} maxLength={500} aria-label={only === "budget" ? "Type a budget amount" : only === "request" ? "Type what you need" : "Type what you spent"}
                placeholder={example} />
              <button type="submit" disabled={busy || !text.trim()}>Read it</button>
              <button type="button" className="quiet" disabled={busy} onClick={() => { clear(); show([blank(only ?? "purchase")]); }}>Fill in a card myself</button>
            </form>
          )}
        </>
      )}
      <div aria-live="polite">
        {said && <p className="heard">“{said}”</p>}
        {said && rows.length === 0 && !busy && !look && <p>No amounts in that. Try again, with the amount.</p>}
        {typeof look === "string" && <p>{look}</p>}
      </div>
      {look && <div ref={lookBox}>{typeof look !== "string" && <Listen say={look} auto={aloud} />}
        {typeof look !== "string" && look.ask === "card" && <p className="note"><a href={`#repay/${cardDues(snap)[0]?.lender.id ?? ""}`}>See full, part and minimum</a></p>}</div>}
      {rows.length > 0 && (
        <>
          {effectOfAll && <div ref={answerBox}><Listen say={effectOfAll} auto={aloud} /></div>}
          <ul className="cards">
            {rows.map(({ id, item, forName, paid }, i) => (
              <ItemCard key={id} item={item} index={i} only={only} effect={effect(item, !!paid?.lenderId)}
                ways={later ? { ...ways, accounts: [], cards: [] } : ways} paid={paid ?? { lenderId: null, accountId: null }} saidPaid={!!said && spokenPaid(said, snap).said} onPaid={(next) => { setAloud(false); setRows((all) => all.map((r) => (r.id === id ? { ...r, paid: next } : r))); }}
                onChange={(next) => { setAloud(false); setRows((all) => all.map((r) => (r.id === id ? { ...r, item: next } : r))); }}
                forName={forName ?? ""} unpaid={unpaid}
                onForName={item.kind === "request" && snap.me.role !== "member" ? (name) => setRows((all) => all.map((r) => (r.id === id ? { ...r, forName: name } : r))) : undefined}
                onRemove={() => { setAloud(false); setRows((all) => all.filter((r) => r.id !== id)); if (rows.length === 1) clear(); }} />
            ))}
          </ul>
          {costs.length > 1 && <p className="total">In total: {rupees(sum(costs.map((r) => r.item.amount ?? 0)))}</p>}
          {bill && <p className="note">Check the amount{unpaid ? "" : " and the date"} against your bill.</p>}
          {unpaid && onLater && <label className="pay-by">Pay by<input type="date" className={payBy ? "" : "empty"} min={snap.date} value={payBy!} onChange={(e) => { setProblem(""); setPayBy(e.target.value); }} /></label>}
          {spentRows.length > 0 && !unpaid && <label className="pay-by">Spent on<input type="date" min={earliest(snap.date)} max={snap.date} value={on} onChange={(e) => { const date = e.target.value || undefined; setRows((all) => all.map((r) => (r.item.kind === "purchase" ? { ...r, date } : r))); }} /></label>}
          {past && spentRows.length > 0 && !unpaid && <p className="effect" role="status">This goes into {monthName(on)}. This month&apos;s money stays the same.</p>}
          {fits && <p className={fits.short ? "effect short" : "effect"}>{fits.text}</p>}
          {buying && !later && asideNow(snap) > 0 && <p className="note">{rupees(asideNow(snap))} of what&apos;s in the wallet is for bills to pay.</p>}
          {later && <p className="note">Checked against your usual monthly budget. Nothing is added now.</p>}
          {!unpaid && !past && overBudget(rows, snap.limits, snap.spent).map((text) => <p key={text} className="effect short">{text}</p>)}
          {tooLow.map((a) => <p key={a.id} className="effect short">{a.name} has only {rupees(a.balance)}.</p>)}
          {askHead && <p className="effect short">This is more than the wallet has. Ask {heads} first.</p>}
          {noCard && <p className="note">This will come out of the wallet. To pay by card instead, {snap.me.role === "head" ? <a href="#repay">add your card</a> : `ask ${heads} to add the card`} first.</p>}
          {stop && <p className="note" role="status">{stop}</p>}
          <div className="pair" ref={confirmBox}>
            {later ? <button type="button" className="full" onClick={() => { hush(); clear(); }}>Done</button> : (<>
            {keeps ? <button type="button" className="soft" disabled={saving} onClick={async () => { hush(); setSaving(true); if (await keeps(rows)) clear(); setSaving(false); }}>Not buying</button>
              : unpaid && onLater ? <button type="button" className="soft" disabled={saving || stop !== null} onClick={payLater}>Pay later</button>
              : <button type="button" className="soft" disabled={saving} onClick={() => { hush(); clear(); }}>{buying ? "Not buying" : "Cancel"}</button>}
            <button type="button" disabled={saving || stop !== null}
              onClick={async () => {
                hush();
                setSaving(true);
                if (await onSave(rows, said)) clear();
                setSaving(false);
              }}>
              {saving ? "Saving…" : buying ? "Buy" : asking ? "Send request" : only === "budget" ? "Set" : unpaid ? "It’s paid" : "Add"}
            </button>
            </>)}
          </div>
          {unpaid && onLater && <button type="button" className="quiet" disabled={saving} onClick={clear}>Don&apos;t keep it</button>}
          {canWait && <button type="button" className="quiet" disabled={saving} onClick={() => setPayBy(bill.due ?? "")}>Not paid yet? Keep it for later</button>}
          {keeps && <button type="button" className="quiet" disabled={saving} onClick={() => { hush(); clear(); }}>Just checking</button>}
        </>
      )}
    </section>
  );
}
