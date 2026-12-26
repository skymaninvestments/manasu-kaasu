import { IconArrowLeft, IconChevronLeft, IconChevronRight, IconDownload, IconFileText, IconLock, IconTable, IconX } from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { CATEGORY_NAMES } from "@/lib/items";
import { dayMonth, fullness, monthName, monthStart, nextMonth, rupees, sum } from "@/lib/money";
import { csvOf, monthBefore, type MonthData, reportOf } from "@/lib/report";
import type { Purchase, Snapshot, Store } from "@/lib/store";
import { hush } from "@/lib/voice";
import { BasketIcon, MoodIcon } from "./icons";
import { Listen } from "./Listen";

const longDay = (weekday: number) => new Date(Date.UTC(2023, 0, 1 + weekday)).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" });
const shortDay = (date: string) => `${longDay(new Date(`${date}T00:00:00Z`).getUTCDay()).slice(0, 3)} ${dayMonth(date)}`;
/** iPhones and iPads have no "Save as PDF". Their print screen has a Share button instead. */
const apple = () => /iPhone|iPad/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);
const openSheet = (el: HTMLDialogElement | null) => { if (el && !el.open) { el.showModal(); el.focus(); } };

export function Report({ snap, store }: { snap: Snapshot; store: Store }) {
  const thisMonth = monthStart(snap.date);
  // In its first three days a month has little to show, so the one that just ended opens instead.
  const early = Number(snap.date.slice(8)) <= 3;
  const [month, setMonth] = useState(early ? monthBefore(snap.date) : thisMonth);
  const [got, setGot] = useState<{ month: string; data: MonthData } | null>(null);
  const [problem, setProblem] = useState("");
  const [again, setAgain] = useState(0);
  const [sheet, setSheet] = useState(false);
  const [moods, setMoods] = useState(false);

  useEffect(() => {
    let stale = false;
    setProblem("");
    store.report(month).then((data) => {
      if (stale) return;
      if (month < thisMonth && (!data.first || data.first >= thisMonth)) setMonth(thisMonth); // A family that has only just begun.
      else setGot({ month, data });
    }).catch((e) => { if (!stale) setProblem(e instanceof Error ? e.message : "This month could not be opened."); });
    return () => { stale = true; };
    // `snap` changes whenever anyone in the family saves something.
  }, [store, month, thisMonth, snap, again]);

  const name = `${monthName(month)} ${month.slice(0, 4)}`;
  // Phones and computers name the PDF after the page. An iPhone reads it late, so it stays while this screen is open.
  useEffect(() => {
    const before = document.title;
    document.title = `Ask My Wallet ${name}`;
    return () => { document.title = before; };
  }, [name]);
  const data = got?.month === month ? got.data : null;
  const first = got?.data.first ?? null;
  const report = data && reportOf(data, snap.me, month, snap.date);
  const member = snap.me.role === "member";
  const who = (p: Purchase) => snap.members.find((m) => m.id === p.userId)?.name ?? "";
  const paidWith = (p: Purchase) => (snap.lenders.find((l) => l.id === p.lenderId) ?? snap.accounts.find((a) => a.id === p.accountId))?.name ?? "Cash";
  const last = monthName(monthBefore(month));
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
    link.download = `ask-my-wallet-${month.slice(0, 7)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 600_000); // An iPhone asks first, and people may take their time.
    setSheet(false);
  }

  return (
    <div className={`report${moods ? " with-moods" : ""}`}>
      <header className="bar no-print">
        <a className="round" href="#" aria-label="Back to home"><IconArrowLeft size={24} stroke={1.75} aria-hidden /></a>
        <h1>Your month</h1>
        <button type="button" className="round" aria-label={`Download ${name}`} disabled={!data?.purchases.length} onClick={() => setSheet(true)}><IconDownload size={22} stroke={1.75} aria-hidden /></button>
      </header>
      <div className="months no-print">
        <button type="button" className="round" aria-label="The month before" disabled={!first || first >= month} onClick={() => setMonth(monthBefore(month))}><IconChevronLeft size={22} stroke={1.75} aria-hidden /></button>
        <h2 aria-live="polite">{name}</h2>
        <button type="button" className="round" aria-label="The next month" disabled={month >= thisMonth} onClick={() => setMonth(nextMonth(month))}><IconChevronRight size={22} stroke={1.75} aria-hidden /></button>
      </div>
      <div className="print-only">
        <h1>{name}</h1>
        <p>{member ? `${snap.me.name}'s own spending` : snap.family.name} · from Ask My Wallet, {dayMonth(snap.date)} {snap.date.slice(0, 4)}</p>
      </div>

      {problem ? <><p className="problem" role="alert">{problem}</p><button type="button" onClick={() => setAgain((n) => n + 1)}>Try again</button></>
        : !report || !data ? <p role="status">Adding it up…</p>
        : data.purchases.length === 0 ? <p className="card">Nothing was spent in {name}.</p>
        : (
          <>
            <section className="hero">
              <span>{member ? "You spent" : "The family spent"}{report.soFar && " so far"}</span>
              <strong>{rupees(report.total)}</strong>
              <span>
                {report.budget ? report.total > report.budget ? `${rupees(sum([report.total, -report.budget]))} over the ${rupees(report.budget)} budget` : `${rupees(sum([report.budget, -report.total]))} left of the ${rupees(report.budget)} budget` : `on ${data.purchases.length} ${data.purchases.length === 1 ? "purchase" : "purchases"}`}
              </span>
              {report.change !== null && <span>{differs(report.change)}</span>}
              {report.byCard > 0 && <span>{rupees(report.byCard)} of it was paid by card</span>}
            </section>
            <div className="no-print"><Listen say={report.say} /></div>

            <section className="card stack">
              <h2>Where it went</h2>
              {report.baskets.filter((b) => b.spent > 0 || b.change || (!member && b.limit > 0)).map((b) => {
                const left = sum([b.limit, -b.spent]);
                return (
                  <div key={b.category} className={`went c-${b.category}`}>
                    <span className="chip"><BasketIcon of={b.category} size={20} /></span>
                    <div>
                      <div className="went-top"><span>{CATEGORY_NAMES[b.category]}</span><strong>{rupees(b.spent)}</strong></div>
                      <div className="went-bar"><span style={{ width: `${fullness(b.spent, member ? report.total : b.limit) * 100}%` }} /></div>
                      <span className="note block">
                        {[!member && (left < 0 ? `${rupees(-left)} over` : left === 0 ? "All of it used" : `${rupees(left)} left`), b.change !== null && (b.change === 0 ? "same as before" : `${rupees(Math.abs(b.change))} ${b.change > 0 ? "more" : "less"}`)].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                  </div>
                );
              })}
              {report.change === null ? <p className="note">From your second month, you&apos;ll also see what went up or down.</p> : <p className="note">More or less is compared with what was spent {than}.</p>}
              {!member && !report.soFar && <p className="note">What&apos;s left or over uses the budgets in your plan today.</p>}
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
                    <tr key={p.id}><td>{dayMonth(p.date)}</td><td>{p.label}</td><td>{CATEGORY_NAMES[p.category]}</td>{!member && <td>{who(p)}</td>}{moods && <td>{p.feeling}</td>}<td>{rupees(p.amount)}</td></tr>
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
