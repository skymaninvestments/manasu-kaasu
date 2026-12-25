import { CATEGORIES, CATEGORY_NAMES, KINDS, KIND_NAMES, type Category, type Item, type Kind } from "@/lib/items";

type Props = { item: Item; index: number; onChange: (item: Item) => void; onRemove: () => void };

export function ItemCard({ item, index, onChange, onRemove }: Props) {
  const name = item.label || `Item ${index + 1}`;
  return (
    <li className={`card tint-${item.category}`}>
      <div className="card-top">
        <strong>{name}</strong>
        <button type="button" className="quiet" onClick={onRemove} aria-label={`Remove ${name}`}>
          Remove
        </button>
      </div>
      <div className="fields">
        <label>
          Amount (₹)
          <input
            type="number"
            inputMode="decimal"
            min="0"
            step="any"
            value={item.amount ?? ""}
            placeholder="How much?"
            onChange={(e) => {
              const n = e.target.valueAsNumber;
              onChange({ ...item, amount: Number.isFinite(n) && n > 0 ? n : null });
            }}
          />
        </label>
        <label>
          Type
          <select value={item.kind} onChange={(e) => onChange({ ...item, kind: e.target.value as Kind })}>
            {KINDS.map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}
          </select>
        </label>
        <label>
          Basket
          <select value={item.category} onChange={(e) => onChange({ ...item, category: e.target.value as Category })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_NAMES[c]}</option>)}
          </select>
        </label>
      </div>
      {item.feeling && <p className="note">Feeling: {item.feeling}</p>}
    </li>
  );
}
