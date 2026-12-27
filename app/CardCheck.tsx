import { useState } from "react";
import { openAccounts } from "@/lib/accounts";
import type { Due } from "@/lib/borrow";
import { checkBill, type Choice, helpers, pickText, USUAL_RATE } from "@/lib/cardbill";
import { HOLDING_FACTS } from "@/lib/holdings";
import { readAmount, rupees, sum } from "@/lib/money";
import type { Snapshot } from "@/lib/store";

const NAMES: Record<Choice["kind"], string> = { full: "Full", part: "Part", minimum: "Minimum" };

/** Full, part or minimum: what each one leaves, and what it costs. The app never pays anything itself. */
export function CardCheck({ due, snap, onPaid }: { due: Due; snap: Snapshot; /** The head can mark one as paid. */ onPaid?: (amount: number) => void }) {
  const [least, setLeast] = useState("");
  const [rate, setRate] = useState(String(USUAL_RATE));
  const [why, setWhy] = useState(false);
  if (!openAccounts(snap.accounts).length) return <p className="note"><a href="#accounts">Add your bank account</a> first. Then the app can work out what is free for this bill.</p>;
  const minimum = readAmount(least), monthly = readAmount(rate);
  const badRate = monthly === null || monthly > 10;
  const used = badRate ? USUAL_RATE : monthly;
  const check = checkBill(due, snap, minimum, used);
  const { room, choices, pick, gap } = check;
  const saved = helpers(snap.holdings), worth = sum(saved.map((h) => h.amount));
  return (
    <div className="stack card-check">
      <p className={`effect${pick === "full" ? "" : " short"}`} role="status">{pickText(check, minimum)}</p>
      <ul className="choices">
        {choices.map((c) => (
          <li key={c.kind} className={c.kind === pick ? "fits" : ""}>
            <div className="line">
              <span><strong>{NAMES[c.kind]}</strong>{c.kind === pick && <span className="tag">Fits now</span>}</span>
              <strong>{rupees(c.pay)}</strong>
            </div>
            <span className="note">{c.unpaid > 0 ? `${rupees(c.unpaid)} stays unpaid. About ${rupees(c.interest)} or more in interest each month.` : "No interest, if your last bill was paid in full too."}{c.after < 0 && ` Uses ${rupees(-c.after)} kept for something else.`}</span>
            {onPaid && <button type="button" className="quiet" onClick={() => onPaid(c.pay)}>I paid this</button>}
          </li>
        ))}
      </ul>
      {pick !== "full" && (
        <div className="fields">
          <label>Minimum on your bill (₹)<input inputMode="decimal" value={least} placeholder="From the bill" onChange={(e) => setLeast(e.target.value)} /></label>
          <label>Card interest a month (%)<input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} /></label>
        </div>
      )}
      {badRate && <p className="problem" role="alert">Check the interest. Until then, this uses {USUAL_RATE}%.</p>}
      {gap > 0 && (saved.length > 0 ? (
        <div className="stack">
          <strong>Your savings</strong>
          <span className="note">{rupees(gap)} doesn&apos;t fit. Your savings are worth {rupees(worth)}{worth >= gap ? ", which is enough to cover it" : ""}. Compare what they earn with about {Math.round(used * 12)}% a year on the card.</span>
          {saved.map((h) => <div className="line" key={h.id}><span>{h.name}<span className="note block">{HOLDING_FACTS[h.kind]}</span></span><span className="fixed">{rupees(h.amount)}</span></div>)}
        </div>
      ) : <p className="note">{rupees(gap)} doesn&apos;t fit. <a href="#accounts">Add your savings</a>, such as a fixed deposit, to see if they could cover it.</p>)}
      <button type="button" className="quiet" aria-expanded={why} onClick={() => setWhy(!why)}>{why ? "Hide the sums" : "How is this worked out?"}</button>
      {why && (
        <div className="stack">
          <div className="line"><span>In your bank accounts</span><span className="fixed">{rupees(room.inBank)}</span></div>
          {room.kept.map((k) => <div className="line" key={k.label}><span>{k.label}</span><span className="fixed">{rupees(-k.amount)}</span></div>)}
          <div className="line"><strong>Free for this bill</strong><strong>{rupees(room.free)}</strong></div>
          <p className="note">Income that hasn&apos;t come yet is not counted. The interest includes 18% GST, and new purchases can add to it. Check the final amount on your bill.</p>
        </div>
      )}
    </div>
  );
}
