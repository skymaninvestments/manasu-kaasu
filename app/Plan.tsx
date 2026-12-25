import { IconArrowLeft, IconChevronRight, IconPigMoney, IconPlus, IconX } from "@tabler/icons-react";
import { type FormEvent, useState } from "react";
import { CATEGORIES, CATEGORY_NAMES, type Category } from "@/lib/items";
import { EVERYDAY, leftToAllocate, monthSoFar, readAmount, rupees, sum } from "@/lib/money";
import { saveRows } from "@/lib/save";
import type { Line, Member, Snapshot } from "@/lib/store";
import { ROLE_NAMES } from "./Family";
import { BasketIcon } from "./icons";
import { Listen } from "./Listen";
import { MoneyField } from "./MoneyField";
import type { Act } from "./page";
import { Speak } from "./Speak";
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
  const left = leftToAllocate(income, withRequests, goal);
  const month = new Date(`${snap.date}T00:00:00Z`).toLocaleDateString("en-IN", { month: "long", timeZone: "UTC" });

  return (
    <>
      <header className="bar">
        <a className="round" href="#" aria-label="Back to home"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>{month} plan</h1>
        <span className="tag">{ROLE_NAMES[snap.me.role]}</span>
      </header>
      {seesAll && <Hero left={left} earned={earned} />}
      {seesAll && (earned > 0 || left < 0) && <Listen say={{ type: "month", left, waiting: snap.requests.filter((r) => r.status === "waiting").length }} />}
      {seesAll && (
        <div className="split" aria-hidden="true">
          {CATEGORIES.map((c) => <span key={c} className={`c-${c}`} style={{ width: `${(withRequests[c] / Math.max(1, earned, earned - left)) * 100}%` }} />)}
          <span className="c-save" style={{ width: `${(goal / Math.max(1, earned, earned - left)) * 100}%` }} />
        </div>
      )}
      {head && (
        <Speak snap={snap} left={monthSoFar(snap.limits, snap.spent, snap.date).left} only="budget" hint="Tap and fill a basket: “Groceries 8,000”"
          onSave={(rows, said) => act((s) => saveRows(s, rows, snap, said))} />
      )}

      {seesAll && (
        <section className="card stack">
          <h2>Income</h2>
          {snap.income.length === 0 && <p className="note">Enter it once. It is used every month until you change it.</p>}
          {snap.income.map((i) => {
            const name = `${snap.members.find((m) => m.id === i.userId)?.name ?? "Family"}: ${i.label}`;
            const mine = head || i.userId === snap.me.id;
            return (
              <div className="line" key={i.id}>
                <span>{name}</span>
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
            <span className="name"><span className="chip c-save"><IconPigMoney size={20} stroke={1.75} aria-hidden /></span>Savings goal</span>
            {head ? <MoneyField label="Savings goal" value={snap.savingsGoal} onDraft={draft("goal")} onSave={(amount) => act((s) => s.setSavingsGoal(amount))} /> : <span className="fixed">{rupees(snap.savingsGoal)}</span>}
          </div>
        </section>
      )}
      <a className="card line go" href="#family">
        <span><strong>Family</strong><span className="note block">{snap.members.map((m) => m.name).join(", ")}</span></span>
        <span className="note">{head ? "Invite or change" : "See"}</span><IconChevronRight size={20} stroke={1.75} aria-hidden />
      </a>
      <button type="button" className="quiet" onClick={onLeave}>{snap.family.id === "sample" ? "Leave the sample" : "Sign out"}</button>
    </>
  );
}

function Hero({ left, earned }: { left: number; earned: number }) {
  const shown = useGlide(Math.abs(left));
  return (
    <section className={`hero${left < 0 ? " short" : ""}`} aria-live="polite">
      <span>{left < 0 ? "Short by" : "Left to allocate"}</span>
      <strong>{rupees(shown)}</strong>
      <span>{left < 0 ? "Lower a basket, a bill or the savings goal" : earned === 0 ? "Add your income to begin" : left === 0 ? "Every rupee has a place" : `from ${rupees(earned)} family income`}</span>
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
  const [busy, setBusy] = useState(false);
  const head = snap.me.role === "head";
  const payment = snap.purchases.find((p) => p.billId === bill.id);
  return (
    <div className="line">
      <span>
        {bill.label}
        {payment ? <span className="paid">Paid {rupees(payment.amount)}</span> : bill.amount > 0 && (
          <button type="button" className="quiet small" disabled={busy} aria-label={`Mark ${bill.label} as paid`}
            onClick={async () => {
              setBusy(true);
              await act((s) => s.addPurchases([{ id: crypto.randomUUID(), label: bill.label, amount: bill.amount, category: "bills_other", feeling: null, date: snap.date, billId: bill.id }]));
              setBusy(false);
            }}>Mark as paid</button>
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
