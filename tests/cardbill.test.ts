import { describe, expect, it, vi } from "vitest";
import { cardDues, checkBill, fitsNow, helpers, interestOn, pickText, roomFor, walletShare } from "../lib/cardbill";
import { readHolding } from "../lib/holdings";
import { lookUp, readQuestion } from "../lib/look";
import { sum } from "../lib/money";
import { sampleStore } from "../lib/sample";
import { LANGS, type Look, readSay, sentence } from "../lib/say";
import { purseOf } from "../lib/snap";
import type { Snapshot } from "../lib/store";

/** The sample family with an older card bill of `owed`, and only `bank` in its accounts. */
async function family(owed: number, bank: number, dueOn = "2027-01-02"): Promise<Snapshot> {
  vi.useFakeTimers({ now: new Date("2026-12-26T06:00:00Z") });
  const snap = (await sampleStore().load())!;
  vi.useRealTimers();
  return { ...snap, cardBuys: [], big: [], toPay: [], lenders: snap.lenders.map((l) => ({ ...l, owed, dueOn })), accounts: snap.accounts.map((a, i) => ({ ...a, balance: i ? 0 : bank })) };
}
const need = (snap: Snapshot) => purseOf(snap).left;

describe("what is free for a card bill", () => {
  it("keeps this month's money, other repayments, bills due before it and big costs", async () => {
    const snap = await family(5000, 100000), due = cardDues(snap)[0];
    expect(roomFor(due, snap).free).toBe(sum([100000, -need(snap)]));
    const loan = { ...snap.lenders[0], id: "loan", kind: "loan" as const, name: "Loan", owed: 60000, emi: 6000, dueOn: "2027-01-01", statementDay: null, dueDay: null };
    const bill = { id: "b", label: "School", amount: 700, category: "bills_other" as const, dueOn: "2027-01-01" };
    const cost = { id: "c", label: "Trip", amount: 9000, had: 3000, startOn: "2027-01-01", dueOn: "2027-06-01", paidOn: null };
    const full = { ...snap, lenders: [...snap.lenders, loan], toPay: [bill, { ...bill, id: "later", dueOn: "2027-01-20" }, { ...bill, id: "now", dueOn: "2026-12-30" }], big: [cost] };
    expect(roomFor(due, full).free).toBe(sum([100000, -need(snap), -6000, -700, -3000]));
  });
  it("counts something bought and due in the same month once", async () => {
    const snap = await family(5000, 50000, "2026-12-30"), due = { ...cardDues(snap)[0], sameMonth: 1000 };
    expect(roomFor(due, snap).free).toBe(sum([50000, -need(snap), 1000]));
  });
  it("ignores a closed account and is never below zero", async () => {
    const snap = await family(5000, 100000);
    const closed = { ...snap, accounts: snap.accounts.map((a) => ({ ...a, closed: true })) };
    expect(roomFor(cardDues(snap)[0], closed)).toMatchObject({ inBank: 0, free: 0 });
  });
});

it("never calls a payment that fits overspending", async () => {
  vi.useFakeTimers({ now: new Date("2026-12-26T06:00:00Z") });
  const store = sampleStore();
  vi.useRealTimers();
  const first = (await store.load())!, bank = first.accounts[0].id;
  await store.editLender({ ...first.lenders[0], owed: 400000, dueOn: "2027-01-05" });
  const snap = (await store.load())!, due = cardDues(snap)[0], amount = fitsNow(due, snap), free = roomFor(due, snap).free;
  expect(amount).toBeGreaterThan(purseOf(snap).left);
  expect(walletShare(due, amount, bank, snap)).toBe(0);
  expect(walletShare(due, sum([free, 500]), bank, snap)).toBe(500);
  expect(walletShare(due, amount, null, snap)).toBe(amount); // Cash is the wallet's own money.
  await store.addRepayment({ id: "r", lenderId: due.lender.id, amount, dueOn: due.dueOn, fromPurse: walletShare(due, amount, bank, snap), accountId: bank });
  const after = (await store.load())!;
  expect(purseOf(after).left).toBe(purseOf(snap).left);
  expect(roomFor(cardDues(after)[0], after).free).toBe(sum([free, -amount]));
});

describe("full, part or minimum", () => {
  const check = async (free: number, owed: number, minimum: number | null) => {
    const start = await family(owed, 0), snap = { ...start, accounts: start.accounts.map((a, i) => ({ ...a, balance: i ? 0 : sum([need(start), free]) })) };
    return checkBill(cardDues(snap)[0], snap, minimum);
  };
  it("picks the most that fits", async () => {
    const full = await check(12000, 12000, 600);
    expect(full).toMatchObject({ pick: "full", gap: 0 });
    expect(full.choices.map((c) => c.kind)).toEqual(["full", "minimum"]);
    const part = await check(8340, 20000, 1000);
    expect(part.choices.map((c) => [c.kind, c.pay])).toEqual([["full", 20000], ["part", 8300], ["minimum", 1000]]);
    expect(part).toMatchObject({ pick: "part", gap: 11660 });
    expect((await check(1050, 20000, 1000)).pick).toBe("minimum");
  });
  it("never picks what does not fit, or guesses the minimum", async () => {
    const short = await check(400, 20000, 1000);
    expect(short.pick).toBeNull();
    expect(pickText(short, 1000)).toContain("₹600 more");
    const unknown = await check(8340, 20000, null);
    expect(unknown.choices.map((c) => c.kind)).toEqual(["full", "part"]);
    expect(unknown.pick).toBe("part");
    expect((await check(0, 20000, null)).pick).toBeNull();
    for (const odd of [0, 20000, 99999]) expect((await check(8340, 20000, odd)).choices.map((c) => c.kind)).toEqual(odd ? ["full"] : ["full", "part"]);
  });
  it("works out a month of interest with GST", () => {
    expect(interestOn(10000, 3.5)).toBe(413);
    expect(interestOn(0, 3.5)).toBe(0);
  });
  it("says the same amount as the screen, in every language", async () => {
    const start = await family(20000, 0), snap = { ...start, accounts: start.accounts.map((a, i) => ({ ...a, balance: i ? 0 : sum([need(start), 8340]) })) };
    const look = lookUp({ ask: "card", category: null, lastMonth: false, mine: false }, snap);
    expect(look).toMatchObject({ ask: "card", amount: 8300, left: 11700 });
    const says = (l: Look) => LANGS.map((lang) => { const text = sentence(l, lang); expect(text).not.toMatch(/undefined|null|NaN/); expect(readSay({ say: l, lang })).toEqual({ say: l, lang }); return (text.match(/[\d,]*\d/g) ?? []).join(" "); });
    expect(new Set(says(look))).toEqual(new Set(["8,300 11,700"]));
    expect(new Set(says({ ...look, amount: 20000, left: 0 }))).toEqual(new Set(["20,000"]));
    expect(new Set(says({ ...look, amount: 0, left: 20000 }))).toEqual(new Set(["20,000"]));
    for (const left of [null, -1]) expect(readSay({ say: { ...look, left }, lang: "en" })).toBeNull();
  });
  it("reads the question whatever basket the AI adds", () => {
    expect(readQuestion({ question: "card", basket: "other", when: "other", who: "me" })).toMatchObject({ ask: "card", category: null });
    expect(readQuestion({ question: "card", basket: "all", when: "this_month", who: "other" })).toBe("other");
  });
});

it("keeps savings by name only, and hides them from a member", async () => {
  expect(readHolding("deposit", " ", "50,000")).toEqual({ kind: "deposit", name: "Fixed deposit", amount: 50000 });
  for (const bad of [["bank", "x", "5"], ["gold", "folio 12345678", "5"], ["gold", "x", "0"], ["gold", "x", ""]]) expect(typeof readHolding(bad[0], bad[1], bad[2])).toBe("string");
  const store = sampleStore(), snap = (await store.load())!;
  expect(helpers([...snap.holdings].reverse()).map((h) => h.kind)).toEqual(["deposit", "gold"]);
  await store.addHolding({ id: "f", kind: "mutual_funds", name: "Index fund", amount: 100 });
  await store.editHolding("f", { kind: "mutual_funds", name: "Index fund", amount: 200 });
  expect((await store.load())!.holdings.at(-1)).toMatchObject({ amount: 200 });
  await store.removeHolding("f");
  expect((await store.load())!.holdings).toHaveLength(2);
  store.viewAs!("sample-member");
  expect((await store.load())!.holdings).toEqual([]);
});
