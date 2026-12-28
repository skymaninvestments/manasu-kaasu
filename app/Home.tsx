import { IconCalendarDollar, IconMessageQuestion, IconPigMoney } from "@tabler/icons-react";
import { useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CATEGORIES, CATEGORY_NAMES, type Category } from "@/lib/items";
import { nearCosts } from "@/lib/big";
import { keepRows } from "@/lib/kept";
import { comingUp, isNear, keepBill, keptText } from "@/lib/topay";
import { dayMonth, fullness, rupees, sum, zero } from "@/lib/money";
import { saveRows } from "@/lib/save";
import { savingNow } from "@/lib/look";
import { purseOf } from "@/lib/snap";
import { receivedText, saveMoves } from "@/lib/upi";
import { nudgesOf } from "@/lib/subs";
import type { Purchase, Snapshot } from "@/lib/store";
import { Logo } from "./Logo";
import { BigCard } from "./Ahead";
import { BasketIcon, MoodIcon } from "./icons";
import type { Act } from "./page";
import { Purse } from "./Purse";
import { Speak } from "./Speak";
import { StoreContext } from "./StoreContext";
import { NudgeCard } from "./Subs";
import { Tour, tourSeen } from "./Tour";
import { BillCard, nextText } from "./ToPay";
import { calm, useGlide } from "./useGlide";

const EXAMPLES = ["How much is left for food?", "2,500 ரூபாக்கு ஷூ வாங்கலாமா?", "Auto 120, coffee 40"] as const;

export function Home({ snap, act, tour }: { snap: Snapshot; act: Act; /** Show them around first. */ tour: boolean }) {
  const month = purseOf(snap);
  const waiting = snap.requests.filter((r) => r.status === "waiting").length;
  const coming = [...comingUp(snap).map((c) => ({ ...c, big: null })), ...nearCosts(snap).map((b) => ({ key: b.id, name: b.label, amount: b.amount, on: b.dueOn, bill: null, big: b }))].sort((a, b) => a.on.localeCompare(b.on));
  const due = coming[0]; // Earliest first, so one that was missed comes before the next.
  const near = !!due && (!!due.big || isNear(due.on, snap.date));
  const head = snap.me.role === "head";
  const kept = useGlide(snap.kept);
  const saving = savingNow(snap); // A Member is never told the goal, so for them it is 0.
  const learning = useContext(StoreContext)?.sample || snap.purchases.length === 0;
  const invite = learning && !tour && !tourSeen(); // Offered until it is taken once. After that it waits under the plan.
  const nudge = nudgesOf(snap.subs, snap.date)[0];
  const asked = nudge && `${nudge.sub.id}${nudge.kind}${nudge.on}`;
  const [open, setOpen] = useState(""); // Which question is open. A small button until then, so the mic stays on screen.
  const heads = snap.members.filter((m) => m.role === "head").map((m) => m.name).join(" or ");
  const [coins, setCoins] = useState<Purchase[]>([]);
  const [stays, setStays] = useState("");
  useEffect(() => {
    if (!stays) return;
    const timer = setTimeout(() => setStays(""), 5000);
    return () => clearTimeout(timer);
  }, [stays]);
  const clasp = useRef<SVGGElement>(null);
  const baskets = useRef<Partial<Record<Category, HTMLElement | null>>>({});

  // A basket fills only when its coin lands. The purchase itself is already saved by then.
  const flying = zero();
  for (const c of coins) flying[c.category] = sum([flying[c.category], c.amount]);

  return (
    <>
      <header className="bar">
        <h1><Logo /></h1>
        <a className="round" href="#requests" aria-label={waiting ? `Family requests, ${waiting} waiting` : "Family requests"}>
          <IconMessageQuestion size={24} stroke={1.75} aria-hidden />
          {waiting > 0 && <span className="badge" aria-hidden="true">{waiting}</span>}
        </a>
        <a className="round" href="#plan" aria-label="Monthly plan"><IconCalendarDollar size={24} stroke={1.75} aria-hidden /></a>
      </header>
      <Purse month={month} budget={sum(Object.values(snap.limits))} clasp={clasp} canPlan={head} saving={saving} />
      {(month.left < 0 || due || nudge || snap.kept > 0 || invite) && (
        <div className="next">
          {snap.kept > 0 && <a className="status kept" href="#kept"><IconPigMoney size={20} stroke={1.75} aria-hidden /><span>Kept <strong>{rupees(kept)}</strong> by asking first</span></a>}
          {month.left < 0 && (head ? <a className="status unplanned" href="#money/wallet">Where will this money come from?</a> : <span className="note">Ask {heads} before you spend more</span>)}
          {due && !((due.bill || due.big) && open === due.key) && (near && (due.bill || due.big)
            ? <button type="button" className="status due close" aria-expanded={false} onClick={() => setOpen(due.key)}><span className="cut">{due.name}</span> <span>{nextText(due.amount, due.on, snap.date)}</span></button>
            : <a className={near ? "status due close" : "status due"} href="#topay"><span className="cut">{due.name}</span> <span>{nextText(due.amount, due.on, snap.date)}</span></a>)}
          {invite && <a className="status tour-link" href="#tour">Take the tour</a>}
          {nudge && !invite && open !== asked && <button type="button" className="status ask" aria-expanded={false} onClick={() => setOpen(asked!)}>{nudge.kind === "check" ? `Still using ${nudge.sub.name}?` : nudge.kind === "cancel" ? `Cancel ${nudge.sub.name} before ${dayMonth(nudge.on)}` : `Did you pay for ${nudge.sub.name}?`}</button>}
        </div>
      )}
      {due?.bill && open === due.key && <section className="card stack near" aria-label={due.name}><BillCard key={due.key} bill={due.bill} snap={snap} act={act} onNotYet={() => setOpen("")} />{coming.length > 1 && <a href="#topay">See all {coming.length} to pay</a>}</section>}
      {due?.big && open === due.key && <section className="card stack near" aria-label={due.name}><BigCard key={due.key} cost={due.big} snap={snap} act={act} onNotYet={() => setOpen("")} /></section>}
      {nudge && open === asked && <NudgeCard key={asked} nudge={nudge} snap={snap} act={act} />}
      <ul className="baskets">
        {CATEGORIES.map((c) => (
          <li key={c}>
            <Basket category={c} spent={sum([snap.spent[c], -flying[c]])} budget={snap.limits[c]} at={(el) => { baskets.current[c] = el; }} />
          </li>
        ))}
      </ul>
      <Speak
        snap={snap}
        left={month.left}
        hint="Say what you spent, or ask what’s left"
        examples={learning ? EXAMPLES : undefined}
        onKeep={(rows) => act((s) => keepRows(s, rows, snap), () => setStays(`${rupees(sum(rows.map((r) => r.item.amount!)))} stays in your wallet.`))}
        onLater={(bill) => act((s) => keepBill(s, bill, snap), () => setStays(keptText(bill.amount, bill.dueOn, snap.date)))}
        onSave={(rows, said, moves = []) => {
          let bought: Purchase[] = [];
          return act(async (s) => { await saveMoves(s, moves); bought = await saveRows(s, rows, snap, said); }, () => {
            if (moves.length) setStays(receivedText(moves, snap));
            if (rows.length && rows.every((r) => r.item.kind === "request")) location.hash = "requests"; // Show where it went.
            if (!calm()) setCoins((all) => [...all, ...bought]); });
        }}
      />
      {tour && <Tour role={snap.me.role} onClose={() => { location.hash = ""; }} />}
      <div className="done home" role="status">{stays && <p>{stays}</p>}</div>
      {coins.map((coin, i) => (
        <Coin key={coin.id} coin={coin} delay={i * 180} from={clasp.current} to={baskets.current[coin.category]}
          onLand={() => setCoins((all) => all.filter((c) => c.id !== coin.id))} />
      ))}
    </>
  );
}

/** `still` is the picture on the welcome page, which leads nowhere. */
export function Basket({ category, spent, budget, at, still }: { category: Category; spent: number; budget: number; at?: (el: HTMLElement | null) => void; still?: boolean }) {
  const Box = still ? "div" : "a";
  const shown = useGlide(spent);
  const over = spent > budget;
  const pot = useRef<HTMLSpanElement>(null);
  const before = useRef(spent);
  useEffect(() => {
    if (spent > before.current && !calm()) pot.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.08, .94)" }, { transform: "scale(1)" }], 400);
    before.current = spent;
  }, [spent]);
  return (
    <Box href={still ? undefined : `#spending/${category}`} className={`basket c-${category}${over ? " over" : ""}`}>
      <span className="pot" ref={(el) => { pot.current = el; at?.(el); }}>
        <span className="handle" />
        <span className="heap" />
        <span className="body">
          <span className="level" style={{ height: `${fullness(spent, budget) * 100}%` }} />
          <BasketIcon of={category} size={38} />
        </span>
      </span>
      <span className="basket-name">{CATEGORY_NAMES[category]}</span>
      <strong>{rupees(shown)}</strong>
      <span className="note">{over ? `${rupees(sum([spent, -budget]))} over` : `of ${rupees(budget)}`}</span>
    </Box>
  );
}

function Coin({ coin, delay, from, to, onLand }: { coin: Purchase; delay: number; from: Element | null; to: Element | null | undefined; onLand: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  const land = useRef(onLand);
  useEffect(() => { land.current = onLand; });
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || !from || !to) return land.current();
    from.scrollIntoView({ block: "nearest" });
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    const w = el.offsetWidth / 2, h = el.offsetHeight / 2;
    const x0 = a.left + a.width / 2 - w, y0 = a.top + a.height / 2 - h, x1 = b.left + b.width / 2 - w, y1 = b.top + b.height / 2 - h;
    const path = Array.from({ length: 21 }, (_, i) => {
      const p = i / 20;
      return { transform: `translate(${x0 + (x1 - x0) * p}px, ${Math.max(4, y0 + (y1 - y0) * p - 160 * p * (1 - p))}px) scale(${1.15 - 0.35 * p})`, opacity: p > 0.95 ? 0.3 : 1 };
    });
    const pop = from.animate([{ transform: "translateY(0)" }, { transform: "translateY(-10px)" }, { transform: "translateY(0)" }], { duration: 600, delay });
    const flight = el.animate(path, { duration: 1100, delay, easing: "ease-in-out", fill: "both" });
    flight.onfinish = () => land.current();
    return () => { pop.cancel(); flight.cancel(); };
    // A coin's path is set once, when it leaves the purse.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <div ref={box} className={`coin c-${coin.category}`} aria-hidden="true">{coin.feeling && <MoodIcon of={coin.feeling} />}{rupees(coin.amount)}</div>;
}
