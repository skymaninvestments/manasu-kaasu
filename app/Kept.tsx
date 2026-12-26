import { IconArrowLeft, IconPigMoney, IconX } from "@tabler/icons-react";
import { useState } from "react";
import { CATEGORY_NAMES } from "@/lib/items";
import { dayMonth, monthName, rupees, sum } from "@/lib/money";
import type { Snapshot } from "@/lib/store";
import { BasketIcon } from "./icons";
import type { Act } from "./page";
import { useGlide } from "./useGlide";

/** What was asked about and not bought this month. The family sees one total, and each person sees only their own list. */
export function Kept({ snap, act }: { snap: Snapshot; act: Act }) {
  const [busy, setBusy] = useState(false);
  const shown = useGlide(snap.kept);
  const others = sum([snap.kept, -sum(snap.skips.map((s) => s.amount))]);
  return (
    <>
      <header className="bar">
        <a className="round" href="#" aria-label="Back to home"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>Kept by asking first</h1>
      </header>
      <section className="hero kept-hero">
        <IconPigMoney size={34} stroke={1.75} aria-hidden />
        <strong>{rupees(shown)}</strong>
        <span>Not spent in {monthName(snap.date)}, because you asked first</span>
      </section>
      <section className="card stack" aria-live="polite">
        <h2>Yours</h2>
        {snap.skips.length === 0 && <p className="note">Nothing yet. Ask “Can I buy shoes for 2,000?”, then tap “Not buying”.</p>}
        {snap.skips.map((s) => {
          const name = s.label || CATEGORY_NAMES[s.category];
          return (
            <div className="line" key={s.id}>
              <span className="name">
                <span className={`chip c-${s.category}`}><BasketIcon of={s.category} size={20} /></span>
                <span>{name}<span className="note block">{dayMonth(s.date)}</span></span>
              </span>
              <span className="end">
                <strong>{rupees(s.amount)}</strong>
                <button type="button" className="icon" disabled={busy} aria-label={`Remove ${name}`} onClick={async () => { setBusy(true); await act((store) => store.removeSkips([s.id])); setBusy(false); }}><IconX size={18} stroke={1.75} aria-hidden /></button>
              </span>
            </div>
          );
        })}
      </section>
      {others > 0 && <p className="note">{rupees(others)} more was kept by others in the family. What they chose stays private to them.</p>}
      <p className="note">If you buy it later this month, it comes off by itself.</p>
    </>
  );
}
