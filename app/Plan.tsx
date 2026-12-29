import { IconChevronRight, IconPigMoney, IconPlus, IconX } from "@tabler/icons-react";
import { type FormEvent, useState } from "react";
import { CATEGORIES, CATEGORY_NAMES, type Category } from "@/lib/items";
import { openAccounts } from "@/lib/accounts";
import { broughtIn, dueThisMonth, nextDue, owedInAll, planLeft } from "@/lib/borrow";
import { dayMonth, EVERYDAY, monthName, monthStart, readAmount, rupees, sum } from "@/lib/money";
import { piecesIn, waitingCosts } from "@/lib/big";
import { savingNow } from "@/lib/look";
import { duesOf } from "@/lib/snap";
import { costOf } from "@/lib/subs";
import type { Line, Member, Snapshot } from "@/lib/store";
import { ROLE_NAMES } from "./Family";
import { BasketIcon } from "./icons";
import { Listen } from "./Listen";
import { SAVINGS_NAMES, SOURCE_NAMES } from "./Money";
import { MoneyField } from "./MoneyField";
import type { Act } from "./page";
import { Settle } from "./PaidWith";
import { useGlide } from "./useGlide";

export function Plan({ snap, act, onLeave }: { snap: Snapshot; act: Act; onLeave: () => void }) {
  const [drafts, setDrafts] = useState<Record<string, number>>({});
  const head = snap.me.role === "head";
  const seesAll = snap.me.role !== "member";
  const draft = (key: string) => (amount: number | null) =>
    setDrafts(({ [key]: _, ...rest }) => (amount === null ? rest : { ...rest, [key]: amount }));
  const now = (key: string, saved: number) => drafts[key] ?? saved;

  const budgets = { ...snap.budgets };
  for (const c of EVERYDAY) budgets[c] = now(c, snap.budgets[c]);
  if (seesAll) budgets.bills_other = sum(snap.bills.map((b) => now(b.id, b.amount)));
  // Accepted requests belong to this month only, so they are shown apart from the standing amounts.
  const extra = (c: Category) => sum([snap.limits[c], -snap.budgets[c]]);
  const withRequests = { ...budgets };
  for (const c of CATEGORIES) withRequests[c] = sum([budgets[c], extra(c)]);
  const goal = now("goal", snap.savingsGoal);
  const income = snap.income.map((i) => now(i.id, i.amount));
  const earned = sum(income);
  const dues = duesOf(snap);
  const due = dueThisMonth(dues, snap.date);
  const ahead = piecesIn(snap.big, monthStart(snap.date)), costs = waitingCosts(snap);
  const next = nextDue(dues, snap.date);
  const extraMoney = broughtIn({ goal, topUps: snap.topUps });
  const owed = owedInAll(snap);
  const left = planLeft({ income, limits: withRequests, goal, topUps: snap.topUps, due, ahead });
  const month = monthName(snap.date);
  const saving = savingNow(snap);
  const open = openAccounts(snap.accounts);
  const share = (n: number) => ({ width: `${(n / Math.max(1, sum([earned, extraMoney]), sum([earned, extraMoney, -left]))) * 100}%` });

  return (
    <>
      <header className="bar">
        <h1>{month} plan</h1>
        <span className="tag">{ROLE_NAMES[snap.me.role]}</span>
      </header>
      {seesAll && <Hero left={left} earned={earned} extra={extraMoney} head={head} />}
      {seesAll && (earned > 0 || left < 0) && <Listen say={{ type: "month", left, waiting: snap.requests.filter((r) => r.status === "waiting").length, next: next && { amount: next.left, date: next.dueOn } }} />}
      {seesAll && (
        <div className="split" aria-hidden="true">
          {CATEGORIES.map((c) => <span key={c} className={`c-${c}`} style={share(withRequests[c])} />)}
          <span className="s-card" style={share(due)} />
          <span className="c-save" style={share(sum([goal, ahead]))} />
        </div>
      )}
      {head && <p className="note">To fill a basket, tap the mic and say “Groceries 8,000”.</p>}

      {seesAll && (
        <section className="card stack">
          <h2>Income</h2>
          {snap.income.length === 0 && <p className="note">Enter it once. It is used every month until you change it.</p>}
          {snap.income.map((i) => {
            const name = `${snap.members.find((m) => m.id === i.userId)?.name ?? "Family"}: ${i.label}`;
            const got = snap.moves.find((m) => m.incomeId === i.id);
            const mine = head || i.userId === snap.me.id;
            return (
              <div className="line" key={i.id}>
                <span>{name}{got
                  ? <span className="paid">Received {rupees(got.amount)} in {snap.accounts.find((a) => a.id === got.accountId)?.name}</span>
                  : mine && i.amount > 0 && open.length > 0 && <Settle snap={snap} name={name} received onSave={(p) => act((s) => s.addMove({ id: crypto.randomUUID(), kind: "income", accountId: p.accountId!, toAccountId: null, amount: i.amount, label: name.slice(0, 60), incomeId: i.id }))} />}</span>
                <span className="end">
                  {mine ? <MoneyField label={name} value={i.amount} onDraft={draft(i.id)} onSave={(amount) => act((s) => s.editIncome(i.id, { label: i.label, amount }))} /> : <span className="fixed">{rupees(i.amount)}</span>}
                  {mine && <Remove name={name} onClick={() => act((s) => s.removeIncome(i.id))} />}
                </span>
              </div>
            );
          })}
          <AddLine button="Add income" placeholder="Salary" people={head ? snap.members.filter((m) => m.role !== "member") : [snap.me]}
            onAdd={(label, amount, userId) => act((s) => s.addIncome(userId, label, amount))} />
        </section>
      )}

      {seesAll && snap.topUps.length > 0 && (
        <section className="card stack">
          <h2>Extra money this month</h2>
          {snap.topUps.map((t) => {
            const name = t.takenFrom ? SAVINGS_NAMES[t.takenFrom] : snap.lenders.find((l) => l.id === t.lenderId)?.name ?? SOURCE_NAMES[t.source];
            const about = [t.takenFrom && "Taken from past savings", t.source === "card" && "Planned on the card", (t.source === "loan" || t.source === "person") && "Borrowed", t.intoPurse && "Covered overspending"].filter(Boolean).join(" · ");
            return (
              <div className="line" key={t.id}>
                <span>{name}{about && <span className="note block">{about}</span>}</span>
                <span className="end">
                  <span className="fixed">{rupees(t.amount)}</span>
                  {/* Borrowed money that is already being paid back is changed under Repayments. */}
                  {head && !(t.source !== "card" && snap.repayments.some((r) => r.lenderId === t.lenderId)) && <Remove name={name} onClick={() => act((s) => s.removeTopUp(t))} />}
                </span>
              </div>
            );
          })}
        </section>
      )}

      <section className="card stack">
        <h2>Baskets</h2>
        {EVERYDAY.map((c) => (
          <div className="line" key={c}>
            <Name of={c} extra={extra(c)} />
            {head ? <MoneyField label={CATEGORY_NAMES[c]} value={snap.budgets[c]} onDraft={draft(c)} onSave={(amount) => act((s) => s.setBudget(c, amount))} /> : <span className="fixed">{rupees(snap.budgets[c])}</span>}
          </div>
        ))}
        <div className="line"><Name of="bills_other" extra={extra("bills_other")} /><span className="fixed">{rupees(budgets.bills_other)}</span></div>
      </section>

      {seesAll && (
        <section className="card stack">
          <h2>Bills and other</h2>
          {snap.bills.length === 0 && <p className="note">Rent, EMI, school fees and anything else you pay every month.</p>}
          {snap.bills.map((b) => <Bill key={b.id} bill={b} snap={snap} act={act} onDraft={draft(b.id)} />)}
          {head && <AddLine button="Add a bill" placeholder="Rent" onAdd={(label, amount) => act((s) => s.addBill(label, amount))} />}
        </section>
      )}

      {seesAll && (
        <section className="card stack">
          <div className="line">
            <span className="name"><span className="chip c-save"><IconPigMoney size={20} stroke={1.75} aria-hidden /></span><span>Savings goal{saving.kept < saving.goal && <span className="note block">{rupees(saving.kept)} of {rupees(saving.goal)} is still set aside</span>}</span></span>
            {head ? <MoneyField label="Savings goal" value={snap.savingsGoal} onDraft={draft("goal")} onSave={(amount) => act((s) => s.setSavingsGoal(amount))} /> : <span className="fixed">{rupees(snap.savingsGoal)}</span>}
          </div>
        </section>
      )}
      {seesAll && (
        <a className="card line go" href="#accounts">
          <span><strong>Bank accounts</strong><span className="note block">{open.length ? open.map((a) => a.name).join(", ") : "Add them to follow each balance"}</span></span>
          {open.length > 0 && <span className="fixed">{rupees(sum(open.map((a) => a.balance)))}</span>}<IconChevronRight size={20} stroke={1.75} aria-hidden />
        </a>
      )}
      <a className="card line go" href="#topay">
        <span><strong>To pay</strong><span className="note block">{snap.toPay.length ? snap.toPay.map((b) => b.label).join(", ") : "Bills with a last date, so none is forgotten"}</span></span>
        {snap.toPay.length > 0 && <span className="fixed">{rupees(sum(snap.toPay.map((b) => b.amount)))}</span>}<IconChevronRight size={20} stroke={1.75} aria-hidden />
      </a>
      {seesAll && (
        <a className="card line go" href="#repay">
          <span><strong>Repayments</strong><span className="note block">{next ? `Next: ${rupees(next.left)} by ${dayMonth(next.dueOn)}` : owed ? `You owe ${rupees(owed)}` : "Cards, loans, family or friends"}</span></span>
          {due > 0 && <span className="fixed">{rupees(due)}<span className="note block">this month</span></span>}<IconChevronRight size={20} stroke={1.75} aria-hidden />
        </a>
      )}
      {seesAll && (
        <a className="card line go" href="#subscriptions">
          <span><strong>Subscriptions</strong><span className="note block">{snap.subs.length ? snap.subs.map((s) => s.name).join(", ") : "Netflix, gym and anything else that renews by itself"}</span></span>
          {snap.subs.length > 0 && <span className="fixed">{rupees(costOf(snap.subs).month)}<span className="note block">a month</span></span>}<IconChevronRight size={20} stroke={1.75} aria-hidden />
        </a>
      )}
      {seesAll && (
        <a className="card line go" href="#ahead">
          <span><strong>Big costs ahead</strong><span className="note block">{costs.length ? costs.map((b) => b.label).join(", ") : "Insurance, a festival or a trip, a little each month"}</span></span>
          {ahead > 0 && <span className="fixed">{rupees(ahead)}<span className="note block">this month</span></span>}<IconChevronRight size={20} stroke={1.75} aria-hidden />
        </a>
      )}
      {snap.kept > 0 && (
        <a className="card line go" href="#kept">
          <span><strong>Kept by asking first</strong><span className="note block">What you asked about and chose not to buy</span></span>
          <span className="fixed">{rupees(snap.kept)}</span><IconChevronRight size={20} stroke={1.75} aria-hidden />
        </a>
      )}
      <a className="card line go" href="#family">
        <span><strong>Family</strong><span className="note block">{snap.members.map((m) => m.name).join(", ")}</span></span>
        <span className="note">{head ? "Invite or change" : "See"}</span><IconChevronRight size={20} stroke={1.75} aria-hidden />
      </a>
      <a className="card line go" href="#tour">
        <span>Take the tour</span><IconChevronRight size={20} stroke={1.75} aria-hidden />
      </a>
      <button type="button" className="quiet" onClick={onLeave}>{snap.family.id === "sample" ? "Leave the sample" : "Sign out"}</button>
    </>
  );
}

function Hero({ left, earned, extra, head }: { left: number; earned: number; extra: number; head: boolean }) {
  const shown = useGlide(Math.abs(left));
  return (
    <section className={`hero${left < 0 ? " short" : ""}`} aria-live="polite">
      <span>{left < 0 ? "Short by" : "Left to plan"}</span>
      <strong>{rupees(shown)}</strong>
      <span>{left < 0 ? (head ? "Lower an amount, or bring in more money" : "More is planned than you have") : earned === 0 ? "Add your income to begin" : left === 0 ? "Every rupee has a place" : `from ${rupees(earned)} income${extra ? ` and ${rupees(extra)} extra` : ""}`}</span>
      {left < 0 && head && <a href="#money/plan">Where will this money come from?</a>}
    </section>
  );
}

const Name = ({ of, extra }: { of: Category; extra: number }) => (
  <span className="name"><span className={`chip c-${of}`}><BasketIcon of={of} size={20} /></span><span>{CATEGORY_NAMES[of]}{extra > 0 && <span className="paid">+ {rupees(extra)} this month</span>}</span></span>
);

const Remove = ({ name, onClick }: { name: string; onClick: () => void }) => (
  <button type="button" className="icon" onClick={onClick} aria-label={`Remove ${name}`}><IconX size={18} stroke={1.75} aria-hidden /></button>
);

function Bill({ bill, snap, act, onDraft }: { bill: Line; snap: Snapshot; act: Act; onDraft: (n: number | null) => void }) {
  const head = snap.me.role === "head";
  const payment = snap.purchases.find((p) => p.billId === bill.id);
  return (
    <div className="line">
      <span>
        {bill.label}
        {payment ? <span className="paid">Paid {rupees(payment.amount)}</span> : bill.amount > 0 && (
          <Settle snap={snap} name={bill.label}
            onSave={(p) => act((s) => s.addPurchases([{ id: crypto.randomUUID(), label: bill.label, amount: bill.amount, category: "bills_other", feeling: null, date: snap.date, billId: bill.id, nextStatement: false, ...p }]))} />
        )}
      </span>
      <span className="end">
        {head ? <MoneyField label={bill.label} value={bill.amount} onDraft={onDraft} onSave={(amount) => act((s) => s.editBill(bill.id, { label: bill.label, amount }))} /> : <span className="fixed">{rupees(bill.amount)}</span>}
        {head && <Remove name={bill.label} onClick={() => act((s) => s.removeBill(bill.id))} />}
      </span>
    </div>
  );
}

type AddProps = { button: string; placeholder: string; people?: Member[]; onAdd: (label: string, amount: number, userId: string) => Promise<boolean> };

function AddLine({ button, placeholder, people, onAdd }: AddProps) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  if (!open) return <button type="button" className="soft" onClick={() => setOpen(true)}><IconPlus size={18} stroke={1.75} aria-hidden /> {button}</button>;

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const amount = readAmount(String(form.get("amount")));
    if (!amount) return setNote("Enter an amount above zero.");
    setNote("");
    setBusy(true);
    const done = await onAdd(String(form.get("label")).trim(), amount, String(form.get("person") ?? people?.[0]?.id ?? ""));
    setBusy(false);
    if (done) setOpen(false);
  }
  return (
    <form className="stack add" onSubmit={submit}>
      <div className="fields">
        {people && people.length > 1 && <label>Whose?<select name="person">{people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
        <label>Name<input name="label" autoFocus maxLength={60} pattern=".*\S.*" placeholder={placeholder} required /></label>
        <label>Amount (₹)<input name="amount" inputMode="decimal" required /></label>
      </div>
      {note && <p className="problem" role="alert">{note}</p>}
      <div className="pair">
        <button type="button" className="soft" onClick={() => setOpen(false)}>Cancel</button>
        <button type="submit" disabled={busy}>{busy ? "Saving…" : "Add"}</button>
      </div>
    </form>
  );
}
