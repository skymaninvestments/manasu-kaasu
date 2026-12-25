import { Friendly, type Line, type Purchase, type Snapshot, type Store } from "./store";
import { sum, today, zero } from "./money";
import { CATEGORIES } from "./items";

/** A made-up family that lives only in this tab, so anyone can try the app without an account. */
export function sampleStore(): Store {
  const date = today();
  const ago = (days: number) => `${date.slice(0, 8)}${String(Math.max(1, Number(date.slice(8)) - days)).padStart(2, "0")}`;
  const id = () => crypto.randomUUID();
  const head = { id: "sample-head", name: "Meena", role: "head" as const };
  const bills: Line[] = [["Rent", 18000], ["EMI", 6000], ["School fees", 4000]].map(([label, amount]) => ({ id: id(), label: String(label), amount: Number(amount) }));
  const bought = (label: string, amount: number, category: Purchase["category"], feeling: Purchase["feeling"], days: number, billId: string | null = null): Purchase =>
    ({ id: id(), userId: head.id, label, amount, category, feeling, date: ago(days), billId });
  const data: Snapshot = {
    date, me: head,
    family: { id: "sample", name: "Sample family" },
    members: [head, { id: "sample-partner", name: "Arun", role: "partner" }, { id: "sample-member", name: "Divya", role: "member" }],
    income: [
      { id: id(), userId: "sample-head", label: "Salary", amount: 40000 },
      { id: id(), userId: "sample-partner", label: "Salary", amount: 20000 },
    ],
    savingsGoal: 4000,
    budgets: { food: 6000, transport: 4000, groceries: 9000, shopping: 2000, fun: 1000, bills_other: 0 },
    spent: zero(), bills,
    purchases: [
      bought("Auto", 120, "transport", "calm", 0),
      bought("Swiggy", 450, "food", "tired", 1),
      bought("Vegetables", 850, "groceries", null, 2),
      bought("Movie", 600, "fun", "happy", 4),
      bought("Petrol", 1500, "transport", null, 6),
      bought("Rent", 18000, "bills_other", null, 20, bills[0].id),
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
      return structuredClone(data);
    },
    async createFamily() {},
    async addPurchases(list) {
      const fresh = list.filter((p) => !data.purchases.some((x) => x.id === p.id));
      if (fresh.some((p) => p.billId && data.purchases.some((x) => x.billId === p.billId))) throw new Friendly("That bill is already marked as paid this month.");
      data.purchases.unshift(...fresh.map((p) => ({ ...p, userId: head.id })));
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
