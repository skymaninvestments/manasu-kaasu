import { describe, expect, it } from "vitest";
import { sampleStore } from "../lib/sample";
import { saveRows } from "../lib/save";
import { leftOut, type Payment, readDay, readPayments, rowsOf, sortPayments } from "../lib/upi";

const today = "2026-12-26"; // A Saturday.
const pay = (more: Partial<Payment> = {}): Payment => ({ label: "Tea Stall", amount: 40, date: today, kind: "paid", category: "food", ...more });
const was = (amount: number, date = today) => ({ amount, date }) as never;
const sort = (all: Payment[], purchases: never[] = []) => sortPayments(all, { purchases, date: today });

describe("dates in a UPI list", () => {
  it.each([
    ["Today, 09:12 AM", "2026-12-26"], ["2 hours ago", "2026-12-26"], ["Yesterday, 07:45 PM", "2026-12-25"], ["3 days ago", "2026-12-23"],
    ["24 Dec 2026, 10:00 AM", "2026-12-24"], ["26 December", "2026-12-26"], ["Dec 5", "2026-12-05"], ["December 5, 2026", "2026-12-05"], ["5th Dec", "2026-12-05"],
    ["05/12/2026", "2026-12-05"], ["2026-12-05", "2026-12-05"], ["Friday", "2026-12-25"], ["Thu, 6:00 PM", "2026-12-24"], ["24 Dec, 10:30 AM", "2026-12-24"],
    ["30 December", "2025-12-30"], ["31 Feb", null], ["30 Dec 2026", null], ["10:30 AM", null], ["", null], [7, null],
  ])("%s", (text, date) => expect(readDay(text, today)).toBe(date));
  it("finds last month in early January", () => expect(readDay("28 Dec", "2027-01-02")).toBe("2026-12-28"));
});

describe("reading the list", () => {
  it("keeps names but never phone numbers, UPI IDs or account numbers", () => {
    const names = (n: unknown) => readPayments({ payments: [{ name: n, amount: 5 }] }, today)![0].label;
    expect(["9XXXXXX210", "+91 98765 43210", "ravi@okbank", "Ravi 9876543210", "XXXX XXXX 1234", null, "Cafe 1947", "Max Fashion"].map(names))
      .toEqual(["UPI payment", "UPI payment", "ravi", "Ravi", "UPI payment", "UPI payment", "Cafe 1947", "Max Fashion"]);
  });
  it("trusts nothing", () => {
    expect([null, {}, { payments: [] }, { payments: "x" }, { payments: [null, { name: "a" }, { amount: 0 }, { amount: "5" }] }].map((r) => readPayments(r, today))).toEqual([null, null, null, null, null]);
    expect(readPayments({ payments: [{ name: "Shop", amount: -40, kind: "x", category: "x", date: "x" }] }, today)).toEqual([{ label: "Shop", amount: 40, date: null, kind: "paid", category: "bills_other" }]);
    expect(readPayments({ payments: Array(90).fill({ name: "a", amount: 1 }) }, today)).toHaveLength(60);
  });
});

describe("what gets a tick", () => {
  it("leaves out failed, received and earlier months, and says so", () => {
    const s = sort([pay(), pay({ kind: "failed" }), pay({ kind: "received" }), pay({ date: "2026-11-30" }), pay({ date: null })]);
    expect(s.list.map((f) => [f.date, f.on])).toEqual([[today, true], [today, true]]);
    expect(leftOut(s)).toBe("Left out: 1 that failed, 1 you received, 1 from an earlier month.");
    expect(leftOut(sort([pay()]))).toBe("");
  });
  it("unticks what is already in the wallet, one for one", () => {
    const s = sort([pay(), pay(), pay({ amount: 120, date: "2026-12-24" }), pay({ amount: 60, date: "2026-12-20" })], [was(40), was(120, "2026-12-25"), was(60)]);
    expect(s.list.map((f) => f.why)).toEqual(["added", null, "added", null]);
  });
  it("unticks card bills and transfers to yourself", () =>
    expect(sort([pay({ label: "HDFC Credit Card" }), pay({ label: "CRED" }), pay({ label: "Self transfer" }), pay({ label: "Credence Books" })]).list.map((f) => f.why)).toEqual(["card", "card", "self", null]));
  it("adds each on its own day, and reading the same list again adds nothing", async () => {
    const store = sampleStore(), snap = (await store.load())!;
    const all = [pay({ amount: 41, date: snap.date }), pay({ label: "Metro", amount: 203, category: "transport", date: snap.date })];
    const rows = rowsOf(sortPayments(all, snap).list, { lenderId: null, accountId: null });
    await saveRows(store, rows, snap);
    await saveRows(store, rows, snap); // A second try after a dropped connection.
    const after = (await store.load())!;
    expect(after.purchases.length).toBe(snap.purchases.length + 2);
    expect(after.purchases.find((p) => p.label === "Metro")).toMatchObject({ amount: 203, date: snap.date, category: "transport" });
    expect(rowsOf(sortPayments(all, after).list, undefined)).toEqual([]);
  });
});
