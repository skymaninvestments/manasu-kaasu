import { type Account, balanceOf, mainAccount } from "./accounts";
import { type FamilyRequest, Friendly, type Line, type Member, placesLeft, type Purchase, REFUSALS, type Snapshot, type Store, USED_ACCOUNT, USED_CARD } from "./store";
import type { Lender } from "./borrow";
import type { Sub } from "./subs";
import { daysInMonth, monthStart, noCash, nextMonth, plus, sum, today, zero } from "./money";
import { monthBefore, ownMoods } from "./report";
import { CATEGORIES } from "./items";
import type { Skip } from "./kept";
import type { ToPay } from "./topay";
import type { Big } from "./big";

/** A made-up family that lives only in this tab, so anyone can try the app without an account. */
export function sampleStore(): Store {
  const date = today();
  const id = () => crypto.randomUUID();
  const head: Member = { id: "sample-head", name: "Meena", role: "head" };
  const partner: Member = { id: "sample-partner", name: "Arun", role: "partner" };
  const member: Member = { id: "sample-member", name: "Divya", role: "member" };
  let viewer = head.id;
  const bills: Line[] = [["Rent", 18000], ["EMI", 6000], ["School fees", 4000]].map(([label, amount]) => ({ id: id(), label: String(label), amount: Number(amount) }));
  const card: Lender = { id: id(), kind: "card", name: "Credit card", statementDay: 15, dueDay: 5, owed: 0, emi: null, dueOn: null, finished: false };
  const account = (bank: string, name: string, opening: number): Account => ({ id: id(), bank, name, opening, openedOn: `${date.slice(0, 8)}01`, balance: opening, closed: false });
  const accounts = [account("HDFC Bank", "Salary account", 60000), account("SBI", "House savings", 80000)];
  const ahead = (days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
  const renews = (name: string, amount: number, every: Sub["every"], days: number, usedBy: string | null = null, onCard = true): Sub =>
    ({ id: id(), name, amount, every, firstOn: ahead(days), settledOn: null, checkedOn: null, stopping: false, usedBy, category: "fun", lenderId: onCard ? card.id : null, accountId: onCard ? null : accounts[0].id });
  // A third is set aside already, and the rest starts next month, needed four months from now.
  const then = [1, 2, 3, 4].reduce((d) => nextMonth(d), date);
  const insurance: Big = { id: id(), label: "Car insurance", amount: 9000, had: 3000, startOn: nextMonth(date), dueOn: `${then.slice(0, 8)}20`, paidOn: null };
  const data: Snapshot = {
    date, me: head,
    family: { id: "sample", name: "Sample family" },
    members: [head, partner, member],
    income: [
      { id: id(), userId: "sample-head", label: "Salary", amount: 40000 },
      { id: id(), userId: "sample-partner", label: "Salary", amount: 20000 },
    ],
    savingsGoal: 7000,
    budgets: { food: 6000, transport: 4000, groceries: 9000, shopping: 2000, fun: 1000, bills_other: 0 },
    limits: zero(), spent: zero(), bills, invites: [],
    cash: noCash(), lenders: [card], topUps: [], repayments: [], cardBuys: [], accounts, moves: [],
    subs: [renews("Netflix", 649, "month", 2, "Everyone"), renews("Music app", 119, "month", 11, "Divya"), renews("Kids' learning app", 499, "month", 17, "Kavin", false), renews("Amazon Prime", 1499, "year", 74)],
    skips: [], kept: 0, toPay: [], aside: zero(), big: [insurance],
    holdings: [{ id: id(), kind: "deposit", name: "Fixed deposit", amount: 50000, asOf: date }, { id: id(), kind: "gold", name: "Gold coins", amount: 30000, asOf: date }],
    purchases: [],
    requests: [
      { id: id(), userId: member.id, forName: null, label: "New shoes", said: "Enakku pudhu shoe venum, 2,000 rupees", amount: 2000, category: "shopping", status: "waiting" },
      { id: id(), userId: partner.id, forName: "Kavin", label: "School trip", said: null, amount: 3000, category: "bills_other", status: "waiting" },
    ],
  };
  // Two earlier months, so there is something to look back on.
  type Old = [label: string, amount: number, category: Purchase["category"], feeling: Purchase["feeling"], day: number, by?: Member, onCard?: boolean];
  const month = (start: string, list: Old[]): Purchase[] => list.map(([label, amount, category, feeling, day, by = head, onCard = false]) => ({
    id: id(), userId: by.id, label, amount, category, feeling, date: `${start.slice(0, 8)}${String(Math.min(day, daysInMonth(start))).padStart(2, "0")}`,
    billId: bills.find((b) => b.label === label)?.id ?? null, lenderId: onCard ? card.id : null, nextStatement: false, accountId: onCard ? null : accounts[0].id,
  }));
  const last = monthBefore(date);
  const fixed: Old[] = [["Rent", 18000, "bills_other", null, 1], ["EMI", 6000, "bills_other", null, 5], ["School fees", 4000, "bills_other", null, 10]];
  // This month is filled in up to today, so the family looks lived in on any date.
  data.purchases = month(date, [...fixed,
    ["Bus pass", 370, "transport", null, 2, member], ["Vegetables", 850, "groceries", null, 3], ["Swiggy", 450, "food", "stressed", 4], ["Petrol", 1500, "transport", null, 5, partner, true],
    ["Office lunches", 900, "food", null, 6, partner], ["Monthly groceries", 2950, "groceries", null, 7], ["Notebooks", 200, "shopping", "calm", 8, member], ["Auto", 160, "transport", "stressed", 9],
    ["Biryani", 480, "food", "stressed", 11], ["Canteen", 240, "food", "bored", 12, member], ["Vegetables", 780, "groceries", null, 13], ["Family dinner", 1250, "food", "happy", 14, partner],
    ["Rice and oil", 1100, "groceries", null, 16], ["Pizza", 420, "food", "tired", 18], ["Vegetables", 820, "groceries", null, 20], ["Movie", 600, "fun", "happy", 21, member],
    ["Office lunches", 700, "food", null, 23, partner], ["Swiggy", 380, "food", "tired", 24], ["Auto", 120, "transport", "calm", 25, member], ["Vegetables", 640, "groceries", null, 27],
    ["Milk and curd", 260, "groceries", null, 28], ["Auto", 140, "transport", null, 29], ["Dosa", 210, "food", "happy", 30],
  ]).filter((p) => p.date <= date);
  // Asked about and not bought in the last few days, but never before this month began.
  const lately = (days: number) => [ahead(-days), monthStart(date)].sort()[1];
  let skips: (Skip & { userId: string })[] = ([
    ["Handbag", 1400, "shopping", 2, head], ["Dinner out", 1200, "food", 5, head], ["Headphones", 900, "shopping", 3, member],
  ] as const).map(([label, amount, category, days, by]) => ({ id: id(), userId: by.id, label, amount, category, date: lately(days) }));
  let toPay: (ToPay & { userId: string })[] = ([
    ["Electricity", 2340, "bills_other", 4], ["School bus", 1200, "transport", 13],
  ] as const).map(([label, amount, category, days]) => ({ id: id(), userId: head.id, label, amount, category, dueOn: ahead(days) }));
  let past: Purchase[] = [
    ...month(last, [...fixed,
      ["Swiggy", 620, "food", "stressed", 4], ["Biryani", 480, "food", "stressed", 11], ["Pizza", 540, "food", "stressed", 18], ["Bakery", 160, "food", "stressed", 25],
      ["Takeaway dosa", 260, "food", "tired", 9], ["Sunday breakfast", 360, "food", "happy", 15], ["Coffee", 210, "food", "calm", 27],
      ["Family dinner", 1450, "food", "happy", 14, partner], ["Office lunches", 1400, "food", null, 10, partner], ["Office lunches", 1200, "food", null, 24, partner],
      ["Canteen", 340, "food", "bored", 12, member], ["Milkshake", 180, "food", "happy", 20, member],
      ["Petrol", 1500, "transport", null, 5, partner, true], ["Petrol", 900, "transport", null, 19, partner, true], ["Auto", 180, "transport", "stressed", 18], ["Auto", 150, "transport", "tired", 9], ["Bus pass", 370, "transport", null, 2, member],
      ["Monthly groceries", 3200, "groceries", null, 7], ["Vegetables", 900, "groceries", null, 3], ["Vegetables", 850, "groceries", null, 13], ["Vegetables", 950, "groceries", null, 21], ["Rice and oil", 1700, "groceries", null, 16, partner], ["Milk", 800, "groceries", null, 28],
      ["Kurta", 1100, "shopping", "happy", 21], ["Phone case", 300, "shopping", "stressed", 25], ["Notebooks", 200, "shopping", "calm", 8, member],
      ["Movie", 500, "fun", "happy", 14, member], ["Board game", 400, "fun", "happy", 29],
    ]),
    ...month(monthBefore(last), [...fixed,
      ["Swiggy", 450, "food", "stressed", 6], ["Snacks", 650, "food", "tired", 22], ["Sunday breakfast", 800, "food", "happy", 26], ["Office lunches", 2400, "food", null, 12, partner], ["Family dinner", 1300, "food", "happy", 18, partner], ["Canteen", 400, "food", "bored", 15, member],
      ["Petrol", 2800, "transport", null, 8, partner], ["Auto", 230, "transport", "tired", 20], ["Bus pass", 370, "transport", null, 2, member],
      ["Monthly groceries", 4200, "groceries", null, 4], ["Vegetables", 2650, "groceries", null, 14], ["Milk", 1800, "groceries", null, 27],
      ["Shirt", 1300, "shopping", "happy", 10, partner], ["Notebooks", 500, "shopping", null, 7, member], ["Movie", 750, "fun", "happy", 25, member],
    ]),
  ];
  const edit = <T extends { id: string }>(list: T[], key: string, next: Partial<T>) => {
    const row = list.find((x) => x.id === key);
    if (!row) throw new Friendly("That has already been removed.");
    Object.assign(row, next);
  };
  const drop = (list: { id: string }[], key: string) => void list.splice(list.findIndex((x) => x.id === key) >>> 0, 1);

  /** Every purchase this person may see, newest first. */
  const visible = () => {
    const role = data.members.find((m) => m.id === viewer)!.role;
    return ownMoods(structuredClone([...data.purchases, ...past]), viewer).filter((p) => role !== "member" || p.userId === viewer).sort((a, b) => b.date.localeCompare(a.date));
  };

  return {
    sample: true,
    async load() {
      // A purchase can be given a date in another month, so each list keeps only its own.
      const every = [...data.purchases, ...past];
      data.purchases = every.filter((p) => p.date >= monthStart(date));
      past = every.filter((p) => p.date < monthStart(date));
      data.budgets.bills_other = sum(data.bills.map((b) => b.amount));
      for (const c of CATEGORIES) data.spent[c] = sum(data.purchases.filter((p) => p.category === c).map((p) => p.amount));
      data.purchases.sort((a, b) => b.date.localeCompare(a.date));
      const extra = zero();
      for (const r of data.requests) if (r.status === "accepted") extra[r.category] = sum([extra[r.category], r.amount]);
      data.limits = plus(data.budgets, extra);
      const onCard = data.purchases.filter((p) => p.lenderId);
      data.cardBuys = onCard.map((p) => ({ id: p.id, lenderId: p.lenderId!, amount: p.amount, date: p.date, nextStatement: p.nextStatement }));
      data.cash = {
        cardPlanned: sum(data.topUps.filter((t) => t.source === "card").map((t) => t.amount)), cardSpent: sum(onCard.map((p) => p.amount)),
        fromPurse: sum(data.repayments.map((r) => r.fromPurse)), added: sum(data.topUps.filter((t) => t.intoPurse).map((t) => t.amount)),
      };
      for (const a of data.accounts) a.balance = balanceOf(a, data);
      data.me = data.members.find((m) => m.id === viewer)!;
      data.skips = skips.filter((s) => s.userId === viewer);
      data.kept = sum(skips.map((s) => s.amount));
      data.toPay = toPay.filter((b) => data.me.role !== "member" || b.userId === viewer).sort((a, b) => a.dueOn.localeCompare(b.dueOn));
      data.aside = zero();
      for (const b of toPay) if (b.dueOn < nextMonth(date)) data.aside[b.category] = sum([data.aside[b.category], b.amount]);
      const seen = structuredClone(data);
      seen.purchases = ownMoods(seen.purchases, viewer);
      if (data.me.role !== "head") seen.invites = [];
      if (data.me.role !== "member") return seen;
      // What the database would hide from a Member.
      const own = (x: { userId: string }) => x.userId === viewer;
      return { ...seen, income: [], savingsGoal: 0, bills: [], purchases: seen.purchases.filter(own), requests: seen.requests.filter(own), lenders: [], topUps: [], repayments: [], cardBuys: [], accounts: [], moves: [], subs: [], big: [], holdings: [] };
    },
    async report(start) {
      const all = visible();
      const within = (from: string) => all.filter((p) => p.date >= from && p.date < nextMonth(from));
      return { purchases: within(start), before: within(monthBefore(start)), limits: start.slice(0, 7) === date.slice(0, 7) ? { ...data.limits } : { ...data.budgets }, first: all.at(-1)?.date ?? null };
    },
    async between(from, to) {
      const all = visible();
      return { purchases: all.filter((p) => p.date >= from && p.date <= to), first: all.at(-1)?.date ?? null };
    },
    async createFamily() {},
    async joinFamily() {},
    watch: () => () => {},
    viewAs(memberId) { viewer = memberId; },
    async createInvite(role) {
      if (!placesLeft(data)) throw new Friendly(REFUSALS.full);
      const n = Math.max(0, ...data.invites.map((i) => Number(i.code.slice(6)))) + 1; // never the same as a code still waiting
      data.invites.push({ code: `SAMPLE${n}`, role, expires: new Date(Date.now() + 7 * 86_400_000).toISOString() });
    },
    async cancelInvite(code) { data.invites = data.invites.filter((i) => i.code !== code); },
    async setRole(memberId, role) { edit(data.members, memberId, { role }); },
    async removeMember(memberId) {
      const others = <T extends { userId: string }>(list: T[]) => list.filter((x) => x.userId !== memberId);
      for (const p of data.purchases) if (p.userId === memberId && p.accountId) data.moves.unshift({ id: id(), kind: "correct", accountId: p.accountId, toAccountId: null, amount: -p.amount, label: "Spent by someone who left", incomeId: null, date });
      data.members = data.members.filter((m) => m.id !== memberId);
      data.income = others(data.income);
      data.purchases = others(data.purchases);
      past = others(past);
      skips = others(skips);
      toPay = others(toPay);
      data.requests = others(data.requests);
    },
    async deleteAccount() {},
    async deleteFamily() {},
    async addRequests(list) {
      const fresh = list.filter((r) => !data.requests.some((x) => x.id === r.id));
      data.requests.push(...fresh.map((r): FamilyRequest => ({ ...r, userId: viewer, status: "waiting" })));
    },
    async removeRequest(key) { drop(data.requests, key); },
    async decide(key, status) { edit(data.requests, key, { status }); },
    async addPurchases(list) {
      const fresh = list.filter((p) => !data.purchases.some((x) => x.id === p.id));
      if (fresh.some((p) => p.billId && data.purchases.some((x) => x.billId === p.billId))) throw new Friendly("That bill is already marked as paid this month.");
      data.purchases.unshift(...fresh.map((p) => ({ ...p, userId: viewer, accountId: data.me.role === "member" ? mainAccount(data.accounts) : p.accountId })));
    },
    async editPurchase(key, { feeling, ...next }) { edit([...data.purchases, ...past], key, feeling === undefined ? next : { ...next, feeling }); },
    async removePurchase(key) { drop(data.purchases, key); drop(past, key); },
    async addSkips(list) { skips = [...list.filter((s) => !skips.some((x) => x.id === s.id)).map((s) => ({ ...s, userId: viewer })), ...skips]; },
    async removeSkips(ids) { skips = skips.filter((s) => s.userId !== viewer || !ids.includes(s.id)); },
    async addToPay(b) { if (!toPay.some((x) => x.id === b.id)) toPay.push({ ...b, userId: viewer }); },
    async editToPay(key, next) { edit(toPay, key, next); },
    async removeToPay(ids) { toPay = toPay.filter((b) => !ids.includes(b.id)); },
    async setBudget(category, amount) { data.budgets[category] = amount; },
    async setSavingsGoal(amount) { data.savingsGoal = amount; },
    async addIncome(userId, label, amount) { data.income.push({ id: id(), userId, label, amount }); },
    async editIncome(key, next) { edit(data.income, key, next); },
    async removeIncome(key) { drop(data.income, key); },
    async addBill(label, amount) { data.bills.push({ id: id(), label, amount }); },
    async editBill(key, next) { edit(data.bills, key, next); },
    async removeBill(key) {
      drop(data.bills, key);
      for (const p of data.purchases) if (p.billId === key) p.billId = null;
    },
    async addMoney(lenders, sources) {
      if (sources.some((s) => data.topUps.some((t) => t.id === s.id)) || lenders.some((l) => data.lenders.some((x) => x.id === l.id))) return;
      data.lenders.push(...lenders.map((l) => ({ ...l, finished: false })));
      data.topUps.push(...sources);
    },
    async removeTopUp(t) {
      drop(data.topUps, t.id);
      if (t.source !== "loan" && t.source !== "person") return;
      data.lenders = data.lenders.filter((l) => l.id !== t.lenderId);
      data.repayments = data.repayments.filter((r) => r.lenderId !== t.lenderId);
    },
    async editLender(lender) { edit(data.lenders, lender.id, lender); },
    async removeLender(key) {
      if (data.purchases.some((p) => p.lenderId === key)) throw new Friendly(USED_CARD);
      data.lenders = data.lenders.filter((l) => l.id !== key);
      data.topUps = data.topUps.filter((t) => t.lenderId !== key);
      data.repayments = data.repayments.filter((r) => r.lenderId !== key);
      for (const s of data.subs) if (s.lenderId === key) s.lenderId = null;
    },
    async addRepayment(r) { if (!data.repayments.some((x) => x.id === r.id)) data.repayments.unshift({ ...r, paidOn: date }); },
    async removeRepayment(key) { drop(data.repayments, key); },
    async addAccount(a) { if (!data.accounts.some((x) => x.id === a.id)) data.accounts.push({ ...a, openedOn: date, balance: a.opening, closed: false }); },
    async editAccount(key, next) { edit(data.accounts, key, next); },
    async setMainAccount(key) { data.accounts.sort((a, b) => Number(b.id === key) - Number(a.id === key)); },
    async closeAccount(key, closed) { edit(data.accounts, key, { closed }); },
    async removeAccount(key) {
      if ([...data.purchases, ...data.repayments, ...data.moves].some((x) => x.accountId === key) || data.moves.some((m) => m.toAccountId === key)) throw new Friendly(USED_ACCOUNT);
      drop(data.accounts, key);
      for (const s of data.subs) if (s.accountId === key) s.accountId = null;
    },
    async addMove(m) {
      if (m.incomeId && data.moves.some((x) => x.incomeId === m.incomeId)) throw new Friendly("That income is already marked as received this month.");
      if (!data.moves.some((x) => x.id === m.id)) data.moves.unshift({ ...m, date });
    },
    async removeMove(key) { drop(data.moves, key); },
    async addSub(s) { if (!data.subs.some((x) => x.id === s.id)) data.subs.push({ ...s, settledOn: null, checkedOn: null, stopping: false }); },
    async editSub(key, next) { edit<Sub>(data.subs, key, next); },
    async removeSub(key) { drop(data.subs, key); },
    async addBig(b) { if (!data.big.some((x) => x.id === b.id)) data.big = [...data.big, { ...b, paidOn: null }].sort((a, c) => a.dueOn.localeCompare(c.dueOn)); },
    async editBig(key, next) { edit<Big>(data.big, key, next); data.big.sort((a, c) => a.dueOn.localeCompare(c.dueOn)); },
    async removeBig(key) { drop(data.big, key); },
    async addHolding(h) { if (!data.holdings.some((x) => x.id === h.id)) data.holdings.push({ ...h, asOf: date }); },
    async editHolding(key, next) { edit(data.holdings, key, { ...next, asOf: date }); },
    async removeHolding(key) { drop(data.holdings, key); },
    async settleSub(key, due, purchaseId) {
      const s = data.subs.find((x) => x.id === key);
      if (!s) throw new Friendly("That has already been removed.");
      if (s.settledOn && s.settledOn >= due) return;
      s.settledOn = due;
      if (purchaseId) data.purchases.unshift({ id: purchaseId, userId: viewer, label: s.name, amount: s.amount, category: s.category, feeling: null, date: due, billId: null, lenderId: s.lenderId, nextStatement: false, accountId: s.accountId });
    },
    async correctBalance(key, actual) {
      const a = data.accounts.find((x) => x.id === key);
      if (!a) throw new Friendly("That has already been removed.");
      const amount = sum([actual, -balanceOf(a, data)]);
      if (amount) data.moves.unshift({ id: id(), kind: "correct", accountId: key, toAccountId: null, amount, label: "", incomeId: null, date });
    },
  };
}
