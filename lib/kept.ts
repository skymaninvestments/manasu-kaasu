import type { Item } from "./items";
import { sum } from "./money";
import type { Snapshot, Store } from "./store";
import type { Row } from "./save";

/** Something asked about and then not bought. */
export type Skip = { id: string; label: string; amount: number; category: Item["category"]; date: string };
type Thing = Pick<Skip, "label" | "category">;

const words = (label: string) => new Set(label.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean));
/** "Shoes" and "New shoes" in one basket are the same thing. Two things without a name are not. */
export function sameThing(a: Thing, b: Thing): boolean {
  if (a.category !== b.category) return false;
  const [few, many] = [words(a.label), words(b.label)].sort((x, y) => x.size - y.size);
  return few.size > 0 && [...few].every((w) => many.has(w));
}

/** Money can only be kept if the wallet had it. Not buying a car with ₹9,000 left keeps nothing. */
export const canKeep = (rows: Row[], left: number) => {
  const all = sum(rows.map((r) => r.item.amount ?? 0));
  return all > 0 && all <= left && rows.every((r) => r.item.amount !== null);
};

/** Asking about the same thing twice counts once, at the latest price. */
export async function keepRows(store: Store, rows: Row[], snap: Snapshot) {
  const fresh = rows.map(({ id, item }): Skip => ({ id, label: item.label, amount: item.amount!, category: item.category, date: snap.date }));
  await store.addSkips(fresh);
  await forget(store, fresh, snap);
}

/** Bought after all, or asked about again: the earlier one no longer counts. */
export async function forget(store: Store, things: (Thing & { id: string })[], snap: Snapshot) {
  const old = snap.skips.filter((s) => things.some((t) => t.id !== s.id && sameThing(t, s)));
  if (old.length) await store.removeSkips(old.map((s) => s.id));
}
