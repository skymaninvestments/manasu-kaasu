import { IconBuildingBank, IconCreditCard, IconUsers } from "@tabler/icons-react";
import { dueOf, statementOf, type LenderDraft, type LenderKind } from "@/lib/borrow";
import { dayMonth, monthName, readAmount, rupees } from "@/lib/money";

export const LENDER_ICONS = { card: IconCreditCard, loan: IconBuildingBank, person: IconUsers };
export const LENDER_NAMES: Record<LenderKind, string> = { card: "Credit card", loan: "Loan", person: "Family or friend" };
export const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;

type Props = {
  kind: LenderKind; draft: LenderDraft; date: string; onChange: (draft: LenderDraft) => void;
  /** Ask how much is owed already. New money knows its own amount. */
  askOwed?: boolean;
};

/** Only a nickname and dates. The app never asks for a card number, expiry date or CVV. */
export function LenderFields({ kind, draft: d, date, onChange, askOwed }: Props) {
  const set = (key: keyof LenderDraft) => (e: { target: { value: string } }) => onChange({ ...d, [key]: e.target.value });
  const days = (key: "statementDay" | "dueDay", label: string) => (
    <label>{label}<select value={d[key]} onChange={set(key)}>
      <option value="">Choose</option>
      {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i === 30 ? "31st or last day" : ordinal(i + 1)}</option>)}
    </select></label>
  );
  const day = (label: string) => <label>{label}<input type="date" className={d.dueOn ? "" : "empty"} min={date} value={d.dueOn} onChange={set("dueOn")} /></label>;
  const owed = (label: string, hint?: string) => <label>{label}<input inputMode="decimal" value={d.owed} placeholder={hint} onChange={set("owed")} /></label>;
  return (
    <div className="stack">
      <div className="fields">
        <label className="full">{kind === "card" ? "Card nickname" : kind === "loan" ? "Loan name" : "Who lent it?"}<input value={d.name} name="called" autoComplete="off" maxLength={40} onChange={set("name")} /></label>
        {kind === "card" && days("statementDay", "Statement comes on")}
        {kind === "card" && days("dueDay", "Payment is due on")}
        {kind === "card" && askOwed && owed("Bill you owe now (₹)", "If any")}
        {kind === "card" && askOwed && !!readAmount(d.owed) && day("That bill is due on")}
        {kind === "loan" && askOwed && owed("Still to repay (₹)", "Optional")}
        {kind === "person" && askOwed && owed("How much? (₹)")}
        {kind === "loan" && <label>EMI each month (₹)<input inputMode="decimal" value={d.emi} onChange={set("emi")} /></label>}
        {kind === "loan" && day("Next EMI date")}
        {kind === "person" && day("Agreed to repay on")}
      </div>
      <DateNote kind={kind} draft={d} date={date} />
    </div>
  );
}

function DateNote({ kind, draft: d, date }: { kind: LenderKind; draft: LenderDraft; date: string }) {
  let text = "";
  if (kind === "card" && d.statementDay && d.dueDay) {
    const card = { statementDay: Number(d.statementDay), dueDay: Number(d.dueDay) };
    const due = dueOf(card, date);
    text = `Buy today and it goes on the ${dayMonth(statementOf(card, date))} statement. You pay by ${dayMonth(due)}, from the ${monthName(due)} plan.`;
  } else if (kind === "loan" && readAmount(d.emi) && d.dueOn) {
    text = `${rupees(readAmount(d.emi)!)} goes into every plan from ${monthName(d.dueOn)}, until you mark the loan as finished. If this EMI is already in your bills, remove it there.`;
  } else if (kind === "person" && d.dueOn) text = `Goes into the ${monthName(d.dueOn)} plan, to pay back by ${dayMonth(d.dueOn)}.`;
  return text && <p className="effect" aria-live="polite">{text}</p>;
}
