import { CATEGORIES, CATEGORY_NAMES, FEELINGS, KINDS, KIND_NAMES, type Category, type Feeling, type Item, type Kind } from "@/lib/items";
import type { Lender } from "@/lib/borrow";
import { readAmount } from "@/lib/money";

type Props = { item: Item; index: number; only?: Kind; effect: string | null; onChange: (item: Item) => void; onRemove: () => void; forName: string; /** Only for a request made by someone who may ask for others. */ onForName?: (name: string) => void; cards: Lender[]; /** The sentence mentioned a card, so show plainly what each thing was paid with. */ saidCard: boolean; lenderId: string | null; onLender: (id: string | null) => void };

export function ItemCard({ item, index, only, effect, onChange, onRemove, forName, onForName, cards, saidCard, lenderId, onLender }: Props) {
  const buys = item.kind === "purchase" || item.kind === "ask";
  const paidWith = buys && cards.length > 0 && <PaidWith cards={cards} value={lenderId} onChange={onLender} />;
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
        {saidCard && paidWith}
      </div>
      {!only && (
        <details>
          <summary>{[KIND_NAMES[item.kind], item.feeling, !saidCard && buys && cards.find((c) => c.id === lenderId)?.name].filter(Boolean).join(" · ")}<span className="more">Change</span></summary>
          <div className="fields">
            <label>
              Type
              <select value={item.kind} onChange={(e) => onChange({ ...item, kind: e.target.value as Kind })}>
                {KINDS.map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}
              </select>
            </label>
            <FeelingField value={item.feeling} onChange={(feeling) => onChange({ ...item, feeling })} />
            {!saidCard && paidWith}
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

export function PaidWith({ cards, value, onChange }: { cards: Lender[]; value: string | null; onChange: (id: string | null) => void }) {
  return (
    <label>
      Paid with
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Wallet</option>
        {cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
}
