import { describe, expect, it } from "vitest";
import { allDues, blankLender, broughtIn, dueOf, dueThisMonth, fromPurse, type Lender, nextDue, overdue, owedInAll, owedTo, planLeft, readLender, type Repayment, statementOf, type TopUp } from "../lib/borrow";
import { monthSoFar, noCash, zero } from "../lib/money";
import { sampleStore } from "../lib/sample";
import { ownKind, saveRows, spokenCard } from "../lib/save";
import { leftInPlan, purseOf } from "../lib/snap";

const card: Lender = { id: "c", kind: "card", name: "Card", statementDay: 15, dueDay: 5, owed: 0, emi: null, dueOn: null, finished: false };
const loan: Lender = { id: "l", kind: "loan", name: "Loan", statementDay: null, dueDay: null, owed: 6000, emi: 500, dueOn: "2027-02-05", finished: false };
const friend: Lender = { id: "f", kind: "person", name: "Anand", statementDay: null, dueDay: null, owed: 500, emi: null, dueOn: "2027-03-15", finished: false };
const buy = (date: string, amount = 1000, nextStatement = false, id = date) => ({ id, lenderId: "c", amount, date, nextStatement });
const pay = (lenderId: string, amount: number, dueOn: string, paidOn: string): Repayment => ({ id: paidOn, lenderId, amount, dueOn, paidOn, fromPurse: 0 });
const budgets = { food: 6000, transport: 4000, groceries: 9000, shopping: 2000, fun: 1000, bills_other: 28000 };

describe("card dates", () => {
  it("follows the example in the plan", () => {
    expect([statementOf(card, "2027-01-10"), dueOf(card, "2027-01-10")]).toEqual(["2027-01-15", "2027-02-05"]);
    expect([statementOf(card, "2027-01-20"), dueOf(card, "2027-01-20")]).toEqual(["2027-02-15", "2027-03-05"]);
  });
  it("counts the statement day itself, unless it is moved on", () => {
    expect(dueOf(card, "2027-01-15")).toBe("2027-02-05");
    expect(dueOf(card, "2027-01-15", true)).toBe("2027-03-05");
  });
  it("crosses the year end", () => {
    expect(dueOf(card, "2026-12-10")).toBe("2027-01-05");
    expect(dueOf(card, "2026-12-16")).toBe("2027-02-05");
  });
  it("uses the last day when a month is short", () => {
    const end = { statementDay: 31, dueDay: 30 };
    expect([statementOf(end, "2027-02-10"), dueOf(end, "2027-02-10")]).toEqual(["2027-02-28", "2027-03-30"]);
    expect(statementOf(end, "2028-02-10")).toBe("2028-02-29");
    expect(statementOf(end, "2027-02-28", true)).toBe("2027-03-31");
    expect(dueOf({ statementDay: 30, dueDay: 31 }, "2027-04-01")).toBe("2027-05-31");
  });
  it("allows a due day later in the same month as the statement", () => {
    expect(dueOf({ statementDay: 2, dueDay: 22 }, "2027-01-01")).toBe("2027-01-22");
  });
});

describe("what is owed, and when", () => {
  const debts = { lenders: [card, loan, friend], cardBuys: [buy("2027-01-10"), buy("2027-01-12", 200), buy("2027-01-20", 300)], repayments: [] as Repayment[], date: "2027-01-25" };
  it("puts each repayment on its date, in order", () => {
    expect(allDues(debts).map((d) => [d.dueOn, d.lender.id, d.left])).toEqual([["2027-02-05", "c", 1200], ["2027-02-05", "l", 500], ["2027-03-05", "c", 300], ["2027-03-15", "f", 500]]);
    expect(owedInAll(debts)).toBe(8000);
    expect(nextDue(allDues(debts), debts.date)?.dueOn).toBe("2027-02-05");
  });
  it("puts a loan in every month, on the last day of short ones, until it is finished", () => {
    const l = { ...loan, dueOn: "2027-01-31" };
    const on = (x: Lender, date: string, repayments: Repayment[] = []) => allDues({ lenders: [x], cardBuys: [], repayments, date }).map((d) => d.dueOn);
    expect(on(l, "2027-03-10")).toEqual(["2027-01-31", "2027-02-28", "2027-03-31", "2027-04-30"]);
    expect(on({ ...l, finished: true }, "2027-03-10")).toEqual([]);
    expect(on({ ...l, finished: true }, "2027-03-10", [pay("l", 500, "2027-02-28", "2027-02-28")])).toEqual(["2027-02-28"]);
    expect(owedTo({ ...l, finished: true }, debts)).toBe(0);
  });
  it("counts each repayment once, in the month it is due, paid or not", () => {
    const at = (date: string, repayments: Repayment[] = []) => dueThisMonth(allDues({ ...debts, date, repayments }), date);
    expect([at("2027-01-25"), at("2027-02-01"), at("2027-03-01")]).toEqual([0, 1700, 1300]);
    expect(at("2027-02-10", [pay("c", 1200, "2027-02-05", "2027-02-04")])).toBe(1700);
  });
  it("lowers a later plan when some is paid early, and takes that from the purse now", () => {
    const early = [pay("c", 400, "2027-02-05", "2027-01-25")];
    const due = allDues(debts)[0];
    expect(fromPurse(due, 400, "2027-01-25")).toBe(400);
    expect(dueThisMonth(allDues({ ...debts, date: "2027-02-01", repayments: early }), "2027-02-01")).toBe(1300);
    expect(owedInAll({ ...debts, repayments: early })).toBe(7600);
    const feb = allDues({ ...debts, date: "2027-02-01", repayments: early })[0];
    expect([feb.left, fromPurse(feb, 800, "2027-02-01"), fromPurse(feb, 800, "2027-03-02")]).toEqual([800, 0, 0]);
  });
  it("does not set money aside twice for a card purchase due in the same month", () => {
    const quick = { ...card, statementDay: 2, dueDay: 22 };
    const d = { lenders: [quick], cardBuys: [buy("2027-01-01", 1000), buy("2026-12-20", 600)], repayments: [] as Repayment[], date: "2027-01-05" };
    const due = allDues(d)[0];
    expect([due.amount, dueThisMonth([due], d.date)]).toEqual([1600, 600]);
    expect([fromPurse(due, 1600, d.date), fromPurse(due, 500, d.date)]).toEqual([1000, 0]);
    const second = allDues({ ...d, repayments: [pay("c", 500, "2027-01-22", "2027-01-05")] })[0];
    expect(fromPurse(second, 1100, d.date)).toBe(1000);
  });
  it("points out what was not marked as paid", () => {
    expect(overdue(allDues({ ...debts, date: "2027-02-10" }), "2027-02-10").map((d) => d.lender.id)).toEqual(["c", "l"]);
  });
  it("keeps a payment when the card's dates change afterwards", () => {
    const d = { ...debts, lenders: [{ ...card, dueDay: 7 }], date: "2027-02-10", repayments: [pay("c", 1200, "2027-02-05", "2027-02-04")] };
    expect(allDues(d).map((x) => [x.dueOn, x.left])).toEqual([["2027-02-07", 0], ["2027-03-07", 300]]);
    expect(owedTo(d.lenders[0], d)).toBe(300);
  });
  it("asks for the dates, and never takes a card number", () => {
    const d = { ...blankLender("4111 1111 1111 1111"), statementDay: "15", dueDay: "5" };
    expect(readLender("card", "x", d)).toMatch(/never the card number/);
    expect(readLender("card", "x", { ...d, name: "Blue", dueDay: "" })).toMatch(/payment day/);
    expect(readLender("card", "x", { ...d, name: " Blue " })).toMatchObject({ name: "Blue", statementDay: 15, dueDay: 5, owed: 0, dueOn: null });
    expect(readLender("loan", "x", { ...blankLender("L"), emi: "500" })).toMatch(/next EMI/);
    expect(readLender("person", "x", { ...blankLender("Anand"), owed: "500" })).toMatch(/agreed/);
  });
  it("keeps a card's bill from before the app", () => {
    const old = { ...card, owed: 4000, dueOn: "2027-02-05" };
    expect(allDues({ ...debts, lenders: [old] })[0].amount).toBe(5200);
  });
});

describe("where the money comes from", () => {
  const top = (source: TopUp["source"], amount: number, intoPurse = false): TopUp => ({ id: source, source, amount, takenFrom: null, lenderId: null, intoPurse });
  const plan = { income: [40000, 20000], limits: { ...budgets, shopping: 7000 }, goal: 7000, topUps: [] as TopUp[], due: 0 };
  it("covers a short plan from one source or several", () => {
    expect(planLeft(plan)).toBe(-2000);
    expect(planLeft({ ...plan, topUps: [top("cash", 500), top("save_less", 1000), top("card", 500)] })).toBe(0);
    expect(planLeft({ ...plan, due: 1700 })).toBe(-3700);
  });
  it("cannot take more from savings than the goal", () => {
    expect(broughtIn({ goal: 300, topUps: [top("save_less", 1000)] })).toBe(300);
  });
  it("keeps money that covered overspending out of the plan", () => {
    expect(planLeft({ ...plan, topUps: [top("loan", 2000, true)] })).toBe(-2000);
  });
  it("leaves card spending out of the purse, and puts the rest in", () => {
    const spent = { ...zero(), shopping: 3000 };
    const left = (cash = {}) => monthSoFar(budgets, spent, "2027-01-16", { ...noCash(), ...cash }).left;
    expect(left()).toBe(47000);
    expect(left({ cardSpent: 2000 })).toBe(49000);
    expect(left({ cardPlanned: 2000 })).toBe(45000); // planned on the card, not yet spent
    expect(left({ cardPlanned: 2000, cardSpent: 2000 })).toBe(47000);
    expect(left({ fromPurse: 400 })).toBe(46600);
    expect(left({ added: 500 })).toBe(47500);
    expect(monthSoFar(budgets, { ...zero(), food: 51000 }, "2027-01-16", { ...noCash(), added: 1000 }).status).not.toBe("overspent");
  });
  it("never calls more safe to spend than the purse holds", () => {
    expect(monthSoFar(budgets, zero(), "2027-01-31", { ...noCash(), cardPlanned: 20000 }).safePerDay).toBe(2000);
  });
});

describe("the whole path, in the sample family", () => {
  it("fills the basket but not the purse for a card purchase, and covers a short plan", async () => {
    const store = sampleStore();
    const a = (await store.load())!;
    const cardId = spokenCard("ஷூ 1,000 credit card-ல வாங்கினேன்", a);
    expect(cardId).toBe(a.lenders[0].id);
    expect([spokenCard("Shoes 1,000", a), spokenCard("क्रेडिट कार्ड से जूते", a), spokenCard("கிரெடிட் கார்டுல ஷூ வாங்கினேன்", a)]).toEqual([null, cardId, cardId]);
    await saveRows(store, [{ id: "p", paid: { lenderId: cardId, accountId: null }, item: { kind: "purchase", label: "Shoes", amount: 1000, category: "shopping", feeling: null } }], a);
    const b = (await store.load())!;
    expect(purseOf(b).left).toBe(purseOf(a).left);
    expect(b.spent.shopping - a.spent.shopping).toBe(1000);
    expect(owedInAll(b) - owedInAll(a)).toBe(1000);
    for (const r of b.requests) await store.decide(r.id, "accepted");
    expect(leftInPlan((await store.load())!)).toBe(-2000);
    const t = { id: "t", source: "person" as const, takenFrom: null, amount: 2000, lenderId: "f", intoPurse: false };
    await store.addMoney([{ ...friend, owed: 2000, dueOn: "2099-01-05" }], [t]);
    const c = (await store.load())!;
    expect([leftInPlan(c), owedInAll(c) - owedInAll(b)]).toEqual([0, 2000]);
    await store.removeTopUp(t);
    expect(owedInAll((await store.load())!)).toBe(owedInAll(b));
  });
  it("answers the head's own question, and still sends anyone else's as a request", () => {
    expect([ownKind("request", "Can I buy a phone for 35000?", "head"), ownKind("request", "Can I buy a phone?", "member"), ownKind("request", "Shoes venum", "head")]).toEqual(["ask", "request", "request"]);
  });
  it("shows a Member the right purse and none of the borrowing", async () => {
    const store = sampleStore();
    const head = (await store.load())!;
    store.viewAs!(head.members[2].id);
    const seen = (await store.load())!;
    expect([seen.lenders, seen.topUps, seen.repayments, seen.cardBuys]).toEqual([[], [], [], []]);
    expect(purseOf(seen).left).toBe(purseOf(head).left);
    expect(spokenCard("credit card", seen)).toBeNull();
  });
});
