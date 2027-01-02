import { IconChevronRight } from "@tabler/icons-react";
import { type ReactNode, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CATEGORIES, CATEGORY_NAMES, type Category } from "@/lib/items";
import { nearCosts } from "@/lib/big";
import { basketText, billsPaid, gapText, reminderOrder } from "@/lib/home";
import { comingUp, isNear, whenDue } from "@/lib/topay";
import { dayMonth, fullness, rupees, sum, zero } from "@/lib/money";
import { purseOf } from "@/lib/snap";
import { nudgesOf } from "@/lib/subs";
import type { Purchase, Snapshot } from "@/lib/store";
import { isPast } from "@/lib/when";
import { Logo } from "./Logo";
import { BigCard } from "./Ahead";
import { Dock } from "./Dock";
import { FloatingMic } from "./FloatingMic";
import { BasketIcon, MoodIcon } from "./icons";
import type { Act } from "./page";
import { Purse } from "./Purse";
import { StoreContext } from "./StoreContext";
import { NudgeCard } from "./Subs";
import { Tour, tourSeen } from "./Tour";
import { BillCard } from "./ToPay";
import { calm, useGlide } from "./useGlide";

export function Home({ snap, act, tour, problem }: { snap: Snapshot; act: Act; /** Show them around first. */ tour: boolean; /** Why the last save failed. */ problem: ReactNode }) {
  const month = purseOf(snap);
  const coming = [...comingUp(snap).map((c) => ({ ...c, big: null })), ...nearCosts(snap).map((b) => ({ key: b.id, name: b.label, amount: b.amount, on: b.dueOn, bill: null, big: b }))].sort((a, b) => a.on.localeCompare(b.on));
  const due = coming[0]; // Earliest first, so one that was missed comes before the next.
  const near = !!due && (!!due.big || isNear(due.on, snap.date));
  const head = snap.me.role === "head";
  const learning = useContext(StoreContext)?.sample || snap.purchases.length === 0;
  const nudge = nudgesOf(snap.subs, snap.date)[0];
  const heads = snap.members.filter((m) => m.role === "head").map((m) => m.name).join(" or ");
  const [open, setOpen] = useState(""); // Which reminder is opened up to answer.
  const [turn, setTurn] = useState(0);
  const [coins, setCoins] = useState<Purchase[]>([]);
  const clasp = useRef<SVGGElement>(null);
  const baskets = useRef<Partial<Record<Category, HTMLElement | null>>>({});

  // One reminder at a time. The tour is offered until it is taken once, and after that it waits in the plan.
  const kinds = reminderOrder({ over: month.left < 0, due: !!due, near, sub: !!nudge, tour: learning && !tour && !tourSeen() });
  const kind = kinds[turn % Math.max(1, kinds.length)];
  const asked = kind === "due" ? due.key : kind === "sub" ? `${nudge.sub.id}${nudge.kind}${nudge.on}` : "";
  const opened = asked !== "" && open === asked;
  const more = kinds.length > 1 ? { at: (turn % kinds.length) + 1, of: kinds.length, next: () => { setOpen(""); setTurn((turn % kinds.length) + 1); } } : undefined;
  const gap = gapText(snap);

  // A basket changes only when its coin lands. The purchase itself is already saved by then.
  const flying = zero();
  for (const c of coins) flying[c.category] = sum([flying[c.category], c.amount]);

  return (
    <>
      <header className="bar"><h1><Logo /></h1></header>
      <Purse month={month} budget={sum(Object.values(snap.limits))} clasp={clasp} canPlan={head} />
      {kind === "over" && (head
        ? <Reminder title="Where will this money come from?" text="Choose, and the plan is put right" href="#money/wallet" more={more} />
        : <Reminder title={`Ask ${heads} before you spend more`} text="This month’s money is used up" more={more} />)}
      {kind === "tour" && <Reminder title="Take the tour" text="See what each part does" href="#tour" more={more} />}
      {kind === "due" && !opened && <Reminder title={`${due.name} ${rupees(due.amount)}`} text={whenDue(due.on, snap.date)} more={more}
        {...(near && (due.bill || due.big) ? { onOpen: () => setOpen(asked) } : { href: "#topay" })} />}
      {kind === "sub" && !opened && <Reminder onOpen={() => setOpen(asked)} more={more}
        title={nudge.kind === "check" ? `Still using ${nudge.sub.name}?` : nudge.kind === "cancel" ? `Cancel ${nudge.sub.name}` : `Did you pay for ${nudge.sub.name}?`}
        text={nudge.kind === "check" ? `${rupees(nudge.sub.amount)} goes out on ${dayMonth(nudge.on)}` : nudge.kind === "cancel" ? `Before ${dayMonth(nudge.on)}` : `It was due ${dayMonth(nudge.on)}`} />}
      {opened && kind === "due" && due.bill && <section className="card stack near" aria-label={due.name}><BillCard key={due.key} bill={due.bill} snap={snap} act={act} onNotYet={() => setOpen("")} />{coming.length > 1 && <a href="#topay">See all {coming.length} to pay</a>}</section>}
      {opened && kind === "due" && due.big && <section className="card stack near" aria-label={due.name}><BigCard key={due.key} cost={due.big} snap={snap} act={act} onNotYet={() => setOpen("")} /></section>}
      {opened && kind === "sub" && <NudgeCard key={asked} nudge={nudge} snap={snap} act={act} />}
      <ul className="baskets">
        {CATEGORIES.map((c) => (
          <li key={c}>
            <Basket category={c} spent={sum([snap.spent[c], -flying[c]])} budget={snap.limits[c]} allPaid={c === "bills_other" && billsPaid(snap)} at={(el) => { baskets.current[c] = el; }} />
          </li>
        ))}
      </ul>
      {gap && <p className="note gap">{gap}</p>}
      <Dock at="home" snap={snap}>
        <FloatingMic docked snap={snap} act={act} problem={problem} onAdded={(bought, rows) => {
          if (rows.length && rows.every((r) => r.item.kind === "request")) location.hash = "requests"; // Show where it went.
          if (!calm()) setCoins((all) => [...all, ...bought.filter((p) => !isPast(p.date, snap.date))]); // Last month's money is not in this purse.
        }} />
      </Dock>
      {tour && <Tour role={snap.me.role} onClose={() => { location.hash = ""; }} />}
      {coins.map((coin, i) => (
        <Coin key={coin.id} coin={coin} delay={i * 180} from={clasp.current} to={baskets.current[coin.category]}
          onLand={() => setCoins((all) => all.filter((c) => c.id !== coin.id))} />
      ))}
    </>
  );
}

/** The one thing worth knowing now. If there are more, the button on the right shows the next. */
function Reminder({ title, text, href, onOpen, more }: { title: string; text: string; href?: string; onOpen?: () => void; more?: { at: number; of: number; next: () => void } }) {
  const words = <><strong>{title}</strong><span className="note">{text}</span></>;
  const arrow = <IconChevronRight size={20} stroke={1.75} aria-hidden />;
  return (
    <div className="reminder">
      {href ? <a href={href}><span>{words}</span>{!more && arrow}</a> : onOpen ? <button type="button" aria-expanded={false} onClick={onOpen}><span>{words}</span>{!more && arrow}</button> : <p><span>{words}</span></p>}
      {more && <button type="button" className="more-of" aria-label={`Reminder ${more.at} of ${more.of}. Show the next`} onClick={more.next}>{more.at} of {more.of}{arrow}</button>}
    </div>
  );
}

/** `still` is the picture on the welcome page, which leads nowhere. */
export function Basket({ category, spent, budget, allPaid, at, still }: { category: Category; spent: number; budget: number; /** Every bill in it is paid. */ allPaid?: boolean; at?: (el: HTMLElement | null) => void; still?: boolean }) {
  const Box = still ? "div" : "a";
  const over = spent > budget;
  const { amount, words } = basketText(spent, budget, allPaid);
  const shown = useGlide(amount);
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
      {words === "all paid" ? <><strong>All paid</strong><span className="note">this month</span></> : <><strong>{rupees(shown)}</strong><span className="note">{words}</span></>}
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
