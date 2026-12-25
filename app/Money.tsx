import { IconArrowLeft, IconBuildingBank, IconCash, IconChartLine, IconCreditCard, IconPigMoney, IconUsers } from "@tabler/icons-react";
import { useState } from "react";
import { blankLender, goalLeft, type LenderDraft, readLender, type Savings, SAVINGS, type Source, SOURCES, type TopUp } from "@/lib/borrow";
import { readAmount, rupees, sum } from "@/lib/money";
import { cardsOf } from "@/lib/save";
import { leftInPlan, purseOf } from "@/lib/snap";
import type { NewLender, Snapshot } from "@/lib/store";
import { LenderFields } from "./Lender";
import type { Act } from "./page";
import { useGlide } from "./useGlide";

export const SAVINGS_NAMES: Record<Savings, string> = { bank: "Bank savings", deposit: "Fixed deposit", mutual_funds: "Mutual funds", stocks: "Stocks", gold: "Gold", other: "Other savings" };
export const SOURCE_NAMES: Record<Source, string> = { cash: "Cash on hand", save_less: "Save less this month", past_savings: "Past savings", card: "Credit card", loan: "Loan", person: "Family or friend" };
const ICONS = { cash: IconCash, save_less: IconPigMoney, past_savings: IconChartLine, card: IconCreditCard, loan: IconBuildingBank, person: IconUsers };
const BORROWED: Source[] = ["card", "loan", "person"];
const isLender = (s: Source): s is "card" | "loan" | "person" => BORROWED.includes(s);
const empty = Object.fromEntries(SOURCES.map((s) => [s, ""])) as Record<Source, string>;

/** The head picks one source, or splits it. The app never suggests which. */
export function Money({ snap, act, forPurse }: { snap: Snapshot; act: Act; /** Covers overspending, not a gap in the plan. */ forPurse: boolean }) {
  const gap = Math.max(0, -(forPurse ? purseOf(snap).left : leftInPlan(snap)));
  const back = forPurse ? "#" : "#plan";
  const cards = cardsOf(snap);
  const goal = goalLeft(snap.savingsGoal, snap.topUps);
  const [typed, setTyped] = useState(empty);
  const [savings, setSavings] = useState<Savings>("bank");
  const [cardId, setCardId] = useState(cards[0]?.id ?? "new");
  const [drafts, setDrafts] = useState({ card: blankLender("Credit card"), loan: blankLender("Loan"), person: blankLender() });
  const [ids] = useState(() => ({ lender: { card: crypto.randomUUID(), loan: crypto.randomUUID(), person: crypto.randomUUID() }, source: Object.fromEntries(SOURCES.map((s) => [s, crypto.randomUUID()])) as Record<Source, string> }));
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const value = (s: Source) => readAmount(typed[s]) ?? 0;
  const chosen = sum(SOURCES.map(value));
  const left = sum([gap, -chosen]);
  const shown = useGlide(Math.abs(left || gap));
  const put = (s: Source, text: string) => { setNote(""); setTyped((all) => ({ ...all, [s]: text })); };

  function tap(s: Source) {
    if (value(s)) return put(s, "");
    if (left <= 0) return setNote("It is already covered. Lower another amount first.");
    const amount = s === "save_less" ? Math.min(goal, left) : left;
    if (!amount) return setNote("There is no savings goal left to use this month.");
    put(s, String(amount));
  }

  async function confirm() {
    if (SOURCES.some((s) => typed[s].trim() && readAmount(typed[s]) === null)) return setNote("Check the amounts.");
    if (value("save_less") > goal) return setNote(`This month's savings goal has only ${rupees(goal)} to give.`);
    if (left > 0) return setNote(`Choose where the other ${rupees(left)} will come from.`);
    if (left < 0) return setNote(`That is ${rupees(-left)} more than you need.`);
    const lenders: NewLender[] = [];
    const sources: TopUp[] = [];
    for (const s of SOURCES) {
      const amount = value(s);
      if (!amount) continue;
      let lenderId: string | null = null;
      if (s === "card" && cardId !== "new") lenderId = cardId;
      else if (isLender(s)) {
        const lender = readLender(s, ids.lender[s], { ...drafts[s], owed: s === "card" ? "" : String(amount) });
        if (typeof lender === "string") return setNote(`${SOURCE_NAMES[s]}: ${lender}`);
        lenders.push(lender);
        lenderId = lender.id;
      }
      sources.push({ id: ids.source[s], source: s, takenFrom: s === "past_savings" ? savings : null, amount, lenderId, intoPurse: forPurse });
    }
    setBusy(true);
    if (await act((store) => store.addMoney(lenders, sources))) location.hash = back;
    setBusy(false);
  }

  const row = (s: Source) => {
    const Icon = ICONS[s];
    const on = value(s) > 0;
    const hint: Record<Source, string> = {
      cash: "Money you already have", save_less: goal ? `Up to ${rupees(goal)} from your goal` : "No savings goal to use",
      past_savings: "Deposits, funds, stocks, gold", card: "Owed when you spend", loan: "Owed from today", person: "Owed from today",
    };
    return (
      <div key={s} className={`source s-${s}${on ? " on" : ""}`}>
        <div className="line">
          <button type="button" className="pick" aria-pressed={on} onClick={() => tap(s)}>
            <span className="chip square"><Icon size={20} stroke={1.75} aria-hidden /></span>
            <span>{SOURCE_NAMES[s]}<span className="note block">{hint[s]}</span></span>
          </button>
          <input className="money" inputMode="decimal" value={typed[s]} placeholder="₹0" aria-label={`Amount from ${SOURCE_NAMES[s].toLowerCase()}`} onChange={(e) => put(s, e.target.value)} />
        </div>
        {on && s === "past_savings" && (
          <>
            <label>Taken from<select value={savings} onChange={(e) => setSavings(e.target.value as Savings)}>{SAVINGS.map((k) => <option key={k} value={k}>{SAVINGS_NAMES[k]}</option>)}</select></label>
            {["deposit", "mutual_funds", "stocks", "gold"].includes(savings) && <p className="effect short">Check that the money will reach you in time.</p>}
          </>
        )}
        {on && s === "card" && cards.length > 0 && (
          <label>Which card?<select value={cardId} onChange={(e) => setCardId(e.target.value)}>{cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="new">Another card</option></select></label>
        )}
        {on && isLender(s) && (s !== "card" || cardId === "new") && (
          <LenderFields kind={s} draft={drafts[s]} date={snap.date} onChange={(d: LenderDraft) => { setNote(""); setDrafts((all) => ({ ...all, [s]: d })); }} />
        )}
      </div>
    );
  };

  return (
    <>
      <header className="bar">
        <a className="round" href={back} aria-label="Back"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>{forPurse ? "Cover the overspending" : "Cover the plan"}</h1>
      </header>
      <section className={`hero ${gap && left ? "short" : "done"}`} aria-live="polite">
        <span>{!gap ? "Nothing is short" : !left ? "Fully covered" : left < 0 ? "Too much by" : chosen ? "Still short by" : "Short by"}</span>
        <strong>{rupees(gap ? shown : 0)}</strong>
        <span>{!gap ? "You don't need extra money now" : !left ? "Confirm to finish" : left < 0 ? "Lower one of the amounts" : "Choose one source, or split it"}</span>
      </section>
      {gap > 0 && (
        <>
          <div className="split" aria-hidden="true">{SOURCES.map((s) => <span key={s} className={`s-${s}`} style={{ width: `${(value(s) / Math.max(gap, chosen)) * 100}%` }} />)}</div>
          <h2>Where will this money come from?</h2>
          <section className="stack"><p className="note">Your own money</p>{SOURCES.filter((s) => !isLender(s)).map(row)}</section>
          <section className="stack">
            <p className="note">Borrowed money</p>
            {SOURCES.filter((s) => isLender(s) && !(forPurse && s === "card")).map(row)}
            {forPurse && <p className="note">Paid something by credit card? <a href="#spending">Open that purchase</a> and change what it was paid with.</p>}
          </section>
          {note && <p className="problem" role="alert">{note}</p>}
          <div className="pair">
            <a className="button soft" href={back}>{forPurse ? "Not now" : "Change the plan"}</a>
            <button type="button" disabled={busy} onClick={confirm}>{busy ? "Saving…" : "Confirm"}</button>
          </div>
        </>
      )}
    </>
  );
}
