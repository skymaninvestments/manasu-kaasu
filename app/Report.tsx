import { IconArrowLeft, IconChevronLeft, IconChevronRight, IconDownload, IconFileText, IconLock, IconTable, IconX } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { CATEGORY_NAMES } from "@/lib/items";
import { dayMonth, fullness, monthName, monthStart, rupees, sum, zero } from "@/lib/money";
import { badDates, byMonth, type Period, periodName, periodOf, SPAN_NAMES, SPANS, step } from "@/lib/period";
import { csvOf, monthBefore, type MonthData, reportOf } from "@/lib/report";
import type { Purchase, Snapshot, Store } from "@/lib/store";
import { hush } from "@/lib/voice";
import { BasketIcon, MoodIcon } from "./icons";
import { Listen } from "./Listen";

const longDay = (weekday: number) => new Date(Date.UTC(2023, 0, 1 + weekday)).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" });
const shortDay = (date: string) => `${longDay(new Date(`${date}T00:00:00Z`).getUTCDay()).slice(0, 3)} ${dayMonth(date)}`;
/** iPhones and iPads have no "Save as PDF". Their print screen has a Share button instead. */
const apple = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);
/** Rounded for reading only. */
const share = (part: number, whole: number) => (part > 0 && part / whole < 0.01 ? "Less than 1%" : `${Math.round((part / whole) * 100)}% of the total`);
const openSheet = (el: HTMLDialogElement | null) => { if (el && !el.open) { el.showModal(); el.focus(); } };

export function Report({ snap, store }: { snap: Snapshot; store: Store }) {
  const thisMonth = monthStart(snap.date);
  // In its first three days a month has little to show, so the one that just ended opens instead.
  const early = Number(snap.date.slice(8)) <= 3;
  const [period, setPeriod] = useState<Period>(() => periodOf("month", early ? monthBefore(snap.date) : snap.date));
  const { span, from, to } = period;
  const monthly = span === "month";
  const wrong = span === "dates" ? badDates(from, to, snap.date) : null;
  const key = `${span}/${from}/${to}`;
  const [got, setGot] = useState<{ key: string; data: MonthData } | null>(null);
  const [problem, setProblem] = useState("");
  const [again, setAgain] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [moods, setMoods] = useState(false);

  useEffect(() => {
    let stale = false;
    setProblem("");
    if (wrong) return;
    // Older plans are not kept, so a longer report has no budget to compare with.
    const load = monthly ? store.report(from) : store.between(from, to).then((d): MonthData => ({ ...d, before: [], limits: zero() }));
    load.then((data) => {
      if (stale) return;
      if (monthly && from < thisMonth && (!data.first || data.first >= thisMonth)) setPeriod(periodOf("month", thisMonth)); // A family that has only just begun.
      else setGot({ key, data });
    }).catch((e) => { if (!stale) setProblem(e instanceof Error ? e.message : "This report could not be opened."); });
    return () => { stale = true; };
    // `snap` changes whenever anyone in the family saves something.
  }, [store, key, monthly, wrong, from, to, thisMonth, snap, again]);

  const name = periodName(period);
  // Phones and computers name the PDF after the page. An iPhone reads it late, so it stays while this screen is open.
  useEffect(() => {
    const before = document.title;
    document.title = `Ask My Wallet ${name}`;
    return () => { document.title = before; };
  }, [name]);
  const data = got?.key === key && !wrong ? got.data : null;
  const first = got?.data.first ?? null;
  const report = data && reportOf(data, snap.me, from, snap.date);
  const soFar = to >= snap.date && span !== "dates";
  const months = data && !monthly ? byMonth(data.purchases, first && first > from ? first : from, to < snap.date ? to : snap.date) : [];
  const most = Math.max(...months.map((m) => m.spent), 0);
  const member = snap.me.role === "member";
  const who = (p: Purchase) => snap.members.find((m) => m.id === p.userId)?.name ?? "";
  const paidWith = (p: Purchase) => (snap.lenders.find((l) => l.id === p.lenderId) ?? snap.accounts.find((a) => a.id === p.accountId))?.name ?? "Cash";
  const last = monthName(monthBefore(from));
  const than = report?.soFar ? `by this day in ${last}` : `in ${last}`;
  const differs = (n: number) => (n === 0 ? `The same as ${than}` : `${rupees(Math.abs(n))} ${n > 0 ? "more" : "less"} than ${than}`);

  function printIt() {
    hush();
    flushSync(() => setSheet(false)); // The sheet must be gone before the page is drawn on paper.
    window.print();
  }
  function saveSheet() {
    const url = URL.createObjectURL(new Blob([csvOf(data!.purchases, { who, paidWith: member ? null : paidWith }, snap.me.id, moods)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `ask-my-wallet-${monthly ? from.slice(0, 7) : `${from}-to-${to}`}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 600_000); // An iPhone asks first, and people may take their time.
    setSheet(false);
  }

  return (
    <div className={`report${moods ? " with-moods" : ""}`}>
      <header className="bar no-print">
        <a className="round" href="#" aria-label="Back to home"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>Your reports</h1>
        <button type="button" className="round" aria-label={`Download ${name}`} disabled={!data?.purchases.length} onClick={() => setSheet(true)}><IconDownload size={22} stroke={1.75} aria-hidden /></button>
      </header>
      <div className="spans no-print" role="group" aria-label="How long">
        {SPANS.map((s) => <button key={s} type="button" aria-pressed={s === span} onClick={() => setPeriod(periodOf(s, snap.date))}>{SPAN_NAMES[s]}</button>)}
      </div>
      {span === "dates" && (
        <div className="from-to no-print">
          <label>From<input type="date" className={from ? "" : "empty"} max={snap.date} value={from} onChange={(e) => setPeriod({ ...period, from: e.target.value })} /></label>
          <label>To<input type="date" className={to ? "" : "empty"} max={snap.date} value={to} onChange={(e) => setPeriod({ ...period, to: e.target.value })} /></label>
        </div>
      )}
      <div className="months no-print">
        {span !== "dates" && <button type="button" className="round" aria-label={`The ${span} before`} disabled={!first || first >= from} onClick={() => setPeriod(step(period, -1))}><IconChevronLeft size={22} stroke={1.75} aria-hidden /></button>}
        {wrong ? <p className="note" role="status">{wrong}</p> : <h2 aria-live="polite">{name}{span === "year" && <span className="note block">April to March</span>}</h2>}
        {span !== "dates" && <button type="button" className="round" aria-label={`The next ${span}`} disabled={to >= snap.date} onClick={() => setPeriod(step(period, 1))}><IconChevronRight size={22} stroke={1.75} aria-hidden /></button>}
      </div>
      <div className="print-only">
        <h1>{name}</h1>
        <p>{member ? `${snap.me.name}'s own spending` : snap.family.name} · from Ask My Wallet, {dayMonth(snap.date)} {snap.date.slice(0, 4)}</p>
      </div>

      {problem ? <><p className="problem" role="alert">{problem}</p><button type="button" onClick={() => setAgain((n) => n + 1)}>Try again</button></>
        : wrong ? null
        : !report || !data ? <p role="status">Adding it up…</p>
        : data.purchases.length === 0 ? <p className="card">Nothing was spent in {name}.</p>
        : (
          <>
            <section className="hero">
              <span>{member ? "You spent" : "The family spent"}{soFar && " so far"}</span>
              <strong>{rupees(report.total)}</strong>
              <span>
                {report.budget ? report.total > report.budget ? `${rupees(sum([report.total, -report.budget]))} over the ${rupees(report.budget)} budget` : `${rupees(sum([report.budget, -report.total]))} left of the ${rupees(report.budget)} budget` : `on ${data.purchases.length} ${data.purchases.length === 1 ? "purchase" : "purchases"}`}
              </span>
              {report.change !== null && <span>{differs(report.change)}</span>}
              {report.byCard > 0 && <span>{rupees(report.byCard)} of it was paid by card</span>}
            </section>
            {monthly && <div className="no-print"><Listen say={report.say} /></div>}

            {months.length > 1 && (
              <section className="card stack">
                <h2>Month by month</h2>
                {months.map((m) => (
                  <div key={m.month} className="by-month">
                    <div className="went-top"><span>{monthName(m.month)} {m.month.slice(0, 4)}</span><strong>{rupees(m.spent)}</strong></div>
                    <div className="went-bar"><span style={{ width: `${fullness(m.spent, most) * 100}%` }} /></div>
                  </div>
                ))}
              </section>
            )}

            <section className="card stack">
              <h2>Where it went</h2>
              {report.baskets.filter((b) => b.spent > 0 || b.change || (!member && b.limit > 0)).map((b) => {
                const left = sum([b.limit, -b.spent]);
                return (
                  <div key={b.category} className={`went c-${b.category}`}>
                    <span className="chip"><BasketIcon of={b.category} size={20} /></span>
                    <div>
                      <div className="went-top"><span>{CATEGORY_NAMES[b.category]}</span><strong>{rupees(b.spent)}</strong></div>
                      <div className="went-bar"><span style={{ width: `${fullness(b.spent, member || !monthly ? report.total : b.limit) * 100}%` }} /></div>
                      <span className="note block">
                        {[!monthly && share(b.spent, report.total), monthly && !member && (left < 0 ? `${rupees(-left)} over` : left === 0 ? "All of it used" : `${rupees(left)} left`), b.change !== null && (b.change === 0 ? "same as before" : `${rupees(Math.abs(b.change))} ${b.change > 0 ? "more" : "less"}`)].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                  </div>
                );
              })}
              {!monthly ? null : report.change === null ? <p className="note">From your second month, you&apos;ll also see what went up or down.</p> : <p className="note">More or less is compared with what was spent {than}.</p>}
              {monthly && !member && !report.soFar && <p className="note">What&apos;s left or over uses the budgets in your plan today.</p>}
            </section>

            <section className="card stack moods">
              <div className="bar"><h2>Money and mood</h2><span className="tag only-you no-print"><IconLock size={14} stroke={2} aria-hidden />Only you see this</span></div>
              {report.moods.length === 0 && <p className="note">Say how you felt when you add a purchase, like “coffee 40, I&apos;m tired”, and it shows up here.</p>}
              {report.moods.map((m) => (
                <div key={m.feeling} className="felt">
                  <MoodIcon of={m.feeling} size={26} />
                  <span><span className="cap">{m.feeling}</span><span className="note block">{m.count} {m.count === 1 ? "purchase" : "purchases"}{m.mostly && `, ${m.count === 1 ? "" : "mostly "}${CATEGORY_NAMES[m.mostly]}`}</span></span>
                  <strong>{rupees(m.amount)}</strong>
                </div>
              ))}
            </section>

            {report.biggest.length > 0 && (
              <section className="card stack">
                <h2>Biggest, apart from bills</h2>
                {report.biggest.map((p) => (
                  <div key={p.id} className="felt">
                    <span>{p.label || CATEGORY_NAMES[p.category]}<span className="note block">{[shortDay(p.date), !member && who(p)].filter(Boolean).join(" · ")}</span></span>
                    <strong>{rupees(p.amount)}</strong>
                  </div>
                ))}
                {report.topDay && <p className="note add">Most was spent on {longDay(report.topDay.weekday)}s: {rupees(report.topDay.amount)}</p>}
              </section>
            )}

            <section className="print-only">
              <h2>Every purchase</h2>
              <table>
                <thead><tr><th>Date</th><th>What</th><th>Basket</th>{!member && <th>Who</th>}{moods && <th>My mood</th>}<th>Amount</th></tr></thead>
                <tbody>
                  {[...data.purchases].reverse().map((p) => (
                    <tr key={p.id}><td>{dayMonth(p.date)}{from.slice(0, 4) !== to.slice(0, 4) && ` ${p.date.slice(0, 4)}`}</td><td>{p.label}</td><td>{CATEGORY_NAMES[p.category]}</td>{!member && <td>{who(p)}</td>}{moods && <td>{p.feeling}</td>}<td>{rupees(p.amount)}</td></tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}

      {sheet && (
        <dialog className="sheet" tabIndex={-1} ref={openSheet} aria-labelledby="download-title" onClose={() => setSheet(false)}>
          <div className="bar">
            <h2 id="download-title">Download {name}</h2>
            <button type="button" className="round" aria-label="Close" onClick={() => setSheet(false)}><IconX size={20} stroke={1.75} aria-hidden /></button>
          </div>
          <div className="stack save-as">
            <button type="button" className="card" onClick={printIt}><span className="round"><IconFileText size={22} stroke={1.75} aria-hidden /></span><span>PDF report<span className="note block">{apple() ? "Then tap Share to save or send it" : "Print it, or choose “Save as PDF”"}</span></span></button>
            <button type="button" className="card" onClick={saveSheet}><span className="round"><IconTable size={22} stroke={1.75} aria-hidden /></span><span>Spreadsheet<span className="note block">Every purchase in a row</span></span></button>
            <label className="check"><input type="checkbox" checked={moods} onChange={(e) => setMoods(e.target.checked)} />Add my moods</label>
            <p className="note">Your moods are left out unless you add them.</p>
          </div>
        </dialog>
      )}
    </div>
  );
}
