import { useState } from "react";
import type { Act } from "./page";

export function FamilySetup({ act, onLeave }: { act: Act; onLeave: () => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <>
      <h1>Start your family</h1>
      <form
        className="card stack"
        onSubmit={async (e) => {
          e.preventDefault();
          const form = new FormData(e.currentTarget);
          setBusy(true);
          await act((s) => s.createFamily(String(form.get("family")).trim(), String(form.get("name")).trim()), () => { location.hash = "plan"; });
          setBusy(false);
        }}
      >
        <label>Your name<input name="name" autoComplete="given-name" maxLength={40} pattern=".*\S.*" required /></label>
        <label>Family name<input name="family" maxLength={60} pattern=".*\S.*" placeholder="For example, Our home" required /></label>
        <p className="note">You will be the head of the family, so you set the monthly plan.</p>
        <button type="submit" disabled={busy}>{busy ? "One moment…" : "Create family"}</button>
      </form>
      <button type="button" className="quiet" onClick={onLeave}>Sign out</button>
    </>
  );
}
