import { type Account, balanceOf, mainAccount } from "./accounts";
import { type FamilyRequest, Friendly, type Line, type Member, type Purchase, type Snapshot, type Store, USED_ACCOUNT, USED_CARD } from "./store";
import type { Lender } from "./borrow";
import type { Sub } from "./subs";
import { noCash, plus, sum, today, zero } from "./money";
import { CATEGORIES } from "./items";

/** A made-up family that lives only in this tab, so anyone can try the app without an account. */
export function sampleStore(): Store {
  const date = today();
  const ago = (days: number) => `${date.slice(0, 8)}${String(Math.max(1, Number(date.slice(8)) - days)).padStart(2, "0")}`;
  const id = () => crypto.randomUUID();
  const head: Member = { id: "sample-head", name: "Meena", role: "head" };
  const partner: Member = { id: "sample-partner", name: "Arun", role: "partner" };
  const member: Member = { id: "sample-member", name: "Divya", role: "member" };
  let viewer = head.id;
  const bills: Line[] = [["Rent", 18000], ["EMI", 6000], ["School fees", 4000]].map(([label, amount]) => ({ id: id(), label: String(label), amount: Number(amount) }));
  const card: Lender = { id: id(), kind: "card", name: "Credit card", statementDay: 15, dueDay: 5, owed: 0, emi: null, dueOn: null, finished: false };
  const account = (bank: string, name: string, opening: number): Account => ({ id: id(), bank, name, opening, openedOn: `${date.slice(0, 8)}01`, balance: opening, closed: false });
  const accounts = [account("HDFC Bank", "Salary account", 45000), account("SBI", "House savings", 80000)];
  const bought = (label: string, amount: number, category: Purchase["category"], feeling: Purchase["feeling"], days: number, by = head, billId: string | null = null, lenderId: string | null = null): Purchase =>
    ({ id: id(), userId: by.id, label, amount, category, feeling, date: ago(days), billId, lenderId, nextStatement: false, accountId: lenderId ? null : accounts[0].id });
  const ahead = (days: number) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
  const renews = (name: string, amount: number, every: Sub["every"], days: number, usedBy: string | null = null, onCard = true): Sub =>
    ({ id: id(), name, amount, every, firstOn: ahead(days), settledOn: null, checkedOn: null, stopping: false, usedBy, category: "fun", lenderId: onCard ? card.id : null, accountId: onCard ? null : accounts[0].id });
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
    purchases: [
      bought("Auto", 120, "transport", "calm", 0, member),
      bought("Swiggy", 450, "food", "tired", 1, partner),
      bought("Vegetables", 850, "groceries", null, 2),
      bought("Movie", 600, "fun", "happy", 4, member),
      bought("Petrol", 1500, "transport", null, 6, partner, null, card.id),
      bought("Rent", 18000, "bills_other", null, 20, head, bills[0].id),
    ],
    requests: [
      { id: id(), userId: member.id, forName: null, label: "New shoes", said: "Enakku pudhu shoe venum, 2,000 rupees", amount: 2000, category: "shopping", status: "waiting" },
      { id: id(), userId: partner.id, forName: "Kavin", label: "School trip", said: null, amount: 3000, category: "bills_other", status: "waiting" },
    ],
  };
  const edit = <T extends { id: string }>(list: T[], key: string, next: Partial<T>) => {
    const row = list.find((x) => x.id === key);
    if (!row) throw new Friendly("That has already been removed.");
    Object.assign(row, next);
  };
  const drop = (list: { id: string }[], key: string) => void list.splice(list.findIndex((x) => x.id === key) >>> 0, 1);

  return {
    sample: true,
    async load() {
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
      const seen = structuredClone(data);
      if (data.me.role !== "head") seen.invites = [];
      if (data.me.role !== "member") return seen;
      // What the database would hide from a Member.
      const own = (x: { userId: string }) => x.userId === viewer;
      return { ...seen, income: [], savingsGoal: 0, bills: [], purchases: seen.purchases.filter(own), requests: seen.requests.filter(own), lenders: [], topUps: [], repayments: [], cardBuys: [], accounts: [], moves: [], subs: [] };
    },
    async createFamily() {},
    async joinFamily() {},
    watch: () => () => {},
    viewAs(memberId) { viewer = memberId; },
    async createInvite(role) {
      data.invites.push({ code: `SAMPLE${data.invites.length + 1}`, role, expires: new Date(Date.now() + 7 * 86_400_000).toISOString() });
    },
    async cancelInvite(code) { data.invites = data.invites.filter((i) => i.code !== code); },
    async setRole(memberId, role) { edit(data.members, memberId, { role }); },
    async removeMember(memberId) {
      const others = <T extends { userId: string }>(list: T[]) => list.filter((x) => x.userId !== memberId);
      for (const p of data.purchases) if (p.userId === memberId && p.accountId) data.moves.unshift({ id: id(), kind: "correct", accountId: p.accountId, toAccountId: null, amount: -p.amount, label: "Spent by someone who left", incomeId: null, date });
      data.members = data.members.filter((m) => m.id !== memberId);
      data.income = others(data.income);
      data.purchases = others(data.purchases);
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
    async editPurchase(key, next) { edit(data.purchases, key, next); },
    async removePurchase(key) { drop(data.purchases, key); },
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
