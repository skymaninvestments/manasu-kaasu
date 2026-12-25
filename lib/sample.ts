import { type FamilyRequest, Friendly, type Line, type Member, type Purchase, type Snapshot, type Store } from "./store";
import { plus, sum, today, zero } from "./money";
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
  const bought = (label: string, amount: number, category: Purchase["category"], feeling: Purchase["feeling"], days: number, by = head, billId: string | null = null): Purchase =>
    ({ id: id(), userId: by.id, label, amount, category, feeling, date: ago(days), billId });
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
    purchases: [
      bought("Auto", 120, "transport", "calm", 0, member),
      bought("Swiggy", 450, "food", "tired", 1, partner),
      bought("Vegetables", 850, "groceries", null, 2),
      bought("Movie", 600, "fun", "happy", 4, member),
      bought("Petrol", 1500, "transport", null, 6, partner),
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
      data.me = data.members.find((m) => m.id === viewer)!;
      const seen = structuredClone(data);
      if (data.me.role !== "head") seen.invites = [];
      if (data.me.role !== "member") return seen;
      // What the database would hide from a Member.
      const own = (x: { userId: string }) => x.userId === viewer;
      return { ...seen, income: [], savingsGoal: 0, bills: [], purchases: seen.purchases.filter(own), requests: seen.requests.filter(own) };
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
      data.members = data.members.filter((m) => m.id !== memberId);
      data.income = others(data.income);
      data.purchases = others(data.purchases);
      data.requests = others(data.requests);
    },
    async addRequests(list) {
      const fresh = list.filter((r) => !data.requests.some((x) => x.id === r.id));
      data.requests.push(...fresh.map((r): FamilyRequest => ({ ...r, userId: viewer, status: "waiting" })));
    },
    async removeRequest(key) { drop(data.requests, key); },
    async decide(key, status) { edit(data.requests, key, { status }); },
    async addPurchases(list) {
      const fresh = list.filter((p) => !data.purchases.some((x) => x.id === p.id));
      if (fresh.some((p) => p.billId && data.purchases.some((x) => x.billId === p.billId))) throw new Friendly("That bill is already marked as paid this month.");
      data.purchases.unshift(...fresh.map((p) => ({ ...p, userId: viewer })));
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
  };
}
