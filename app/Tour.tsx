import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Role } from "@/lib/store";

const SEEN = "tour-seen";
export const tourSeen = () => { try { return localStorage.getItem(SEEN) !== null; } catch { return false; } };
const markSeen = () => { try { localStorage.setItem(SEEN, "1"); } catch { /* Private browsing: it is offered again next time. */ } };

type Stop = { /** What is lit up on the home screen. */ at: string; title: string; text: string; not?: Role };
const STOPS: Stop[] = [
  { at: ".purse", title: "What’s left", text: "The money left for this month, and how much a day is safe to spend." },
  { at: ".baskets", title: "Six baskets", text: "Everything you buy goes into one of these, and each shows what’s left in it. Tap a basket to see what’s inside, or to fix something." },
  { at: ".mic", title: "Say what you spent", text: "Tap and talk, in Tamil, Hindi, Telugu, Kannada, Malayalam or English. Try “Auto 120, coffee 40”. You check it before it’s added." },
  { at: ".mic", title: "Ask before you buy", text: "Try “Can I buy shoes for 2,500?” You’ll hear what would be left. If you decide not to buy, the app remembers what you kept." },
  { at: ".mic", title: "Or show it", text: "Tap the mic, then take a photo of a bill, or pick a screenshot of your UPI history." },
  { at: ".dock a[href='#requests']", title: "Need something?", text: "Anyone in the family can ask here, and the head says yes or no." },
  { at: ".dock a[href='#plan']", title: "Your plan", text: "Budgets, bank accounts, card bills, subscriptions and big costs ahead, all in one place.", not: "member" },
  { at: ".dock a[href='#report']", title: "Your reports", text: "See any month, quarter, year or dates you choose. Download it as a PDF or a spreadsheet." },
];

/** A short walk around the home screen. One thing is lit up at a time. */
export function Tour({ role, onClose }: { role: Role; onClose: () => void }) {
  const stops = STOPS.filter((s) => s.not !== role);
  const [at, setAt] = useState(0);
  const [spot, setSpot] = useState<{ left: number; top: number; width: number; height: number; low: boolean } | null>(null);
  const box = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const stop = stops[at], last = at === stops.length - 1;

  useEffect(() => { if (!box.current?.open) box.current?.showModal(); }, []);
  useLayoutEffect(() => {
    const target = document.querySelector(stop.at);
    const place = () => {
      const r = target?.getBoundingClientRect();
      setSpot(r ? { left: r.left - 8, top: r.top - 8, width: r.width + 16, height: r.height + 16, low: r.top + r.height / 2 > innerHeight / 2 } : null);
    };
    target?.scrollIntoView({ block: "center" });
    place();
    heading.current?.focus();
    addEventListener("resize", place);
    addEventListener("scroll", place, { passive: true });
    return () => { removeEventListener("resize", place); removeEventListener("scroll", place); };
  }, [stop.at, at]);

  return (
    <dialog className="tour" ref={box} aria-labelledby="tour-title" onClose={() => { markSeen(); onClose(); }}>
      {spot && <div className="spot" style={{ left: spot.left, top: spot.top, width: spot.width, height: spot.height }} />}
      <div className={`card stack${spot?.low ? " up" : ""}`}>
        <span className="note">{at + 1} of {stops.length}</span>
        <h2 id="tour-title" tabIndex={-1} ref={heading}>{stop.title}</h2>
        <p>{stop.text}</p>
        <div className="pair">
          {at > 0 ? <button type="button" className="soft" onClick={() => setAt(at - 1)}>Back</button> : <button type="button" className="soft" onClick={() => box.current?.close()}>Skip</button>}
          <button type="button" onClick={() => (last ? box.current?.close() : setAt(at + 1))}>{last ? "Done" : "Next"}</button>
        </div>
      </div>
    </dialog>
  );
}
