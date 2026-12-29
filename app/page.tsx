"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { sampleStore } from "@/lib/sample";
import { familyStore, Friendly, type Snapshot, type Store } from "@/lib/store";
import { supabase } from "@/lib/supabase";
import { CATEGORIES, type Category } from "@/lib/items";
import { Ahead } from "./Ahead";
import { Accounts } from "./Accounts";
import { Family, ROLE_NAMES } from "./Family";
import { Dock } from "./Dock";
import { FamilySetup } from "./FamilySetup";
import { FloatingMic } from "./FloatingMic";
import { Home } from "./Home";
import { Kept } from "./Kept";
import { Login } from "./Login";
import { Money } from "./Money";
import { Plan } from "./Plan";
import { Repay } from "./Repay";
import { Report } from "./Report";
import { Requests } from "./Requests";
import { Spending } from "./Spending";
import { StoreContext } from "./StoreContext";
import { Subs } from "./Subs";
import { ToPayList } from "./ToPay";
import { Welcome } from "./Welcome";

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

  const asked = useRef(0);
  const shown = useRef(0);
  const refresh = useCallback(async (onSaved?: () => void) => {
    if (!store) return;
    const mine = ++asked.current;
    const next = await store.load();
    if (current.current !== store) return;
    if (mine > shown.current) { // A slow, older answer must not replace a newer one.
      shown.current = mine;
      setSnap(next);
    }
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

  // Someone else's change shows up here by itself. My own is already followed by a refresh, so it waits.
  const saving = useRef(0);
  const missed = useRef(false);
  const familyId = snap?.family.id;
  useEffect(() => {
    if (!store || !familyId) return;
    let timer: ReturnType<typeof setTimeout>;
    const stop = store.watch(familyId, () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (saving.current) missed.current = true;
        else refresh().catch(() => {}); // The screen still shows the last good numbers.
      }, 300);
    });
    return () => { clearTimeout(timer); stop(); };
  }, [store, familyId, refresh]);

  const act: Act = async (change, onSaved) => {
    if (!store) return false;
    setProblem("");
    saving.current++;
    try {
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
    } finally {
      saving.current--;
      if (!saving.current && missed.current) {
        missed.current = false;
        refresh().catch(() => {});
      }
    }
  };

  function leave() {
    location.hash = "";
    window.scrollTo(0, 0);
    if (sample) setSample(null);
    else supabase().auth.signOut({ scope: "local" });
  }

  const invite = screen === "join" ? (detail ?? "") : "";
  const entering = screen === "signin" || screen === "signup";
  useEffect(() => { if (store && entering) location.replace("#"); }, [store, entering]);
  const alert = problem && <p className="problem" role="alert">{problem}</p>;
  if (!store) {
    const trySample = () => { location.hash = ""; window.scrollTo(0, 0); setSample(sampleStore()); };
    if (!invite && !entering) return <><p className="opening" role="status">Opening…</p><Welcome unsure={userId === undefined} onSample={trySample} /></>;
    return userId === undefined ? <p role="status">Opening…</p> : <Login key={`${screen}/${invite}`} invited={invite !== ""} fresh={screen === "signup"} onSample={trySample} />;
  }
  if (snap === undefined) {
    return (
      <>
        {alert || <p role="status">Opening your wallet…</p>}
        {problem && <button type="button" onClick={() => { setProblem(""); refresh().catch((e) => setProblem(message(e))); }}>Try again</button>}
        {problem && <button type="button" className="quiet" onClick={leave}>Sign out</button>}
      </>
    );
  }
  if (snap === null) return <>{alert}<FamilySetup key={invite} act={act} invite={invite} onLeave={leave} /></>;

  // Home draws its own bar, because the coins start there. An address that shows Home instead must not get a second mic.
  const seesAll = snap.me.role !== "member";
  const away = ["plan", "spending", "report", "requests", "family", "kept", "topay"].includes(screen) || (screen === "money" && snap.me.role === "head") || (["accounts", "repay", "subscriptions", "ahead"].includes(screen) && seesAll);
  const basket = CATEGORIES.includes(detail as Category) ? (detail as Category) : null;
  const tab = screen === "requests" || screen === "plan" || screen === "report" ? screen : null;
  const only = screen === "requests" ? "request" : screen === "plan" && snap.me.role === "head" ? "budget" : undefined;
  const mic = away && screen !== "subscriptions" && <FloatingMic key={`${screen}/${detail}/${snap.me.id}`} snap={snap} act={act} problem={alert} docked={!!tab} only={only} />; // Subscriptions has its own mic, and one on a screen is enough.
  return (
    <StoreContext value={store}>
      {sample && (
        <div className="sample-bar">
          <label>
            Seen by
            <select value={snap.me.id} onChange={(e) => { sample.viewAs?.(e.target.value); refresh(); }}>
              {snap.members.map((m) => <option key={m.id} value={m.id}>{m.name} ({ROLE_NAMES[m.role]})</option>)}
            </select>
          </label>
          <button type="button" className="quiet" onClick={leave}>Leave</button>
        </div>
      )}
      {screen === "plan" ? <Plan key={snap.me.id} snap={snap} act={act} onLeave={leave} />
        : screen === "spending" ? <Spending snap={snap} act={act} basket={basket} />
        : screen === "report" ? <Report key={snap.me.id} snap={snap} store={store} />
        : screen === "requests" ? <Requests key={snap.me.id} snap={snap} act={act} />
        : screen === "kept" ? <Kept key={snap.me.id} snap={snap} act={act} />
        : screen === "topay" ? <ToPayList key={snap.me.id} snap={snap} act={act} />
        : screen === "money" && snap.me.role === "head" ? <Money key={detail} snap={snap} act={act} forPurse={detail === "wallet"} />
        : screen === "accounts" && snap.me.role !== "member" ? <Accounts snap={snap} act={act} />
        : screen === "repay" && snap.me.role !== "member" ? <Repay key={detail} snap={snap} act={act} asked={detail} />
        : screen === "subscriptions" && snap.me.role !== "member" ? <Subs snap={snap} act={act} />
        : screen === "ahead" && snap.me.role !== "member" ? <Ahead snap={snap} act={act} />
        : screen === "family" ? <Family snap={snap} act={act} sample={sample !== null} onGone={leave} />
        : <Home key={snap.me.id} snap={snap} act={act} tour={screen === "tour"} problem={alert} />}
      {tab ? <Dock at={tab} snap={snap}>{mic}</Dock> : mic}
      {alert && <div className="toast">{alert}</div>}
    </StoreContext>
  );
}
