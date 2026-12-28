import { describe, expect, it } from "vitest";
import { daysInMonth, fullness, leftToAllocate, monthSoFar, nextMonth, readAmount, rupees, sum, today, zero } from "../lib/money";
import { sampleStore } from "../lib/sample";
import { blocker, overBudget, saveRows, type Row } from "../lib/save";
import type { Item } from "../lib/items";

const budgets = { food: 6000, transport: 4000, groceries: 9000, shopping: 2000, fun: 1000, bills_other: 28000 }; // 50,000
const mid = "2027-01-16"; // day 16 of 31

describe("the plan", () => {
  it("adds every income line and takes off baskets and savings", () => {
    expect(leftToAllocate([40000, 20000], budgets, 7000)).toBe(3000); // the example in the plan
    expect(leftToAllocate([40000, 20000], { ...budgets, shopping: 7000 }, 7000)).toBe(-2000);
    expect(leftToAllocate([], zero(), 0)).toBe(0);
  });
  it("is exact to the paisa", () => {
    expect(sum([0.1, 0.2])).toBe(0.3);
    expect(sum(Array(10).fill(33.33))).toBe(333.3);
  });
});

describe("the month so far", () => {
  it("works out the wallet and each basket", () => {
    const m = monthSoFar(budgets, { ...zero(), food: 1000, transport: 4500 }, mid);
    expect(m.left).toBe(44500);
    expect(m.basketLeft.food).toBe(5000);
    expect(m.basketLeft.transport).toBe(-500);
  });
  it("does not call paying the rent spending too fast", () => {
    expect(monthSoFar(budgets, { ...zero(), bills_other: 28000 }, "2027-01-01").status).toBe("on_track");
  });
  it("tells on track, too fast and overspent apart", () => {
    const spent = (food: number) => monthSoFar(budgets, { ...zero(), food }, mid).status;
    expect(spent(11000)).toBe("on_track"); // even pace is 11,355
    expect(spent(14000)).toBe("too_fast");
    expect(spent(50000)).toBe("too_fast"); // nothing left, but not below zero
    expect(spent(50000.01)).toBe("overspent");
    expect(monthSoFar(zero(), zero(), mid).status).toBe("unplanned");
    expect(monthSoFar(zero(), { ...zero(), food: 1 }, mid).status).toBe("overspent");
  });
  it("shares what is left over the remaining days, counting today, and keeps unpaid bills aside", () => {
    expect(monthSoFar(budgets, zero(), mid).safePerDay).toBe(1375); // 22,000 over 16 days, not 50,000
    expect(monthSoFar(budgets, zero(), "2027-01-31").safePerDay).toBe(22000);
    expect(monthSoFar(budgets, { ...zero(), bills_other: 29000 }, "2027-01-31").safePerDay).toBe(21000);
    expect(monthSoFar(budgets, { ...zero(), food: 60000 }, mid).safePerDay).toBe(0);
  });
  it("fills baskets from empty to full", () => {
    expect([fullness(0, 100), fullness(50, 100), fullness(500, 100), fullness(5, 0), fullness(0, 0)]).toEqual([0, 0.5, 1, 1, 0]);
  });
});

describe("dates and amounts", () => {
  it("uses the day in India", () => {
    expect(today(new Date("2026-12-31T18:29:59Z"))).toBe("2026-12-31");
    expect(today(new Date("2026-12-31T18:30:00Z"))).toBe("2027-01-01");
  });
  it("knows month lengths and year end", () => {
    expect([daysInMonth("2028-02-10"), daysInMonth("2027-02-10"), daysInMonth("2026-12-25")]).toEqual([29, 28, 31]);
    expect([nextMonth("2026-12-25"), nextMonth("2027-09-30")]).toEqual(["2027-01-01", "2027-10-01"]);
  });
  it("writes and reads rupees the Indian way", () => {
    expect([rupees(1234567), rupees(-2000), rupees(10.5)]).toEqual(["₹12,34,567", "−₹2,000", "₹10.5"]);
    expect([readAmount("₹1,20,000"), readAmount("0"), readAmount("10.005")]).toEqual([120000, 0, 10.01]);
    for (const bad of ["", "-5", "abc", "1e5", "999999999"]) expect(readAmount(bad)).toBeNull();
  });
});

describe("saving spoken cards", () => {
  const card = (item: Partial<Item>, id = crypto.randomUUID()): Row => ({ id, item: { kind: "purchase", label: "Auto", amount: 120, category: "transport", feeling: null, ...item } });
  it("never saves the same card twice, even if it is sent again", async () => {
    const store = sampleStore();
    const before = (await store.load())!;
    const rows = [card({}), card({ amount: 40, category: "food" })];
    await saveRows(store, rows, before);
    await saveRows(store, rows, before);
    const after = (await store.load())!;
    expect(after.spent.transport - before.spent.transport).toBe(120);
    expect(after.spent.food - before.spent.food).toBe(40);
  });
  it("turns budgets into basket amounts, and bill budgets into named bills", async () => {
    const store = sampleStore();
    const before = (await store.load())!;
    await saveRows(store, [card({ kind: "budget", category: "food", amount: 5000 }), card({ kind: "budget", category: "bills_other", label: "rent", amount: 19000 }), card({ kind: "budget", category: "bills_other", label: "Gym", amount: 500 })], before);
    const after = (await store.load())!;
    expect(after.budgets.food).toBe(5000);
    expect(after.bills.map((b) => [b.label, b.amount])).toEqual([["Rent", 19000], ["EMI", 6000], ["School fees", 4000], ["Gym", 500]]);
    expect(after.budgets.bills_other).toBe(29500);
    expect(after.spent).toEqual(before.spent);
  });
  it("stops cards that are not ready", async () => {
    const snap = (await sampleStore().load())!;
    expect(blocker([card({})], snap)).toBeNull();
    expect(blocker([card({ amount: null })], snap)).toMatch(/amount/);
    expect(blocker([card({ kind: "request" })], { ...snap, me: { ...snap.me, role: "member" } })).toBeNull();
    expect(blocker([card({ kind: "budget" })], { ...snap, me: { ...snap.me, role: "member" } })).toMatch(/head/);
  });
});

describe("the warning before Add", () => {
  const row = (amount: number | null, category: Item["category"] = "fun", kind: Item["kind"] = "purchase"): Row => ({ id: `${amount}${category}${kind}`, item: { kind, label: "Movie ticket", amount, category, feeling: null } });
  const spent = { ...zero(), fun: 600 };
  it("says how far a purchase goes over", () => {
    expect(overBudget([row(560)], budgets, spent)).toEqual(["This takes Fun ₹160 over its budget."]);
    expect(overBudget([row(400)], budgets, spent)).toEqual([]); // exactly used up is not over
    expect(overBudget([row(400.5)], budgets, spent)).toEqual(["This takes Fun ₹0.5 over its budget."]);
  });
  it("counts purchases in one basket together, and names each basket", () => {
    expect(overBudget([row(250), row(200)], budgets, spent)).toEqual(["This takes Fun ₹50 over its budget."]);
    expect(overBudget([row(500), row(2100, "shopping")], budgets, spent)).toHaveLength(2);
  });
  it("says so when the basket was over already", () => {
    expect(overBudget([row(100)], budgets, { ...zero(), fun: 1200 })).toEqual(["Fun is already over its budget. This makes it ₹300 over."]);
  });
  it("stays quiet for a question, a missing amount, or no plan", () => {
    expect(overBudget([row(5000, "fun", "ask"), row(5000, "fun", "budget"), row(null)], budgets, { ...zero(), fun: 1200 })).toEqual([]);
    expect(overBudget([row(560)], zero(), zero())).toEqual([]);
  });
});
