import { describe, expect, it, vi } from "vitest";
import { sampleStore } from "../lib/sample";
import { saveRows } from "../lib/save";
import { purseOf } from "../lib/snap";
import type { Store } from "../lib/store";
import { asideNow, comingUp, isAside, isNear, keepBill, keptText, payBill, readToPay, type ToPay, whenDue } from "../lib/topay";

const date = "2026-12-26";
const cash = { lenderId: null, accountId: null };
/** The sample family on 26 December, with none of its own bills waiting. */
async function family(): Promise<Store> {
  vi.useFakeTimers({ now: new Date("2026-12-26T06:00:00Z") });
  const store = sampleStore();
  vi.useRealTimers();
  await store.removeToPay((await store.load())!.toPay.map((b) => b.id));
  return store;
}
const bill = (more: Partial<ToPay> = {}): ToPay => ({ id: crypto.randomUUID(), label: "Electricity", amount: 2340, category: "bills_other", dueOn: "2026-12-30", ...more });
const snapOf = async (store: Store) => (await store.load())!;

describe("bills waiting to be paid", () => {
  it("keeps the money in the purse but out of the daily amount, and paying does not move that again", async () => {
    const store = await family(), start = await snapOf(store), b = bill();
    expect(start.date).toBe(date);
    await keepBill(store, b, start);
    const kept = await snapOf(store);
    expect(purseOf(kept).left).toBe(purseOf(start).left);
    expect([purseOf(start).safePerDay, purseOf(kept).safePerDay]).toEqual([1288, 898]);
    await payBill(store, b, cash, kept);
    const paid = await snapOf(store);
    expect(purseOf(paid).left).toBe(purseOf(start).left - 2340);
    expect(purseOf(paid).safePerDay).toBe(898);
    expect([paid.toPay.length, asideNow(paid)]).toEqual([0, 0]);
  });
  it("leaves this month alone for a bill due next month, and counts a late one", async () => {
    const store = await family(), start = await snapOf(store);
    await keepBill(store, bill({ dueOn: "2027-01-01" }), start);
    expect(purseOf(await snapOf(store))).toEqual(purseOf(start));
    expect([isAside("2026-12-31", date), isAside("2027-01-01", date), isAside("2026-11-20", date)]).toEqual([true, false, true]);
  });
  it("never shows a negative daily amount", async () => {
    const store = await family();
    await keepBill(store, bill({ amount: 50000 }), await snapOf(store));
    expect(purseOf(await snapOf(store)).safePerDay).toBe(0);
  });
  it("keeps the same bill once, and adds a payment once even when two phones pay", async () => {
    const store = await family(), b = bill();
    await keepBill(store, b, await snapOf(store));
    await keepBill(store, bill(), await snapOf(store));
    const snap = await snapOf(store);
    expect(snap.toPay).toHaveLength(1);
    await payBill(store, b, cash, snap);
    await payBill(store, b, cash, snap);
    expect((await snapOf(store)).purchases.filter((p) => p.id === b.id)).toHaveLength(1);
  });
  it("comes off the list when the same bill is added another way", async () => {
    const store = await family();
    const say = async (label: string, amount: number) => { await saveRows(store, [{ id: crypto.randomUUID(), item: { kind: "purchase", label, amount, category: "bills_other", feeling: null } }], await snapOf(store)); return (await snapOf(store)).toPay.length; };
    await keepBill(store, bill(), await snapOf(store));
    await keepBill(store, bill({ dueOn: "2027-01-30" }), await snapOf(store));
    expect([await say("Electricity", 900), await say("Water", 2340)]).toEqual([2, 2]);
    expect(await say("Electricity bill", 2340)).toBe(1); // One payment settles one bill, the earlier one.
    expect((await snapOf(store)).toPay[0].dueOn).toBe("2027-01-30");
  });
  it("shows a Member their own bills, but the same daily amount as everyone", async () => {
    const store = await family(), head = await snapOf(store);
    await keepBill(store, bill(), head);
    store.viewAs!("sample-member");
    const seen = await snapOf(store);
    expect(seen.toPay).toEqual([]);
    expect(purseOf(seen).safePerDay).toBe(898);
    await keepBill(store, bill({ label: "Phone", amount: 300 }), seen);
    expect((await snapOf(store)).toPay.map((b) => b.label)).toEqual(["Phone"]);
  });
  it("lists bills and money to pay back together, earliest first", async () => {
    const store = await family(), start = await snapOf(store);
    await keepBill(store, bill({ dueOn: "2027-01-08" }), start);
    await keepBill(store, bill({ label: "Gas", dueOn: "2026-12-29" }), start);
    const all = comingUp(await snapOf(store));
    expect(all.map((c) => [c.name, c.on])).toEqual([["Gas", "2026-12-29"], ["Credit card", "2027-01-05"], ["Electricity", "2027-01-08"]]);
  });
  it("says when, and asks only when it is close", () => {
    expect(["2026-12-20", "2026-12-26", "2026-12-27", "2026-12-30", "2027-01-20"].map((d) => whenDue(d, date))).toEqual(["Was due 20 Dec", "Last date is today", "Last date is tomorrow", "By 30 Dec, in 4 days", "By 20 Jan"]);
    expect(["2026-12-20", "2026-12-28", "2026-12-29"].map((d) => isNear(d, date))).toEqual([true, true, false]);
    expect(keptText(2340, "2026-12-30", date)).toBe("₹2,340 set aside till 30 Dec.");
    expect(keptText(2340, "2027-01-05", date)).toBe("Kept for 5 Jan. This month's money stays the same.");
  });
  it("checks the boxes", () => {
    const read = (f: Partial<{ label: string; amount: string; on: string }>, keep?: string) => readToPay({ label: "Gas", amount: "950", on: "2027-01-12", ...f }, date, keep);
    expect(read({})).toEqual({ label: "Gas", amount: 950, dueOn: "2027-01-12" });
    for (const bad of [{ label: " " }, { label: "LIC 1234 5678 90" }, { amount: "" }, { amount: "99999999999" }, { on: "" }, { on: "2026-12-01" }]) expect(typeof read(bad), JSON.stringify(bad)).toBe("string");
    expect(read({ on: "2026-12-20" }, "2026-12-20")).toMatchObject({ dueOn: "2026-12-20" });
  });
});
