import { useState } from "react";
import { calm } from "./useGlide";
import { type Account, mainAccount, openAccounts, type Paid } from "@/lib/accounts";
import type { Lender } from "@/lib/borrow";
import { cardsOf } from "@/lib/save";
import type { Snapshot } from "@/lib/store";

export type Ways = { accounts: Account[]; cards: Lender[] };
/** Every way this person can say they paid. One no longer in use stays on the purchases it already paid for. */
export const waysOf = (snap: Snapshot, now?: Paid): Ways => snap.me.role === "member" ? { accounts: [], cards: [] } : {
  accounts: snap.accounts.filter((a) => !a.closed || a.id === now?.accountId),
  cards: snap.lenders.filter((l) => cardsOf(snap).includes(l) || l.id === now?.lenderId),
};
export const anyWay = (w: Ways) => w.accounts.length + w.cards.length > 0;
export const paidName = (w: Ways, p: Paid) =>
  w.cards.find((c) => c.id === p.lenderId)?.name ?? w.accounts.find((a) => a.id === p.accountId)?.name ?? (w.accounts.length ? "Cash" : "Wallet");

export function PaidWith({ ways, value, onChange, label = "Paid with" }: { ways: Ways; value: /** null asks for a choice first. */ Paid | null; onChange: (paid: Paid) => void; label?: string }) {
  return (
    <label className="full">
      {label}
      <select value={value ? value.lenderId ?? value.accountId ?? "" : "?"} onChange={(e) => {
        const id = e.target.value;
        onChange({ lenderId: ways.cards.some((c) => c.id === id) ? id : null, accountId: ways.accounts.some((a) => a.id === id) ? id : null });
      }}>
        {!value && <option value="?" disabled>Choose</option>}
        {ways.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
        <option value="">{ways.accounts.length ? "Cash" : "Wallet"}</option>
        {ways.cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
    </label>
  );
}

/** Give this to the buttons of anything that opens. Safari's floating bar covers the bottom of the page and takes the taps there. */
export const intoView = (el: HTMLElement | null) => el?.scrollIntoView({ block: "nearest", behavior: calm() ? "auto" : "smooth" });

/** "Mark as paid" for a bill, or "Mark as received" for an income. Asks which account only when there is a choice. */
export function Settle({ snap, name, received, onSave }: { snap: Snapshot; name: string; received?: boolean; onSave: (paid: Paid) => Promise<unknown> }) {
  const ways = received ? { accounts: openAccounts(snap.accounts), cards: [] } : waysOf(snap);
  const [paid, setPaid] = useState<Paid | null>(null);
  const [busy, setBusy] = useState(false);
  const verb = received ? "received" : "paid";
  const save = async (p: Paid) => { setBusy(true); if (await onSave(p)) setPaid(null); setBusy(false); };
  const start = { lenderId: null, accountId: mainAccount(snap.accounts) };
  if (!paid) return <button type="button" className="quiet small" disabled={busy} aria-label={`Mark ${name} as ${verb}`} onClick={() => (received ? ways.accounts.length > 1 : anyWay(ways)) ? setPaid(start) : save(start)}>Mark as {verb}</button>;
  return (
    <span className="settle" ref={intoView}>
      {received
        ? <label>Into<select value={paid.accountId ?? ""} onChange={(e) => setPaid({ lenderId: null, accountId: e.target.value })}>{ways.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        : <PaidWith ways={ways} value={paid} onChange={setPaid} label="Paid from" />}
      <span className="pair"><button type="button" className="soft" disabled={busy} onClick={() => setPaid(null)}>Cancel</button><button type="button" disabled={busy} onClick={() => save(paid)}>{busy ? "Saving…" : received ? "Received" : "Paid"}</button></span>
    </span>
  );
}
