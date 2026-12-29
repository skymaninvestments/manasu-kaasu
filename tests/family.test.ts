import { describe, expect, it } from "vitest";
import { leftToAllocate } from "../lib/money";
import { sampleStore } from "../lib/sample";
import { saveRows, type Row } from "../lib/save";
import { readFileSync } from "node:fs";
import { MAX_PEOPLE, placesLeft } from "../lib/store";

const ask = (label: string, amount: number, forName?: string): Row =>
  ({ id: crypto.randomUUID(), forName, item: { kind: "request", label, amount, category: "shopping", feeling: "sad" } });

describe("five people in a family", () => {
  it("counts people and unused codes, and frees a place when a code is cancelled", async () => {
    const store = sampleStore();
    expect(placesLeft((await store.load())!)).toBe(2);
    await store.createInvite("member");
    await store.createInvite("member");
    const full = (await store.load())!;
    expect([full.members.length + full.invites.length, placesLeft(full)]).toEqual([MAX_PEOPLE, 0]);
    await expect(store.createInvite("member")).rejects.toThrow("up to 5 people");
    await store.cancelInvite(full.invites[0].code);
    expect(placesLeft((await store.load())!)).toBe(1);
    await store.createInvite("member");
    expect(new Set((await store.load())!.invites.map((i) => i.code)).size).toBe(2);
  });
  it("uses the same number as the database", () => {
    const sql = readFileSync("supabase/migrations/0014_five_people.sql", "utf8");
    expect(sql.match(/>= (\d+) then raise exception '(full|family_full)'/g)).toEqual([`>= ${MAX_PEOPLE} then raise exception 'full'`, `>= ${MAX_PEOPLE} then raise exception 'family_full'`]);
  });
});

describe("family requests", () => {
  it("adds an accepted request to its basket for this month, and takes it out again on undo", async () => {
    const store = sampleStore();
    const first = (await store.load())!;
    const left = (s: typeof first) => leftToAllocate(s.income.map((i) => i.amount), s.limits, s.savingsGoal);
    expect(left(first)).toBe(3000);
    for (const r of first.requests) await store.decide(r.id, "accepted");
    const both = (await store.load())!;
    expect(left(both)).toBe(-2000); // the example in the plan: 3,000 left, 5,000 asked for
    expect([both.budgets.shopping, both.limits.shopping]).toEqual([2000, 4000]);
    await store.decide(first.requests[0].id, "waiting");
    await store.decide(first.requests[1].id, "rejected");
    expect((await store.load())!.limits).toEqual(first.limits);
  });
  it("sends a request once, keeps the sentence only when it is about nothing else, and spends nothing", async () => {
    const store = sampleStore();
    const before = (await store.load())!;
    const one = [ask("Bag", 900, " Kavin ")];
    await saveRows(store, one, before, "A bag for Kavin, 900");
    await saveRows(store, one, before, "A bag for Kavin, 900");
    await saveRows(store, [ask("Pen", 20), ask("Cap", 200)], before, "Pen 20 and cap 200, feeling sad");
    const after = (await store.load())!;
    expect(after.requests.slice(2).map((r) => [r.label, r.forName, r.said])).toEqual([["Bag", "Kavin", "A bag for Kavin, 900"], ["Pen", null, null], ["Cap", null, null]]);
    expect(after.spent).toEqual(before.spent);
    expect(JSON.stringify(after.requests)).not.toContain("feeling\"");
  });
  it("hides money details and other people's requests from a Member", async () => {
    const store = sampleStore();
    const head = (await store.load())!;
    store.viewAs!(head.members[2].id);
    const seen = (await store.load())!;
    expect([seen.me.role, seen.income, seen.bills, seen.savingsGoal, seen.invites]).toEqual(["member", [], [], 0, []]);
    expect(seen.requests.map((r) => r.label)).toEqual(["New shoes"]);
    expect(seen.purchases.every((p) => p.userId === seen.me.id)).toBe(true);
    expect(seen.spent).toEqual(head.spent);
  });
});
