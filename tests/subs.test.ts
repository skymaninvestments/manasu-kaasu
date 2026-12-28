import { describe, expect, it } from "vitest";
import { sampleStore } from "../lib/sample";
import { alreadyIn, costOf, dateFrom, nextOn, nudgesOf, readHeardSubs, readSub, renewalsIn, type Sub } from "../lib/subs";

const sub = (x: Partial<Sub> = {}): Sub => ({ id: "s", name: "Netflix", amount: 649, every: "month", firstOn: "2026-12-28", settledOn: null, checkedOn: null, stopping: false, usedBy: null, category: "fun", lenderId: null, accountId: null, ...x });
const kinds = (s: Sub, date: string) => nudgesOf([s], date).map((n) => `${n.kind} ${n.on}`);

describe("renewal dates", () => {
  it("keeps the 31st through short months, and crosses the year", () => {
    const s = sub({ firstOn: "2026-10-31" });
    expect([null, "2026-10-31", "2026-11-30", "2026-12-31", "2027-01-31", "2027-02-28"].map((settledOn) => nextOn({ ...s, settledOn })))
      .toEqual(["2026-10-31", "2026-11-30", "2026-12-31", "2027-01-31", "2027-02-28", "2027-03-31"]);
    expect(nextOn(sub({ every: "quarter", firstOn: "2026-11-30", settledOn: "2026-11-30" }))).toBe("2027-02-28");
    expect(nextOn(sub({ every: "year", firstOn: "2028-02-29", settledOn: "2028-02-29" }))).toBe("2029-02-28");
  });
  it("finds the next date that fits what was said, or asks", () => {
    const on = (every: Sub["every"], day: number | null, month: number | null = null) => dateFrom({ every, day, month }, "2026-12-25");
    expect([on("month", 12), on("month", 25), on("month", 31), on("year", 5, 3), on("year", 28, 12), on("quarter", 10, 11)]).toEqual(["2027-01-12", "2026-12-25", "2026-12-31", "2027-03-05", "2026-12-28", "2027-02-10"]);
    expect([on("month", null), on("year", 5), on("quarter", 5)]).toEqual(["", "", ""]);
  });
});

describe("the renewal calendar", () => {
  const days = (s: Sub, ...months: string[]) => months.map((m) => renewalsIn([s], `${m}-01`).map((r) => r.on + (r.done ? " done" : "")).join());
  it("puts each renewal in its month, and none before the first", () => {
    expect(days(sub({ firstOn: "2026-12-31", settledOn: "2026-12-31" }), "2026-11", "2026-12", "2027-01", "2027-02")).toEqual(["", "2026-12-31 done", "2027-01-31", "2027-02-28"]);
    expect(days(sub({ firstOn: "2026-11-30", every: "quarter" }), "2026-12", "2027-02", "2027-05")).toEqual(["", "2027-02-28", "2027-05-30"]);
    expect(days(sub({ firstOn: "2026-03-12", every: "year" }), "2026-12", "2027-03", "2028-03")).toEqual(["", "2027-03-12", "2028-03-12"]);
  });
  it("adds up to the yearly cost over any 12 months", () => {
    const subs = [sub(), sub({ amount: 299, every: "quarter", firstOn: "2026-11-30" }), sub({ amount: 1499, every: "year", firstOn: "2026-03-12" })];
    const months = Array.from({ length: 12 }, (_, i) => `${i < 1 ? 2026 : 2027}-${String(((i + 11) % 12) + 1).padStart(2, "0")}-01`);
    expect(months.flatMap((m) => renewalsIn(subs, m)).reduce((n, r) => n + r.sub.amount, 0)).toBe(costOf(subs).year);
  });
});

describe("what subscriptions cost", () => {
  it("adds monthly, 3-monthly and yearly ones exactly", () => {
    expect(costOf([sub(), sub({ amount: 299.1, every: "quarter" }), sub({ amount: 1499, every: "year" })])).toEqual({ year: 7788 + 1196.4 + 1499, month: 874 });
    expect(costOf([])).toEqual({ year: 0, month: 0 });
  });
});

describe("what to ask", () => {
  it("asks 3 days ahead, or a week for a yearly one, and once per renewal", () => {
    expect([kinds(sub(), "2026-12-24"), kinds(sub(), "2026-12-25"), kinds(sub({ checkedOn: "2026-12-28" }), "2026-12-27")]).toEqual([[], ["check 2026-12-28"], []]);
    expect([kinds(sub({ every: "year" }), "2026-12-20"), kinds(sub({ every: "year" }), "2026-12-21")]).toEqual([[], ["check 2026-12-28"]]);
    expect(kinds(sub({ checkedOn: "2026-12-28", settledOn: "2026-12-28" }), "2027-01-26")).toEqual(["check 2027-01-28"]);
  });
  it("asks about money from the day it is due, and keeps reminding until it is cancelled", () => {
    expect([kinds(sub(), "2026-12-28"), kinds(sub({ settledOn: "2026-12-28" }), "2026-12-28")]).toEqual([["due 2026-12-28"], []]);
    expect([kinds(sub({ stopping: true, checkedOn: "2026-12-28" }), "2026-12-26"), kinds(sub({ stopping: true }), "2026-12-29")]).toEqual([["cancel 2026-12-28"], ["due 2026-12-28"]]);
  });
  it("notices when the same payment was already spoken", () => {
    const p = (label: string, amount = 649, date = "2026-12-28") => alreadyIn(sub(), "2026-12-28", [{ label, amount, date }]);
    expect([p("Netflix subscription"), p("netflix", 649, "2026-12-20"), p("Netflix", 199), p("Netflix", 649, "2026-12-01"), p("Movie"), p("")]).toEqual([true, true, false, false, false, false]);
  });
});

describe("reading a subscription", () => {
  it("says what is missing and refuses long numbers", () => {
    const r = (x: Partial<{ name: string; amount: string; on: string }>, keep?: string) => readSub({ name: "Netflix", amount: "649", on: "2026-12-28", ...x }, "2026-12-25", keep);
    expect(r({ amount: "1,499" })).toEqual({ name: "Netflix", amount: 1499, on: "2026-12-28" });
    expect([r({ name: " " }), r({ name: "4111 1111 1111" }), r({ amount: "0" }), r({ on: "" }), r({ on: "2026-12-24" })].every((x) => typeof x === "string")).toBe(true);
    expect(r({ on: "2026-12-24" }, "2026-12-24")).toHaveProperty("on", "2026-12-24");
  });
  it("keeps only usable parts of the AI's reply", () => {
    expect(readHeardSubs({ items: [{ name: " Netflix ", amount: 649, every: "month", day: 12, month: 0 }, { name: 5, amount: -1, every: "week", day: 40, month: 2.5 }, null] }))
      .toEqual([{ name: "Netflix", amount: 649, every: "month", day: 12, month: null }, { name: "", amount: null, every: "month", day: null, month: null }]);
    expect(() => readHeardSubs({})).toThrow();
  });
});

describe("the sample family's subscriptions", () => {
  it("adds a renewal to spending once, and hides them all from a Member", async () => {
    const store = sampleStore();
    const before = (await store.load())!;
    const s = before.subs[0], on = nextOn(s);
    await store.settleSub(s.id, on, "p1");
    await store.settleSub(s.id, on, "p2");
    const after = (await store.load())!;
    expect(after.spent.fun - before.spent.fun).toBe(s.amount);
    expect(nextOn(after.subs[0]) > on).toBe(true);
    store.viewAs!(before.members[2].id);
    expect((await store.load())!.subs).toEqual([]);
  });
});
