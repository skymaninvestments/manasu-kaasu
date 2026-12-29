import { IconArrowLeft, IconShare2 } from "@tabler/icons-react";
import { useState } from "react";
import { type Invite, type InviteRole, MAX_PEOPLE, type Member, placesLeft, type Role, type Snapshot, type Store } from "@/lib/store";
import { DeleteAccount } from "./DeleteAccount";
import type { Act } from "./page";

export const ROLE_NAMES: Record<Role, string> = { head: "Head", partner: "Partner", member: "Member" };
const CAN: Record<Role, string> = {
  head: "Changes the plan, accepts or rejects requests, and manages the family.",
  partner: "Sees the whole plan and adds their own income. Can't change the plan.",
  member: "Sees the baskets, and their own purchases and requests. Never sees income or bills.",
};
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });

export function Family({ snap, act, sample, onGone }: { snap: Snapshot; act: Act; sample: boolean; onGone: () => void }) {
  const [role, setRole] = useState<InviteRole>("partner");
  const [busy, setBusy] = useState(false);
  const head = snap.me.role === "head";
  const places = placesLeft(snap);
  async function run(change: (s: Store) => Promise<unknown>) {
    setBusy(true);
    await act(change);
    setBusy(false);
  }
  return (
    <>
      <header className="bar">
        <a className="round" href="#plan" aria-label="Back to the plan"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>{snap.family.name}</h1>
      </header>
      <section className="card stack">
        <div className="bar"><h2>People</h2><span className="note">{snap.members.length} of {MAX_PEOPLE}</span></div>
        {snap.members.map((m) => <Person key={m.id} person={m} snap={snap} busy={busy} run={run} />)}
      </section>
      {head && (
        <section className="card stack">
          <h2>Invite someone</h2>
          {places > 0 ? (<>
          <label>
            They join as
            <select value={role} onChange={(e) => setRole(e.target.value as InviteRole)}>
              <option value="partner">Partner</option>
              <option value="member">Member</option>
            </select>
          </label>
          <p className="note">{CAN[role]}</p>
          <button type="button" disabled={busy} onClick={() => run((s) => s.createInvite(role))}>Make a code</button>
          <p className="note">Room for {places} more. A child or grandparent without a phone doesn&apos;t need a place: you can add their requests yourself.</p>
          </>) : <p className="note">{snap.invites.length ? `Your unused codes keep the last places. A family can have up to ${MAX_PEOPLE} people, so cancel a code to make another.` : `Your family is full. A wallet is for up to ${MAX_PEOPLE} people.`}</p>}
          {snap.invites.length > 0 && <p className="note">Each code lets in one person. Send it only to them.</p>}
          {snap.invites.map((i) => <Code key={i.code} invite={i} sample={sample} busy={busy} onCancel={() => run((s) => s.cancelInvite(i.code))} />)}
        </section>
      )}
      <DeleteAccount snap={snap} sample={sample} act={act} onGone={onGone} />
    </>
  );
}

function Person({ person: p, snap, busy, run }: { person: Member; snap: Snapshot; busy: boolean; run: (change: (s: Store) => Promise<unknown>) => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState(false);
  const me = p.id === snap.me.id;
  const manage = snap.me.role === "head" && !me;
  return (
    <div className="stack">
      <div className="line">
        <span>{p.name}{me && " (you)"}</span>
        <span className="tag">{ROLE_NAMES[p.role]}</span>
        {manage && <button type="button" className="quiet" aria-expanded={open} aria-label={`Change ${p.name}`} onClick={() => { setOpen(!open); setSure(false); }}>{open ? "Close" : "Change"}</button>}
      </div>
      {manage && open && !sure && (
        <>
          <label>
            Role
            <select value={p.role} disabled={busy} onChange={(e) => { const next = e.target.value as Role; run((s) => s.setRole(p.id, next)); }}>
              {(Object.keys(ROLE_NAMES) as Role[]).map((r) => <option key={r} value={r}>{ROLE_NAMES[r]}</option>)}
            </select>
          </label>
          <p className="note">{CAN[p.role]}</p>
          <button type="button" className="quiet" onClick={() => setSure(true)}>Remove from the family</button>
        </>
      )}
      {manage && open && sure && (
        <>
          <p>Remove {p.name}? Their income, purchases and requests are deleted too, so the month&apos;s totals will change. This can&apos;t be undone.</p>
          <div className="pair">
            <button type="button" className="soft" disabled={busy} onClick={() => setSure(false)}>Keep</button>
            <button type="button" disabled={busy} onClick={() => run((s) => s.removeMember(p.id))}>Remove</button>
          </div>
        </>
      )}
    </div>
  );
}

function Code({ invite, sample, busy, onCancel }: { invite: Invite; sample: boolean; busy: boolean; onCancel: () => void }) {
  const [note, setNote] = useState("");
  // After the # sign, so the code never reaches a server log.
  const link = `${location.origin}/#join/${invite.code}`;
  async function share() {
    setNote("");
    try {
      if (navigator.share) return await navigator.share({ title: "Ask My Wallet", text: `Join our family on Ask My Wallet. Your code is ${invite.code}.`, url: link });
      await navigator.clipboard.writeText(link);
      setNote("Link copied.");
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError")) setNote("That did not work. Send them the code instead.");
    }
  }
  return (
    <div className="invite">
      <strong className="code">{invite.code.slice(0, 4)} {invite.code.slice(4)}</strong>
      <span className="note">{ROLE_NAMES[invite.role]} · works until {day(invite.expires)}</span>
      {sample ? <span className="note">This is only an example code.</span> : (
        <button type="button" className="soft" onClick={share}><IconShare2 size={18} stroke={1.75} aria-hidden /> Send the link</button>
      )}
      <button type="button" className="quiet" disabled={busy} aria-label={`Cancel code ${invite.code}`} onClick={onCancel}>Cancel code</button>
      {note && <p className="note" role="status">{note}</p>}
    </div>
  );
}
