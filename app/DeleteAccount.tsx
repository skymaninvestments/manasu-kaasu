import { useState } from "react";
import type { Snapshot } from "@/lib/store";
import type { Act } from "./page";

/** Deleting your own account, and for the head, the whole family. Each asks once more, because neither can be undone. */
export function DeleteAccount({ snap, sample, act, onGone }: { snap: Snapshot | null; sample: boolean; act: Act; /** The account no longer exists, so sign out. */ onGone: () => void }) {
  const [asking, setAsking] = useState<"" | "me" | "family">("");
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const others = snap ? snap.members.filter((m) => m.id !== snap.me.id) : [];
  const head = snap?.me.role === "head";
  const stuck = head && others.length > 0 && !others.some((m) => m.role === "head");
  const alone = snap !== null && others.length === 0;
  const same = snap !== null && typed.trim().toLowerCase() === snap.family.name.trim().toLowerCase();

  async function go() {
    setBusy(true);
    if (asking === "family") { if (await act((s) => s.deleteFamily())) location.hash = ""; }
    else {
      let gone = false;
      await act(async (s) => { await s.deleteAccount(); gone = true; });
      if (gone) return onGone();
    }
    setBusy(false);
  }
  return (
    <section className="card stack">
      <h2>Your account</h2>
      {sample ? <p className="note">In your own family, you can delete your account or the whole family here.</p> : !asking ? (
        <>
          {stuck && <p className="note">You are the only head. To delete just your account, first make someone else the head.</p>}
          <button type="button" className="soft" disabled={stuck} onClick={() => setAsking("me")}>Delete my account</button>
          {head && others.length > 0 && <button type="button" className="soft" onClick={() => setAsking("family")}>Delete the family</button>}
        </>
      ) : (
        <>
          <p>{asking === "family" ? "Delete the family, with every plan, purchase, request, account and card, for everyone?"
            : alone ? "Delete your account and your family, with everything in it?" : "Delete your account, with the income, purchases and requests you entered?"} This can&apos;t be undone.</p>
          {asking === "family" && <label>Type the family&apos;s name to confirm: {snap!.family.name}<input value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} /></label>}
          <div className="pair">
            <button type="button" className="soft" disabled={busy} onClick={() => { setAsking(""); setTyped(""); }}>Keep</button>
            <button type="button" disabled={busy || (asking === "family" && !same)} onClick={go}>{busy ? "Deleting…" : "Delete"}</button>
          </div>
        </>
      )}
      <p className="note"><a href="/delete-data">What gets deleted</a></p>
    </section>
  );
}
