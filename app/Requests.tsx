import { IconArrowLeft } from "@tabler/icons-react";
import { useState } from "react";
import { CATEGORY_NAMES } from "@/lib/items";
import { rupees, sum } from "@/lib/money";
import { saveRows } from "@/lib/save";
import { leftInPlan, purseOf } from "@/lib/snap";
import type { Decision, FamilyRequest, Snapshot } from "@/lib/store";
import { BasketIcon } from "./icons";
import type { Act } from "./page";
import { Speak } from "./Speak";
import { useGlide } from "./useGlide";

/** Members speak a request. The head sees what it does to the plan, then accepts or rejects. */
export function Requests({ snap, act }: { snap: Snapshot; act: Act }) {
  const seesPlan = snap.me.role !== "member";
  const waiting = snap.requests.filter((r) => r.status === "waiting");
  const answered = snap.requests.filter((r) => r.status !== "waiting").reverse();
  const left = leftInPlan(snap);
  return (
    <>
      <header className="bar">
        <a className="round" href="#" aria-label="Back to home"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>Requests</h1>
      </header>
      {seesPlan && <Left left={left} asked={sum(waiting.map((r) => r.amount))} count={waiting.length} head={snap.me.role === "head"} />}
      <Speak snap={snap} left={purseOf(snap).left} only="request" hint="Tap and ask: “New shoes, 2,000”"
        onSave={(rows, said) => act((s) => saveRows(s, rows, snap, said))} />
      <section className="stack" aria-live="polite">
        <h2>Waiting</h2>
        {waiting.length === 0 && <p className="note">Nothing is waiting.</p>}
        {waiting.length > 0 && <ul className="cards">{waiting.map((r) => <Card key={r.id} request={r} snap={snap} act={act} left={left} />)}</ul>}
      </section>
      {answered.length > 0 && (
        <section className="stack">
          <h2>Answered this month</h2>
          <ul className="cards">{answered.map((r) => <Card key={r.id} request={r} snap={snap} act={act} left={left} />)}</ul>
        </section>
      )}
    </>
  );
}

function Left({ left, asked, count, head }: { left: number; asked: number; count: number; head: boolean }) {
  const shown = useGlide(Math.abs(left));
  const after = sum([left, -asked]);
  return (
    <section className={`hero${left < 0 ? " short" : ""}`} aria-live="polite">
      <span>{left < 0 ? "Short by" : "Left to allocate"}</span>
      <strong>{rupees(shown)}</strong>
      {count > 1 && <span>If all {count} are accepted: {after < 0 ? `${rupees(-after)} short` : `${rupees(after)} left`}</span>}
      {left < 0 && head && <a href="#money/plan">Where will this money come from?</a>}
    </section>
  );
}

function Card({ request: r, snap, act, left }: { request: FamilyRequest; snap: Snapshot; act: Act; left: number }) {
  const [busy, setBusy] = useState(false);
  const head = snap.me.role === "head";
  const mine = r.userId === snap.me.id;
  const name = r.label || CATEGORY_NAMES[r.category];
  const asker = mine ? "You" : snap.members.find((m) => m.id === r.userId)?.name;
  const after = sum([left, -r.amount]);
  const heads = snap.members.filter((m) => m.role === "head").map((m) => m.name).join(" or ");
  async function run(change: Parameters<Act>[0]) {
    setBusy(true);
    await act(change);
    setBusy(false);
  }
  const decide = (decision: Decision) => run((s) => s.decide(r.id, decision));
  return (
    <li className={`card stack tint-${r.category}`}>
      <div className="line">
        <span className="name">
          <span className={`chip c-${r.category}`}><BasketIcon of={r.category} size={20} /></span>
          <span>{name}<span className="note block">{r.forName ? `For ${r.forName}, asked by ${mine ? "you" : asker}` : asker}</span></span>
        </span>
        <strong>{rupees(r.amount)}</strong>
      </div>
      {r.said && <p className="heard">“{r.said}”</p>}
      {r.status === "waiting" && head && (
        <>
          <p className={after < 0 ? "effect short" : "effect"}>
            {after < 0 ? `If you accept, you're ${rupees(-after)} short this month.` : `If you accept, ${rupees(after)} is left to allocate.`}
          </p>
          <div className="pair">
            <button type="button" className="soft" disabled={busy} aria-label={`Reject ${name}`} onClick={() => decide("rejected")}>Reject</button>
            <button type="button" disabled={busy} aria-label={`Accept ${name}`} onClick={() => decide("accepted")}>Accept</button>
          </div>
        </>
      )}
      {r.status === "waiting" && !head && <p className="note">Waiting for {heads}</p>}
      {r.status === "waiting" && mine && <button type="button" className="quiet" disabled={busy} onClick={() => run((s) => s.removeRequest(r.id))}>Take it back</button>}
      {r.status !== "waiting" && (
        <div className="line">
          <span><span className={`status ${r.status}`}>{r.status === "accepted" ? "Accepted" : "Rejected"}</span></span>
          {head && <button type="button" className="quiet" disabled={busy} aria-label={`Undo the answer for ${name}`} onClick={() => decide("waiting")}>Undo</button>}
        </div>
      )}
      {r.status === "accepted" && <p className="note">{rupees(r.amount)} was added to {CATEGORY_NAMES[r.category]} for this month.{mine && " When you buy it, tell the wallet."}</p>}
    </li>
  );
}
