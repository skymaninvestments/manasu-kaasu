import { describe, expect, it } from "vitest";
import { billDate } from "../lib/bill";
import { monthStart, nextMonth } from "../lib/money";
import { blocker, type Row, saveRows } from "../lib/save";
import { sampleStore } from "../lib/sample";
import { type Payment, sortPayments } from "../lib/upi";
import { badDay, dayKind, earliest, monthAgo, pastText, spokenDay } from "../lib/when";

const row = (date?: string, kind: Row["item"]["kind"] = "purchase"): Row => ({ id: crypto.randomUUID(), item: { kind, label: "Petrol", amount: 500, category: "transport", feeling: null }, date });

describe("the day a sentence names", () => {
  it("knows yesterday in every language, across a new year", () => {
    for (const s of ["Petrol 500 yesterday", "Nethu petrol 500", "நேத்து பெட்ரோல் 500", "कल पेट्रोल 500 दिया", "kal petrol 500", "నిన్న పెట్రోల్ 500", "ನಿನ್ನೆ ಪೆಟ್ರೋಲ್ 500", "ഇന്നലെ പെട്രോൾ 500"])
      expect(spokenDay(s, "2027-01-01"), s).toBe("2026-12-31");
  });
  it("knows the day before, last month and a named day", () => {
    expect(spokenDay("Day before yesterday, petrol 500", "2027-01-02")).toBe("2026-12-31");
    expect(spokenDay("போன மாசம் மளிகை 2000", "2027-01-02")).toBe("2026-12-31");
    expect(spokenDay("last month groceries 2000", "2027-03-15")).toBe("2027-02-28");
    expect(spokenDay("Petrol 500 on 30th December", "2027-01-02")).toBe("2026-12-30");
    expect(spokenDay("Dec 28 petrol 500", "2027-01-02")).toBe("2026-12-28");
  });
  it("takes everything else as today", () => {
    for (const s of ["Auto 120, coffee 40", "साइकल 500", "Milk 60 today", "may 50 coffee", "ನಿನ್ನ ಕಾಫಿ 40", "Petrol 500 on 2 January"]) expect(spokenDay(s, "2027-01-02"), s).toBeNull();
  });
  it("goes back a year and never ahead", () => {
    expect(monthAgo("2027-01-02")).toBe("2026-12-01");
    expect(monthAgo("2027-03-31")).toBe("2027-02-01");
    expect(earliest("2027-01-02")).toBe("2026-01-01");
    expect(badDay("2027-01-03", "2027-01-02")).toMatch(/already come/);
    expect(badDay("2025-12-31", "2027-01-02")).toMatch(/12 months/);
    expect(badDay("2026-12-31", "2027-01-02")).toBeNull();
  });
});

it("money for a day that is over was spent, not planned", () => {
  const kind = (s: string) => dayKind("budget", s, "2027-01-02");
  expect(["Last month groceries 2000", "போன மாசம் மளிகை 2000", "Dec 30 groceries 1200"].map(kind)).toEqual(["purchase", "purchase", "purchase"]);
  expect(["Groceries 8000", "Keep groceries 2000 like last month", "Groceries budget 2000, same as last month"].map(kind)).toEqual(["budget", "budget", "budget"]);
  expect(dayKind("request", "Last month I asked for shoes 2000", "2027-01-02")).toBe("request");
});

describe("adding to last month", () => {
  it("goes into last month, leaves this month alone, and can be changed or deleted there", async () => {
    const store = sampleStore(), snap = (await store.load())!, last = monthAgo(snap.date), day = `${last.slice(0, 8)}20`;
    const before = (await store.report(last)).purchases.length, r = row(day);
    expect(blocker([r], snap)).toBeNull();
    await saveRows(store, [r], snap);
    const after = (await store.load())!;
    expect(after.spent).toEqual(snap.spent);
    expect(after.accounts.map((a) => a.balance)).toEqual(snap.accounts.map((a) => a.balance));
    const added = (await store.report(last)).purchases.find((p) => p.id === r.id)!;
    expect(added).toMatchObject({ amount: 500, date: day });
    await store.editPurchase(r.id, { ...added, amount: 600, date: monthStart(snap.date) });
    expect((await store.load())!.spent.transport).toBe(snap.spent.transport + 600);
    await store.editPurchase(r.id, { ...added, date: day });
    expect((await store.load())!.spent).toEqual(snap.spent);
    await store.removePurchase(r.id);
    expect((await store.report(last)).purchases).toHaveLength(before);
  });
  it("does not take a day ahead, and buys a question today", async () => {
    const store = sampleStore(), snap = (await store.load())!;
    expect(blocker([row(nextMonth(snap.date))], snap)).toMatch(/already come/);
    expect((await saveRows(store, [row(monthAgo(snap.date), "ask")], snap))[0].date).toBe(snap.date);
  });
  it("says where it went", () => {
    expect(pastText([row("2026-12-31")], "2027-01-02")).toBe("Added to December. This month's money stays the same.");
    expect(pastText([row("2026-12-31"), row()], "2027-01-02")).toBe("Added. 1 went into December.");
    expect(pastText([row(), row("2027-01-01")], "2027-01-02")).toBe("");
  });
});

it("a bill keeps last month's date, unless it is one that is paid now", () => {
  const item = row().item;
  expect(billDate({ item, date: "2026-12-31", due: null }, "2027-01-02")).toBe("2026-12-31");
  expect(billDate({ item, date: "2026-12-31", due: "2027-01-10" }, "2027-01-02")).toBe("2027-01-02");
  expect(billDate({ item, date: "2026-11-30", due: null }, "2027-01-02")).toBe("2027-01-02");
});

describe("last month in a payment history", () => {
  const paid = (date: string, amount = 500): Payment => ({ label: "Indian Oil", amount, date, kind: "paid", category: "transport" });
  const snap = (date: string) => ({ purchases: [], date, accounts: [], moves: [], income: [] });
  it("starts ticked in the first week, and not after that", () => {
    expect(sortPayments([paid("2026-12-31")], snap("2027-01-02")).list[0]).toMatchObject({ on: true, why: null, date: "2026-12-31" });
    expect(sortPayments([paid("2026-12-31")], snap("2027-01-20")).list[0]).toMatchObject({ on: false, why: "month" });
    expect(sortPayments([paid("2026-11-30")], snap("2027-01-02"))).toMatchObject({ list: [], older: 1 });
  });
  it("is not added twice", async () => {
    const store = sampleStore(), s = (await store.load())!, old = (await store.report(monthAgo(s.date))).purchases;
    expect(sortPayments([paid(old[0].date, old[0].amount)], { ...s, purchases: [] }, old).list[0]).toMatchObject({ on: false, why: "added" });
  });
});
