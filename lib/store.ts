import type { SupabaseClient } from "@supabase/supabase-js";
import type { Category, Feeling } from "./items";
import { type Amounts, monthStart, nextMonth, plus, today, zero } from "./money";

export type Role = "head" | "partner" | "member";
export type Member = { id: string; name: string; role: Role };
export type Line = { id: string; label: string; amount: number };
export type Income = Line & { userId: string };
export type Purchase = Line & { userId: string; category: Category; feeling: Feeling | null; date: string; billId: string | null };
export type NewPurchase = Omit<Purchase, "userId">;
export type PurchaseEdit = Pick<Purchase, "label" | "amount" | "category" | "feeling" | "date">;

export type Decision = "waiting" | "accepted" | "rejected";
export type FamilyRequest = Line & { userId: string; forName: string | null; said: string | null; category: Category; status: Decision };
export type NewRequest = Omit<FamilyRequest, "userId" | "status">;
export type InviteRole = "partner" | "member";
export type Invite = { code: string; role: InviteRole; expires: string };

/** Everything the signed-in person is allowed to see for this month. */
export type Snapshot = {
  date: string;
  me: Member;
  family: { id: string; name: string };
  members: Member[];
  income: Income[];
  savingsGoal: number;
  /** The standing plan, the same every month. */
  budgets: Amounts;
  /** The plan plus requests accepted this month. This is what each basket can really spend. */
  limits: Amounts;
  spent: Amounts;
  bills: Line[];
  purchases: Purchase[];
  /** Waiting, or answered this month. Oldest first. */
  requests: FamilyRequest[];
  invites: Invite[];
};

export interface Store {
  sample: boolean;
  /** null means this person has not joined a family yet. */
  load(): Promise<Snapshot | null>;
  createFamily(family: string, name: string): Promise<void>;
  joinFamily(code: string, name: string): Promise<void>;
  /** Calls back whenever anyone in the family changes something. Returns a way to stop. */
  watch(familyId: string, onChange: () => void): () => void;
  /** The sample only: see the app as another person in the family. */
  viewAs?(memberId: string): void;
  createInvite(role: InviteRole): Promise<void>;
  cancelInvite(code: string): Promise<void>;
  setRole(memberId: string, role: Role): Promise<void>;
  removeMember(memberId: string): Promise<void>;
  addRequests(list: NewRequest[]): Promise<void>;
  removeRequest(id: string): Promise<void>;
  decide(id: string, decision: Decision): Promise<void>;
  addPurchases(list: NewPurchase[]): Promise<void>;
  editPurchase(id: string, edit: PurchaseEdit): Promise<void>;
  removePurchase(id: string): Promise<void>;
  setBudget(category: Category, amount: number): Promise<void>;
  setSavingsGoal(amount: number): Promise<void>;
  addIncome(userId: string, label: string, amount: number): Promise<void>;
  editIncome(id: string, edit: Omit<Line, "id">): Promise<void>;
  removeIncome(id: string): Promise<void>;
  addBill(label: string, amount: number): Promise<void>;
  editBill(id: string, edit: Omit<Line, "id">): Promise<void>;
  removeBill(id: string): Promise<void>;
}

/** A message that is safe and useful to show on screen. */
export class Friendly extends Error {}

type Reply<T> = { data: T; error: { code?: string; message: string } | null };

async function read<T>(query: PromiseLike<Reply<T>>): Promise<NonNullable<T>> {
  const { data, error } = await query;
  if (error || data === null) throw new Friendly("Your family's plan could not be opened. Check your connection and try again.");
  return data as NonNullable<T>;
}

/** Access rules hide rows instead of raising an error, so a change that touched nothing is a refusal. */
async function change(query: PromiseLike<Reply<unknown[] | null>>) {
  const { data, error } = await query;
  if (error) throw new Friendly("That could not be saved. Check your connection and try again.");
  if (!data?.length) throw new Friendly("That could not be changed. It may have been removed, or only the head can change it.");
}

/** The database names each refusal with one word. */
const REFUSALS: Record<string, string> = {
  bad_code: "That code did not work. It may have been used already, or be more than 7 days old. Ask for a new one.",
  has_family: "You already belong to a family.",
  too_many: "You have 10 unused codes. Cancel one first.",
  only_head: "Only the head of the family can do that.",
  last_head: "A family needs at least one head. Make someone else the head first.",
  gone: "That has already been removed.",
};
async function call(query: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await query;
  if (error) throw new Friendly(REFUSALS[error.message] ?? "That could not be saved. Check your connection and try again.");
}

export function familyStore(db: SupabaseClient, userId: string): Store {
  let family = "";
  return {
    sample: false,
    async load() {
      const date = today();
      const members = await read(db.from("members").select("user_id, display_name, role, family_id").order("joined_at"));
      const mine = members.find((m) => m.user_id === userId);
      if (!mine) return null;
      family = mine.family_id;
      const [families, plans, income, baskets, bills, purchases, totals, requests, extras, invites] = await Promise.all([
        read(db.from("families").select("id, name")),
        read(db.from("plans").select("savings_goal")),
        read(db.from("income").select("id, user_id, label, amount").order("created_at")),
        read(db.from("baskets").select("category, budget")),
        read(db.from("bills").select("id, label, amount").order("created_at")),
        read(
          db.from("purchases").select("id, user_id, label, amount, category, feeling, spent_on, bill_id")
            .gte("spent_on", monthStart(date)).lt("spent_on", nextMonth(date))
            .order("spent_on", { ascending: false }).order("created_at", { ascending: false }),
        ),
        read(db.rpc("month_spending", { month_start: monthStart(date) }) as PromiseLike<Reply<{ category: Category; total: number }[]>>),
        read(
          db.from("requests").select("id, user_id, for_name, label, said, amount, category, status")
            .or(`status.eq.waiting,decided_on.gte.${monthStart(date)}`).order("created_at"),
        ),
        read(db.rpc("month_accepted", { month_start: monthStart(date) }) as PromiseLike<Reply<{ category: Category; total: number }[]>>),
        read(db.from("invites").select("code, role, expires_at").gt("expires_at", new Date().toISOString()).order("expires_at")),
      ]);
      const people: Member[] = members.map((m) => ({ id: m.user_id, name: m.display_name, role: m.role }));
      const budgets = zero();
      for (const b of baskets) budgets[b.category as Category] = Number(b.budget);
      const spent = zero();
      for (const t of totals) spent[t.category] = Number(t.total);
      const extra = zero();
      for (const t of extras) extra[t.category] = Number(t.total);
      return {
        date, budgets, spent, limits: plus(budgets, extra),
        me: people.find((p) => p.id === userId)!,
        family: families[0],
        members: people,
        income: income.map((i) => ({ id: i.id, userId: i.user_id, label: i.label, amount: Number(i.amount) })),
        savingsGoal: Number(plans[0]?.savings_goal ?? 0),
        bills: bills.map((b) => ({ id: b.id, label: b.label, amount: Number(b.amount) })),
        purchases: purchases.map((p) => ({
          id: p.id, userId: p.user_id, label: p.label, amount: Number(p.amount), category: p.category,
          feeling: p.feeling, date: p.spent_on, billId: p.bill_id,
        })),
        requests: requests.map((r) => ({
          id: r.id, userId: r.user_id, forName: r.for_name, label: r.label, said: r.said, amount: Number(r.amount), category: r.category, status: r.status,
        })),
        invites: invites.map((i) => ({ code: i.code, role: i.role, expires: i.expires_at })),
      };
    },
    async createFamily(name, me) {
      const { error } = await db.rpc("create_family", { family_name: name, my_name: me });
      if (error) throw new Friendly("Your family could not be created. Check your connection and try again.");
    },
    joinFamily: (code, name) => call(db.rpc("join_family", { invite_code: code, my_name: name })),
    watch(familyId, onChange) {
      const channel = db.channel(`family-${familyId}`)
        .on("postgres_changes", { event: "UPDATE", schema: "public", table: "families", filter: `id=eq.${familyId}` }, onChange)
        // Also after a dropped connection comes back, in case something was missed.
        .subscribe((status) => { if (status === "SUBSCRIBED") onChange(); });
      return () => void db.removeChannel(channel);
    },
    createInvite: (role) => call(db.rpc("create_invite", { invite_role: role })),
    cancelInvite: (code) => change(db.from("invites").delete().eq("code", code).select("code")),
    setRole: (person, new_role) => call(db.rpc("set_role", { person, new_role })),
    removeMember: (person) => call(db.rpc("remove_member", { person })),
    async addRequests(list) {
      if (!list.length) return;
      const { error } = await db.from("requests").insert(
        list.map((r) => ({ id: r.id, family_id: family, for_name: r.forName, label: r.label, said: r.said, amount: r.amount, category: r.category })),
      );
      if (error && error.code !== "23505") throw new Friendly("Your request could not be sent. Check your connection and try again."); // 23505: the first try did arrive.
    },
    removeRequest: (id) => change(db.from("requests").delete().eq("id", id).select("id")),
    decide: (request_id, decision) => call(db.rpc("decide_request", { request_id, decision })),
    async addPurchases(list) {
      if (!list.length) return;
      const { error } = await db.from("purchases").insert(
        list.map((p) => ({ id: p.id, family_id: family, label: p.label, amount: p.amount, category: p.category, feeling: p.feeling, spent_on: p.date, bill_id: p.billId })),
      );
      if (!error) return;
      if (error.code === "23505" && error.message.includes("purchases_pkey")) return; // The first try did reach the database.
      if (error.code === "23505") throw new Friendly("That bill is already marked as paid this month.");
      throw new Friendly("That could not be saved. Check your connection and try again.");
    },
    editPurchase: (id, e) =>
      change(db.from("purchases").update({ label: e.label, amount: e.amount, category: e.category, feeling: e.feeling, spent_on: e.date }).eq("id", id).select("id")),
    removePurchase: (id) => change(db.from("purchases").delete().eq("id", id).select("id")),
    setBudget: (category, budget) => change(db.from("baskets").update({ budget }).eq("family_id", family).eq("category", category).select("category")),
    setSavingsGoal: (savings_goal) => change(db.from("plans").update({ savings_goal }).eq("family_id", family).select("family_id")),
    addIncome: (user_id, label, amount) => change(db.from("income").insert({ family_id: family, user_id, label, amount }).select("id")),
    editIncome: (id, edit) => change(db.from("income").update(edit).eq("id", id).select("id")),
    removeIncome: (id) => change(db.from("income").delete().eq("id", id).select("id")),
    addBill: (label, amount) => change(db.from("bills").insert({ family_id: family, label, amount }).select("id")),
    editBill: (id, edit) => change(db.from("bills").update(edit).eq("id", id).select("id")),
    removeBill: (id) => change(db.from("bills").delete().eq("id", id).select("id")),
  };
}
