import { type FormEvent, useState } from "react";
import { DeleteAccount } from "./DeleteAccount";
import type { Act } from "./page";

/** Join with a code, or start a new family. An invite link fills in the code. */
export function FamilySetup({ act, invite, onLeave }: { act: Act; invite: string; onLeave: () => void }) {
  const [busy, setBusy] = useState(false);
  const [joining, setJoining] = useState(invite !== "");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (key: string) => String(form.get(key)).trim();
    setBusy(true);
    if (joining) await act((s) => s.joinFamily(text("code").replace(/\s/g, ""), text("name")), () => { location.hash = ""; });
    else await act((s) => s.createFamily(text("family"), text("name")), () => { location.hash = "plan"; });
    setBusy(false);
  }
  return (
    <>
      <h1>{joining ? "Join your family" : "Start your family"}</h1>
      <form className="card stack" onSubmit={submit}>
        <label>Your name<input name="name" autoComplete="given-name" maxLength={40} pattern=".*\S.*" required /></label>
        {joining
          ? <label key="code">Invite code<input name="code" defaultValue={invite} maxLength={12} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} pattern=".*\S.*" required /></label>
          : <label key="family">Family name<input name="family" maxLength={60} pattern=".*\S.*" placeholder="For example, Our home" required /></label>}
        <p className="note">{joining ? "The head of your family can make a code for you, from the monthly plan." : "You will be the head of the family, so you set the monthly plan."}</p>
        <button type="submit" disabled={busy}>{busy ? "One moment…" : joining ? "Join" : "Create family"}</button>
      </form>
      <button type="button" className="soft" onClick={() => setJoining(!joining)}>{joining ? "Start a new family instead" : "I have an invite code"}</button>
      <button type="button" className="quiet" onClick={onLeave}>Sign out</button>
      <DeleteAccount snap={null} sample={false} act={act} onGone={onLeave} />
    </>
  );
}
