import { useState } from "react";
import { readAmount } from "@/lib/money";

type Props = { id?: string; label?: string; value: number; onDraft?: (amount: number | null) => void; onSave: (amount: number) => Promise<unknown> };

/** Totals follow every key press. The amount is saved when you leave the box or press Enter. */
export function MoneyField({ id, label, value, onDraft, onSave }: Props) {
  const [text, setText] = useState<string | null>(null);
  const bad = text !== null && readAmount(text) === null;
  async function finish() {
    if (text === null) return;
    const amount = readAmount(text);
    if (amount !== null && amount !== value) await onSave(amount);
    setText(null);
    onDraft?.(null);
  }
  return (
    <input
      id={id} className="money" inputMode="decimal" aria-label={label} aria-invalid={bad}
      value={text ?? new Intl.NumberFormat("en-IN").format(value)}
      onFocus={(e) => { setText(value ? String(value) : ""); const el = e.currentTarget; requestAnimationFrame(() => el.select()); }}
      onChange={(e) => { setText(e.target.value); onDraft?.(readAmount(e.target.value) ?? 0); }}
      onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
      onBlur={finish}
    />
  );
}
