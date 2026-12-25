import type { Item } from "./items";
import type { Purchase, Snapshot, Store } from "./store";

export type Row = { id: string; item: Item };

/** Why the cards cannot be saved yet, or null when they can. */
export function blocker(rows: Row[], snap: Snapshot): string | null {
  if (rows.some((r) => r.item.amount === null)) return "Fill in the missing amount first.";
  if (rows.some((r) => r.item.kind === "request")) return "Family requests can't be sent yet. Change the type to Spent, or remove that card.";
  if (snap.me.role !== "head" && rows.some((r) => r.item.kind === "budget")) return "Only the head can change the plan. Remove the budget card.";
  return null;
}

/** Saves confirmed cards. A budget for bills becomes a named bill, so its basket stays the total of its lines. */
export async function saveRows(store: Store, rows: Row[], snap: Snapshot): Promise<Purchase[]> {
  const bought: Purchase[] = rows
    .filter((r) => r.item.kind === "purchase" || r.item.kind === "ask")
    .map(({ id, item }) => ({ id, userId: snap.me.id, label: item.label, amount: item.amount!, category: item.category, feeling: item.feeling, date: snap.date, billId: null }));
  await store.addPurchases(bought);
  for (const { item } of rows.filter((r) => r.item.kind === "budget")) {
    if (item.category !== "bills_other") await store.setBudget(item.category, item.amount!);
    else {
      const label = item.label || "Other";
      const same = snap.bills.find((b) => b.label.toLowerCase() === label.toLowerCase());
      if (same) await store.editBill(same.id, { label: same.label, amount: item.amount! });
      else await store.addBill(label, item.amount!);
    }
  }
  return bought;
}
