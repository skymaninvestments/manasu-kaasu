import { type RefObject, useEffect, useRef } from "react";
import { type Month, rupees } from "@/lib/money";
import { calm, useGlide } from "./useGlide";

const WORDS = { on_track: "On track", too_fast: "Spending too fast", unplanned: "No plan yet" };
const SHAPE = "M58 50 C20 70 8 122 26 150 Q36 168 62 168 H168 Q194 168 204 150 C222 122 210 70 172 50";

type Props = { month: Omit<Month, "basketLeft">; budget: number; canPlan: boolean; clasp: RefObject<SVGGElement | null>; /** What is still set aside this month, out of the goal. */ saving?: { goal: number; kept: number }; /** The picture on the welcome page, which leads nowhere. */ still?: boolean };

export function Purse({ month, budget, canPlan, clasp, saving, still }: Props) {
  const { left, status, safePerDay } = month;
  const over = status === "overspent";
  const shown = useGlide(left);
  const box = useRef<HTMLDivElement>(null);
  const was = useRef(over);
  useEffect(() => {
    if (over && !was.current && !calm()) box.current?.animate([0, -6, 6, -4, 4, 0].map((x) => ({ transform: `translateX(${x}px)` })), 500);
    was.current = over;
  }, [over]);
  const full = over || budget <= 0 ? 0 : Math.min(1, Math.max(0.06, left / budget));
  return (
    <section className="purse-wrap" aria-label="Money left this month">
      <div className={`purse${over ? " torn" : ""}`} ref={box}>
        <svg viewBox="0 0 230 176" aria-hidden="true">
          <defs><clipPath id="purse-shape"><path d={`${SHAPE} Z`} /></clipPath></defs>
          <g clipPath="url(#purse-shape)">
            <rect width="230" height="176" fill="#dcf3e1" />
            <rect className="purse-level" y="48" width="230" height="130" fill="#8fd9a2" style={{ transform: `translateY(${130 * (1 - full)}px)` }} />
          </g>
          <path d={SHAPE} fill="none" stroke="#071a35" strokeWidth="3" strokeLinecap="round" />
          <g ref={clasp} stroke="#071a35" strokeWidth="2">
            <rect x="50" y="38" width="130" height="16" rx="8" fill="#071a35" />
            <circle cx="106" cy="27" r="10" fill="#00a32a" /><circle cx="124" cy="27" r="10" fill="#00a32a" />
          </g>
          <g className="tear" fill="none" stroke="#b4553f" strokeWidth="4" strokeLinecap="round">
            {["M186 92 Q176 108 188 122 Q196 136 184 152", "M174 104 Q184 108 194 104", "M176 122 Q188 126 200 120", "M176 140 Q186 144 196 138"].map((d) => <path key={d} pathLength={1} d={d} />)}
          </g>
        </svg>
        <div className="purse-text">
          <span>Money left</span>
          <strong>{rupees(shown)}</strong>
          <span>{status === "unplanned" ? "" : over ? "this month" : `${rupees(safePerDay)} a day is safe`}</span>
        </div>
      </div>
      {status === "unplanned" && canPlan
        ? <a className="status unplanned" href="#plan">Plan your month</a>
        : <p className={`status ${status}`} role="status">{over ? `Overspent by ${rupees(-left)}` : WORDS[status as keyof typeof WORDS]}</p>}
      {!still && <> <a className="status month-link" href="#report">Your month</a></>}
      {saving && saving.goal > 0 && <> <a className="status saving" href="#plan">Saving {rupees(saving.kept)}{saving.kept < saving.goal && ` of ${rupees(saving.goal)}`}</a></>}
    </section>
  );
}
