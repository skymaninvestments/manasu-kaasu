import { describe, expect, it } from "vitest";
import { badDates, byMonth, monthsIn, periodName, periodOf, purchasesBetween, step } from "../lib/period";
import { sum } from "../lib/money";
import { reportOf } from "../lib/report";
import { sampleStore } from "../lib/sample";
import type { Purchase } from "../lib/store";
import { zero } from "../lib/money";

const span = (p: { from: string; to: string }) => `${p.from} ${p.to}`;
const bought = (date: string, amount = 10): Purchase => ({ id: date, userId: "h", label: "Thing", amount, category: "food", feeling: null, date, billId: null, lenderId: null, nextStatement: false, accountId: null });

describe("the time a report covers", () => {
  it("starts the financial year in April", () => {
    expect(span(periodOf("year", "2026-12-28"))).toBe("2026-04-01 2027-03-31");
    expect(span(periodOf("year", "2027-03-31"))).toBe("2026-04-01 2027-03-31");
    expect(span(periodOf("year", "2027-04-01"))).toBe("2027-04-01 2028-03-31");
  });
  it("finds the quarter and the month, with the right last day", () => {
    expect(span(periodOf("quarter", "2026-12-28"))).toBe("2026-10-01 2026-12-31");
    expect(span(periodOf("quarter", "2028-02-10"))).toBe("2028-01-01 2028-03-31");
    expect(span(periodOf("month", "2028-02-10"))).toBe("2028-02-01 2028-02-29");
    expect(span(periodOf("dates", "2026-12-28"))).toBe("2026-12-01 2026-12-28");
  });
  it("steps back and forward over a new year", () => {
    expect(span(step(periodOf("month", "2027-01-15"), -1))).toBe("2026-12-01 2026-12-31");
    expect(span(step(periodOf("quarter", "2026-11-02"), 1))).toBe("2027-01-01 2027-03-31");
    expect(span(step(periodOf("year", "2026-12-28"), -1))).toBe("2025-04-01 2026-03-31");
  });
  it("names each one plainly", () => {
    expect(["month", "quarter", "year", "dates"].map((s) => periodName(periodOf(s as "month", "2026-12-28")))).toEqual(["December 2026", "Oct to Dec 2026", "FY 2026–27", "1 Dec to 28 Dec 2026"]);
    expect(periodName({ span: "dates", from: "2026-12-05", to: "2027-01-02" })).toBe("5 Dec 2026 to 2 Jan 2027");
    expect(periodName({ span: "dates", from: "2026-12-05", to: "2026-12-05" })).toBe("5 Dec 2026");
  });
  it("refuses dates that make no sense", () => {
    expect(badDates("", "2026-12-05", "2026-12-28")).toMatch("both");
    expect(badDates("2026-12-06", "2026-12-05", "2026-12-28")).toMatch("before");
    expect(badDates("2027-01-06", "2027-01-07", "2026-12-28")).toMatch("yet");
    expect(badDates("2026-12-05", "2026-12-05", "2026-12-28")).toBeNull();
  });
});

describe("purchases between two dates", () => {
  const all = ["2026-10-31", "2026-11-01", "2026-11-30", "2026-12-28"].map((d) => bought(d));
  const asked: string[] = [];
  const monthOf = async (m: string) => { asked.push(m); return all.filter((p) => p.date.startsWith(m.slice(0, 7))).reverse(); };
  it("counts both end dates and asks only for months that can have something", async () => {
    expect((await purchasesBetween(monthOf, "2026-10-31", "2026-04-01", "2027-03-31", "2026-12-28")).map((p) => p.date)).toEqual(["2026-12-28", "2026-11-30", "2026-11-01", "2026-10-31"]);
    expect([...asked].sort()).toEqual(["2026-10-01", "2026-11-01", "2026-12-01"]);
    expect((await purchasesBetween(monthOf, "2026-10-31", "2026-11-01", "2026-11-30", "2026-12-28")).map((p) => p.date)).toEqual(["2026-11-30", "2026-11-01"]);
    expect(await purchasesBetween(monthOf, null, "2026-11-01", "2026-11-30", "2026-12-28")).toEqual([]);
    expect(await purchasesBetween(monthOf, "2026-10-31", "2025-04-01", "2026-03-31", "2026-12-28")).toEqual([]);
  });
  it("adds up month by month, with an empty month at zero", () => {
    expect(byMonth([bought("2026-10-02"), bought("2026-12-01", 0.1), bought("2026-12-09", 0.2)], "2026-10-02", "2026-12-28")).toEqual([
      { month: "2026-10-01", spent: 10 }, { month: "2026-11-01", spent: 0 }, { month: "2026-12-01", spent: 0.3 }]);
    expect(monthsIn("2026-12-31", "2027-01-01")).toEqual(["2026-12-01", "2027-01-01"]);
  });
  it("adds to the same total as the months in it, for the sample family", async () => {
    const store = sampleStore();
    const snap = (await store.load())!;
    const got = await store.between("2000-01-01", snap.date);
    const months = byMonth(got.purchases, got.first!, snap.date);
    expect(months).toHaveLength(3);
    const one = await store.report(months[1].month);
    expect(months[1].spent).toBe(sum(one.purchases.map((p) => p.amount)));
    const report = reportOf({ ...got, before: [], limits: zero() }, snap.me, "2000-01-01", snap.date);
    expect(report.total).toBe(sum(months.map((m) => m.spent)));
    expect(report.change).toBeNull();
    store.viewAs!("sample-member");
    expect((await store.between("2000-01-01", snap.date)).purchases.every((p) => p.userId === "sample-member")).toBe(true);
  });
});
