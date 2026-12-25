"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sampleStore } from "@/lib/sample";
import { familyStore, Friendly, type Snapshot, type Store } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { CATEGORIES, type Category } from "@/lib/items";
import { FamilySetup } from "./FamilySetup";
import { Home } from "./Home";
import { Login } from "./Login";
import { Plan } from "./Plan";
import { Spending } from "./Spending";

/** Runs a change, reloads, then shows the result. `onSaved` runs in the same moment the new numbers appear. */
export type Act = (change: (store: Store) => Promise<unknown>, onSaved?: () => void) => Promise<boolean>;

const message = (e: unknown) => (e instanceof Friendly ? e.message : "Something went wrong. Check your connection and try again.");

/** The screen is kept in the address, so the phone's back button works. */
function useScreen() {
  const [hash, setHash] = useState("");
  useEffect(() => {
    const read = () => { setHash(location.hash.slice(1)); window.scrollTo(0, 0); };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  return hash.split("/");
}

export default function App() {
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [sample, setSample] = useState<Store | null>(null);
  const [snap, setSnap] = useState<Snapshot | null | undefined>(undefined);
  const [problem, setProblem] = useState("");
  const [screen, detail] = useScreen();

  useEffect(() => {
    const { data } = supabase().auth.onAuthStateChange((_event, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  const store = useMemo(() => sample ?? (userId ? familyStore(supabase(), userId) : null), [sample, userId]);
  const current = useRef(store);

  const refresh = useCallback(async (onSaved?: () => void) => {
    if (!store) return;
    const next = await store.load();
    if (current.current !== store) return;
    setSnap(next);
    setProblem("");
    onSaved?.();
  }, [store]);

  useEffect(() => {
    current.current = store;
    setSnap(undefined);
    setProblem("");
    const load = () => refresh().catch((e) => setProblem(message(e)));
    load();
    const back = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [store, refresh]);

  const act: Act = async (change, onSaved) => {
    if (!store) return false;
    setProblem("");
    try {
      await change(store);
    } catch (e) {
      setProblem(message(e));
      return false;
    }
    try {
      await refresh(onSaved);
    } catch {
      setProblem("Saved, but the screen could not be updated. Open the app again to see it.");
    }
    return true;
  };

  function leave() {
    location.hash = "";
    if (sample) setSample(null);
    else supabase().auth.signOut({ scope: "local" });
  }

  const alert = problem && <p className="problem" role="alert">{problem}</p>;
  if (!store) return userId === undefined ? <p role="status">Opening…</p> : <Login onSample={() => { location.hash = ""; setSample(sampleStore()); }} />;
  if (snap === undefined) {
    return (
      <>
        {alert || <p role="status">Opening your wallet…</p>}
        {problem && <button type="button" onClick={() => { setProblem(""); refresh().catch((e) => setProblem(message(e))); }}>Try again</button>}
        {problem && <button type="button" className="quiet" onClick={leave}>Sign out</button>}
      </>
    );
  }
  if (snap === null) return <>{alert}<FamilySetup act={act} onLeave={leave} /></>;

  const basket = CATEGORIES.includes(detail as Category) ? (detail as Category) : null;
  return (
    <>
      {sample && (
        <p className="sample-bar">
          <span>Sample family. Nothing is saved.</span>
          <button type="button" className="quiet" onClick={leave}>Leave</button>
        </p>
      )}
      {screen === "plan" ? <Plan snap={snap} act={act} onLeave={leave} />
        : screen === "spending" ? <Spending snap={snap} act={act} basket={basket} />
        : <Home snap={snap} act={act} />}
      {alert && <div className="toast">{alert}</div>}
    </>
  );
}
