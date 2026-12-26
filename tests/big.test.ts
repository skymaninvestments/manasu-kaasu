import { describe, expect, it, vi } from "vitest";
import { asideBy, asideText, type Big, eachMonth, freeFor, freeText, nearCosts, payBig, pieceIn, planText, readBig, unpayBig, waitingCosts } from "../lib/big";
import { sampleStore } from "../lib/sample";
import { leftInPlan, purseOf } from "../lib/snap";
import type { Store } from "../lib/store";

const date = "2026-12-26";
async function family(): Promise<Store> {
  vi.useFakeTimers({ now: new Date("2026-12-26T06:00:00Z") });
  const store = sampleStore();
  vi.useRealTimers();
  for (const b of (await store.load())!.big) await store.removeBig(b.id);
  return store;
}
const cost = (more: Partial<Big> = {}): Big => ({ id: crypto.randomUUID(), label: "Car insurance", amount: 9000, had: 0, startOn: "2027-01-01", dueOn: "2027-06-15", paidOn: null, ...more });
const months = ["2026-12-01", "2027-01-01", "2027-02-01", "2027-06-01", "2027-07-01"];

describe("what to set aside", () => {
  it("shares the cost over the months, up to and including the last one", () => {
    const b = cost();
    expect(eachMonth(b)).toBe(1500);
    expect(months.map((m) => asideBy(b, m))).toEqual([0, 1500, 3000, 9000, 9000]);
    expect(months.map((m) => pieceIn(b, m))).toEqual([0, 1500, 1500, 1500, 0]);
  });
  it("rounds up, and the pieces always add up to the cost", () => {
    for (const amount of [1000, 9999.5, 1, 10]) {
      const b = cost({ amount, dueOn: "2027-07-31" });
      const pieces = Array.from({ length: 9 }, (_, i) => pieceIn(b, `2027-0${i + 1}-01`));
      expect(pieces.reduce((a, c) => a + c, 0)).toBeCloseTo(amount, 2);
      expect(pieces.every((p) => p >= 0 && p <= eachMonth(b))).toBe(true);
    }
  });
  it("starts next month, or now when it is needed this month", () => {
    const read = (on: string, amount = "9,000") => readBig({ label: " Trip ", amount, on }, date);
    expect(read("2027-06-15")).toEqual({ label: "Trip", amount: 9000, had: 0, startOn: "2027-01-01", dueOn: "2027-06-15" });
    expect(read("2026-12-30")).toMatchObject({ startOn: "2026-12-01" });
    expect([read("2026-12-25"), read(""), read("2099-01-01"), read("2027-06-15", ""), readBig({ label: "", amount: "5", on: date }, date), readBig({ label: "Policy 123456789012", amount: "5", on: date }, date)].every((r) => typeof r === "string")).toBe(true);
  });
  it("keeps what is set aside when the amount or date changes", () => {
    const b = cost(), feb = "2027-03-10"; // January and February are done: 3,000.
    const next = readBig({ label: b.label, amount: "12000", on: "2027-08-20" }, feb, b);
    expect(next).toMatchObject({ had: 3000, startOn: "2027-03-01" });
    expect(eachMonth(next as Big)).toBe(1500);
    expect(readBig({ label: "New name", amount: "9000", on: b.dueOn }, feb, b)).toMatchObject({ label: "New name", had: 0, startOn: "2027-01-01" });
    expect(readBig({ label: b.label, amount: "2000", on: b.dueOn }, feb, b)).toMatchObject({ had: 2000 });
    expect(readBig({ label: b.label, amount: "9000", on: "2027-03-20" }, date, b)).toMatchObject({ had: 0, startOn: "2027-01-01" }); // Not begun yet.
  });
  it("says it plainly", () => {
    expect(planText(cost(), date)).toBe("Set aside ₹1,500 a month, January to June");
    expect(planText(cost({ dueOn: "2027-01-20" }), date)).toBe("Set aside ₹9,000 in January");
    expect(planText(cost({ startOn: "2026-12-01", dueOn: "2026-12-30" }), date)).toBe("Set aside ₹9,000 this month");
    expect(planText(cost({ dueOn: "2028-02-20" }), date)).toBe("Set aside ₹643 a month, January to February 2028");
    expect([freeText(1500, 3000), freeText(1500, 1000), freeText(1500, -5), freeText(1500, 3000, true)]).toEqual(["Your plan has ₹3,000 a month free. After this, ₹1,500 is left.", "Your plan has ₹1,000 a month free, so this is ₹500 more than fits.", "Your plan has nothing free for this yet.", "Your plan has ₹3,000 free this month. After this, ₹1,500 is left."]);
    expect([asideText(cost(), "2027-02-10"), asideText(cost(), "2027-06-10")]).toEqual(["₹3,000 of ₹9,000 set aside", "All ₹9,000 is set aside"]);
  });
});

describe("in the plan and the wallet", () => {
  it("takes its share from the plan, never from a basket or the daily amount", async () => {
    const store = await family(), start = (await store.load())!;
    expect([freeFor("2027-01-01", start), leftInPlan(start)]).toEqual([3000, 3000]);
    const b = cost();
    await store.addBig(b);
    await store.addBig(b); // A second try.
    const next = (await store.load())!;
    expect([next.big.length, leftInPlan(next), freeFor("2027-01-01", next), freeFor("2027-01-01", next, next.big[0])]).toEqual([1, 3000, 1500, 3000]);
    await store.addBig(cost({ startOn: "2026-12-01", dueOn: "2026-12-31", amount: 1000 }));
    const now = (await store.load())!;
    expect(leftInPlan(now)).toBe(2000);
    expect(purseOf(now)).toEqual(purseOf(start));
    expect(nearCosts(now).map((x) => x.amount)).toEqual([1000]);
  });
  it("paying lowers the account once and no basket, and can be undone", async () => {
    const store = await family(), b = cost({ had: 6000, startOn: "2026-12-01", dueOn: "2026-12-30" });
    await store.addBig(b);
    const start = (await store.load())!, account = start.accounts[0];
    await payBig(store, b, account.id, start);
    await payBig(store, b, account.id, start); // Another phone, a moment later.
    const paid = (await store.load())!;
    expect(paid.accounts[0].balance).toBe(account.balance - 9000);
    expect([purseOf(paid).left, leftInPlan(paid), waitingCosts(paid).length]).toEqual([purseOf(start).left, leftInPlan(start), 0]);
    await unpayBig(store, paid.big[0], paid);
    const back = (await store.load())!;
    expect([back.accounts[0].balance, waitingCosts(back).length]).toEqual([account.balance, 1]);
  });
  it("paying early takes the rest from that month, and nothing after it", () => {
    const b = cost({ paidOn: "2027-02-10" });
    expect(months.map((m) => pieceIn(b, m))).toEqual([0, 1500, 7500, 0, 0]);
  });
  it("is hidden from a Member", async () => {
    const store = await family();
    await store.addBig(cost());
    store.viewAs!("sample-member");
    expect((await store.load())!.big).toEqual([]);
  });
});
