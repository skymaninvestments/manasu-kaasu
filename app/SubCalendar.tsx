import { IconArrowLeft } from "@tabler/icons-react";
import { useEffect, useRef } from "react";
import { dayMonth, daysInMonth, monthStart, nextMonth, rupees, sum } from "@/lib/money";
import { costOf, type Renewal, renewalsIn, type Sub } from "@/lib/subs";
import { calm, useGlide } from "./useGlide";
import "./calendar.css";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export const monthName = (month: string) => new Intl.DateTimeFormat("en-IN", { month: "long", timeZone: "UTC" }).format(Date.parse(month));
/** A letter stands in for the company's logo, which isn't ours to use. */
export const letterOf = (name: string) => [...name.trim()][0]?.toUpperCase() ?? "?";
export const beadOf = (s: Sub, all: Sub[]) => `b-${all.findIndex((x) => x.id === s.id) % 6}`;
const weekday = (date: string) => new Date(Date.parse(date)).getUTCDay();

/** A year of renewals, one month at a time. Tapping one opens it in the list below. */
export function SubCalendar({ subs, date, month, onMonth, onPick }: { subs: Sub[]; date: string; month: string; onMonth: (month: string) => void; onPick: (id: string) => void }) {
  const now = monthStart(date);
  const months = [now];
  while (months.length < 12) months.push(nextMonth(months[months.length - 1]));
  const renewals = renewalsIn(subs, month);
  const shown = useGlide(sum(renewals.map((r) => r.sub.amount)));
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = strip.current, at = row?.querySelector<HTMLElement>("[aria-pressed='true']");
    if (row && at) row.scrollTo({ left: at.offsetLeft - row.offsetLeft, behavior: calm() ? "auto" : "smooth" });
  }, [month]);

  const byDay = new Map<number, Renewal[]>();
  for (const r of renewals) { const d = Number(r.on.slice(8)); byDay.set(d, [...(byDay.get(d) ?? []), r]); }
  const year = costOf(subs).year;
  return (
    <section className="card calendar" aria-label="Renewal calendar">
      <div className="month-strip" ref={strip} role="group" aria-label="Month">
        {months.map((m) => <button key={m} type="button" aria-pressed={m === month} onClick={() => onMonth(m)}>{monthName(m)}{m.slice(0, 4) !== now.slice(0, 4) && <sup>{m.slice(0, 4)}</sup>}</button>)}
      </div>
      <div className="total-row">
        <p className="goes-out" role="status"><strong>{rupees(shown)}</strong> {renewals.length === 0 ? "Nothing renews" : renewals.length === 1 ? "in 1 renewal" : `in ${renewals.length} renewals`}</p>
        {month !== now && <button type="button" className="quiet" onClick={() => onMonth(now)}><IconArrowLeft size={18} stroke={2} aria-hidden /> This month</button>}
      </div>
      <div className="week-names" aria-hidden="true">{DAYS.map((d) => <span key={d}>{d[0]}</span>)}</div>
      <ol className="day-grid" key={month}>
        {Array.from({ length: daysInMonth(month) }, (_, i) => {
          const day = i + 1, on = `${month.slice(0, 8)}${String(day).padStart(2, "0")}`, here = byDay.get(day);
          const first = here?.[0];
          return (
            <li key={day} style={day === 1 ? { gridColumnStart: weekday(month) + 1 } : undefined} className={on === date ? "today" : undefined} aria-current={on === date ? "date" : undefined} aria-hidden={first ? undefined : true}>
              {first ? (
                <button type="button" onClick={() => onPick(first.sub.id)} aria-label={`${dayMonth(on)}: ${here!.map((r) => `${r.sub.name} ${rupees(r.sub.amount)}`).join(", ")}`}>
                  <span className={`bead ${beadOf(first.sub, subs)}${first.done ? " done" : ""}${first.sub.stopping ? " stopping" : ""}`}>{letterOf(first.sub.name)}{here!.length > 1 && <small>+{here!.length - 1}</small>}</span>
                  <span className="day">{day}</span>
                </button>
              ) : <><span className="dot" /><span className="day">{day}</span></>}
            </li>
          );
        })}
      </ol>
      <p className="note">{subs.length === 1 ? "It costs" : `All ${subs.length} cost`} {rupees(year)} a year.</p>
    </section>
  );
}
