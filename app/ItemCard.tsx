import { CATEGORIES, CATEGORY_NAMES, FEELINGS, KINDS, KIND_NAMES, type Category, type Feeling, type Item, type Kind } from "@/lib/items";
import type { Paid } from "@/lib/accounts";
import { readAmount } from "@/lib/money";
import { anyWay, paidName, PaidWith, type Ways } from "./PaidWith";

type Props = { item: Item; index: number; only?: Kind; effect: string | null; onChange: (item: Item) => void; onRemove: () => void; forName: string; /** Only for a request made by someone who may ask for others. */ onForName?: (name: string) => void; ways: Ways; paid: Paid; /** The sentence said how it was paid, so show that plainly on each card. */ saidPaid: boolean; onPaid: (paid: Paid) => void; /** A bill that is kept for later. */ unpaid?: boolean };

export function ItemCard({ item, index, only, effect, onChange, onRemove, forName, onForName, ways, paid, saidPaid, onPaid, unpaid }: Props) {
  const buys = item.kind === "purchase" || item.kind === "ask";
  const paidWith = buys && anyWay(ways) && <PaidWith ways={ways} value={paid} onChange={onPaid} />;
  const name = item.label || `Item ${index + 1}`;
  return (
    <li className={`card tint-${item.category}`}>
      <div className="card-top">
        <strong>{name}</strong>
        <button type="button" className="quiet" onClick={onRemove} aria-label={`Remove ${name}`}>Remove</button>
      </div>
      <div className="fields">
        <label>
          Amount (₹)
          <input inputMode="decimal" defaultValue={item.amount ?? ""} placeholder="How much?"
            onChange={(e) => onChange({ ...item, amount: readAmount(e.target.value) || null })} />
        </label>
        <label>
          Basket
          <select value={item.category} onChange={(e) => onChange({ ...item, category: e.target.value as Category })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_NAMES[c]}</option>)}
          </select>
        </label>
        {(!item.label || (only === "budget" && item.category === "bills_other")) && (
          <label>
            What for?
            <input maxLength={60} defaultValue={item.label} placeholder="Optional" onBlur={(e) => onChange({ ...item, label: e.target.value.trim() })} />
          </label>
        )}
        {onForName && <label>For someone else?<input maxLength={40} value={forName} placeholder="Their name" onChange={(e) => onForName(e.target.value)} /></label>}
        {saidPaid && paidWith}
      </div>
      {!only && (
        <details>
          <summary>{[unpaid ? "Not paid yet" : KIND_NAMES[item.kind], item.feeling, !saidPaid && buys && anyWay(ways) && paidName(ways, paid)].filter(Boolean).join(" · ")}<span className="more">Change</span></summary>
          <div className="fields">
            <label>
              Type
              <select value={item.kind} onChange={(e) => onChange({ ...item, kind: e.target.value as Kind })}>
                {KINDS.map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}
              </select>
            </label>
            <FeelingField value={item.feeling} onChange={(feeling) => onChange({ ...item, feeling })} />
            {!saidPaid && paidWith}
          </div>
        </details>
      )}
      {effect && <p>{effect}</p>}
    </li>
  );
}

export function FeelingField({ value, onChange }: { value: Feeling | null; onChange: (feeling: Feeling | null) => void }) {
  return (
    <label>
      Feeling
      <select value={value ?? ""} onChange={(e) => onChange((e.target.value || null) as Feeling | null)}>
        <option value="">Not said</option>
        {FEELINGS.map((f) => <option key={f} value={f}>{f[0].toUpperCase() + f.slice(1)}</option>)}
      </select>
    </label>
  );
}
