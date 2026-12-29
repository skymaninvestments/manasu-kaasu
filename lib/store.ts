import type { Big } from "./big";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Account, Move, NewMove } from "./accounts";
import type { CardBuy, Lender, Repayment, TopUp } from "./borrow";
import type { Category, Feeling } from "./items";
import type { Holding, HoldingEdit } from "./holdings";
import type { Skip } from "./kept";
import { purchasesBetween } from "./period";
import { monthBefore, type MonthData } from "./report";
import type { NewSub, Sub } from "./subs";
import type { ToPay } from "./topay";
import { type Amounts, type Cash, monthStart, nextMonth, noCash, plus, today, zero } from "./money";

export type Role = "head" | "partner" | "member";
export type Member = { id: string; name: string; role: Role };
export type Line = { id: string; label: string; amount: number };
export type Income = Line & { userId: string };
export type Purchase = Line & { userId: string; category: Category; feeling: Feeling | null; date: string; billId: string | null; /** The credit card it was paid with. */ lenderId: string | null; nextStatement: boolean; /** The bank account it was paid from. With no card either, it was cash. */ accountId: string | null };
export type NewPurchase = Omit<Purchase, "userId">;
/** Without a feeling, the one already saved stays. Someone else's is never shown, so it can't be edited. */
export type PurchaseEdit = Pick<Purchase, "label" | "amount" | "category" | "date" | "lenderId" | "nextStatement" | "accountId"> & Partial<Pick<Purchase, "feeling">>;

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
  /** Totals that everyone needs for the purse. */
  cash: Cash;
  /** Below: for the head and partner only. */
  lenders: Lender[];
  topUps: TopUp[];
  repayments: Repayment[];
  /** Everything bought on a card in the last year, for the repayment dates. */
  cardBuys: CardBuy[];
  /** The main account first. */
  accounts: Account[];
  /** This month only. */
  moves: Move[];
  subs: Sub[];
  /** Asked about and not bought this month. Only my own. */
  skips: Skip[];
  /** The whole family's total of those. */
  kept: number;
  /** Bills not paid yet. A Member sees only their own. */
  toPay: ToPay[];
  /** The whole family's bills due this month or late, by basket. */
  aside: Amounts;
  /** Waiting, or paid this month. Head and partner only. */
  big: Big[];
  /** Savings outside the bank accounts. Head and partner only. */
  holdings: Holding[];
};
export type NewAccount = Pick<Account, "id" | "bank" | "name" | "opening">;
export type NewLender = Omit<Lender, "finished">;
export type NewRepayment = Omit<Repayment, "paidOn">;

export interface Store {
  sample: boolean;
  /** null means this person has not joined a family yet. */
  load(): Promise<Snapshot | null>;
  /** One month to look back on, given as its first day. */
  report(month: string): Promise<MonthData>;
  /** Purchases between two dates, both counted in, and the date of the very first one. */
  between(from: string, to: string): Promise<Pick<MonthData, "purchases" | "first">>;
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
  /** Neither can be undone. */
  deleteAccount(): Promise<void>;
  deleteFamily(): Promise<void>;
  addRequests(list: NewRequest[]): Promise<void>;
  removeRequest(id: string): Promise<void>;
  decide(id: string, decision: Decision): Promise<void>;
  addPurchases(list: NewPurchase[]): Promise<void>;
  editPurchase(id: string, edit: PurchaseEdit): Promise<void>;
  removePurchase(id: string): Promise<void>;
  addSkips(list: Skip[]): Promise<void>;
  /** One that is already gone is fine. */
  removeSkips(ids: string[]): Promise<void>;
  addToPay(bill: ToPay): Promise<void>;
  editToPay(id: string, edit: Omit<ToPay, "id">): Promise<void>;
  /** One that is already gone is fine. */
  removeToPay(ids: string[]): Promise<void>;
  addBig(cost: Omit<Big, "paidOn">): Promise<void>;
  editBig(id: string, edit: Partial<Omit<Big, "id">>): Promise<void>;
  removeBig(id: string): Promise<void>;
  addHolding(holding: HoldingEdit & { id: string }): Promise<void>;
  /** Also counts as checked today. */
  editHolding(id: string, edit: HoldingEdit): Promise<void>;
  removeHolding(id: string): Promise<void>;
  setBudget(category: Category, amount: number): Promise<void>;
  setSavingsGoal(amount: number): Promise<void>;
  addIncome(userId: string, label: string, amount: number): Promise<void>;
  editIncome(id: string, edit: Omit<Line, "id">): Promise<void>;
  removeIncome(id: string): Promise<void>;
  addBill(label: string, amount: number): Promise<void>;
  editBill(id: string, edit: Omit<Line, "id">): Promise<void>;
  removeBill(id: string): Promise<void>;
  /** Saves every source, and any new lender they need, together or not at all. */
  addMoney(lenders: NewLender[], sources: TopUp[]): Promise<void>;
  removeTopUp(topUp: TopUp): Promise<void>;
  editLender(lender: Lender): Promise<void>;
  removeLender(id: string): Promise<void>;
  addRepayment(repayment: NewRepayment): Promise<void>;
  removeRepayment(id: string): Promise<void>;
  addAccount(account: NewAccount): Promise<void>;
  editAccount(id: string, edit: Pick<Account, "bank" | "name">): Promise<void>;
  setMainAccount(id: string): Promise<void>;
  /** A closed account keeps its history. One that was never used can be removed. */
  closeAccount(id: string, closed: boolean): Promise<void>;
  removeAccount(id: string): Promise<void>;
  addMove(move: NewMove): Promise<void>;
  removeMove(id: string): Promise<void>;
  addSub(sub: NewSub): Promise<void>;
  editSub(id: string, edit: Partial<Omit<Sub, "id">>): Promise<void>;
  removeSub(id: string): Promise<void>;
  /** Answers for one renewal. With a purchase id, the money is added to spending. */
  settleSub(id: string, due: string, purchaseId: string | null): Promise<void>;
  /** Sets the balance to what the bank says. */
  correctBalance(id: string, actual: number): Promise<void>;
}

/** A message that is safe and useful to show on screen. */
export class Friendly extends Error {}

type Reply<T> = { data: T; error: { code?: string; message: string } | null };

async function read<T>(query: PromiseLike<Reply<T>>): Promise<NonNullable<T>> {
  const { data, error } = await query;
  if (error || data === null) throw new Friendly("Your family's plan could not be opened. Check your connection and try again.");
  return data as NonNullable<T>;
}

export const USED_CARD = "This card has purchases on it. Change how those were paid first, or stop using the card instead.";
export const USED_ACCOUNT = "This account has been used, so it can't be removed. Close it instead.";

/** Access rules hide rows instead of raising an error, so a change that touched nothing is a refusal. */
async function change(query: PromiseLike<Reply<unknown[] | null>>, used = USED_CARD) {
  const { data, error } = await query;
  if (error?.code === "23503") throw new Friendly(used);
  if (error) throw new Friendly("That could not be saved. Check your connection and try again.");
  if (!data?.length) throw new Friendly("That could not be changed. It may have been removed, or only the head can change it.");
}

/** The database holds to this too, in create_invite and join_family. */
export const MAX_PEOPLE = 5;
/** People who have joined, and codes still waiting to be used. */
export const placesLeft = (snap: Pick<Snapshot, "members" | "invites">) => Math.max(0, MAX_PEOPLE - snap.members.length - snap.invites.length);

/** The database names each refusal with one word. */
export const REFUSALS: Record<string, string> = {
  bad_code: "That code did not work. It may have been used already, or be more than 7 days old. Ask for a new one.",
  has_family: "You already belong to a family.",
  full: `A family can have up to ${MAX_PEOPLE} people. An unused code keeps a place, so cancel one to make another.`,
  family_full: `This family already has ${MAX_PEOPLE} people, the most a wallet can have. Ask the head of the family.`,
  only_head: "Only the head of the family can do that.",
  last_head: "A family needs at least one head. Make someone else the head first.",
  gone: "That has already been removed.",
};
async function call(query: PromiseLike<{ error: { message: string } | null }>) {
  const { error } = await query;
  if (error) throw new Friendly(REFUSALS[error.message] ?? "That could not be saved. Check your connection and try again.");
}

/** Only the parts that were given. Missing ones are left out of the request, so they stay as they are. */
const subRow = (s: Partial<Sub>) => ({
  name: s.name, amount: s.amount, every: s.every, first_on: s.firstOn, settled_on: s.settledOn, checked_on: s.checkedOn, stopping: s.stopping,
  used_by: s.usedBy, category: s.category, lender_id: s.lenderId, account_id: s.accountId,
});

export function familyStore(db: SupabaseClient, userId: string): Store {
  let family = "";
  const purchasesIn = async (month: string): Promise<Purchase[]> => {
    const [rows, moods] = await Promise.all([
      read(
        db.from("purchases").select("id, user_id, label, amount, category, spent_on, bill_id, lender_id, next_statement, account_id")
          .gte("spent_on", month).lt("spent_on", nextMonth(month))
          .order("spent_on", { ascending: false }).order("created_at", { ascending: false }),
      ),
      // The database gives each person only their own moods.
      read(db.rpc("my_moods", { month_start: month }) as PromiseLike<Reply<{ id: string; feeling: Feeling }[]>>),
    ]);
    const felt = new Map(moods.map((m) => [m.id, m.feeling]));
    return rows.map((p) => ({
      id: p.id, userId: p.user_id, label: p.label, amount: Number(p.amount), category: p.category,
      feeling: felt.get(p.id) ?? null, date: p.spent_on, billId: p.bill_id, lenderId: p.lender_id, nextStatement: p.next_statement, accountId: p.account_id,
    }));
  };
  const acceptedIn = async (month: string) => {
    const out = zero();
    for (const t of await read(db.rpc("month_accepted", { month_start: month }) as PromiseLike<Reply<{ category: Category; total: number }[]>>)) out[t.category] = Number(t.total);
    return out;
  };
  const firstDay = async (): Promise<string | null> => (await read(db.from("purchases").select("spent_on").order("spent_on").limit(1)))[0]?.spent_on ?? null;
  const planned = async () => {
    const out = zero();
    for (const b of await read(db.from("baskets").select("category, budget"))) out[b.category as Category] = Number(b.budget);
    return out;
  };
  return {
    sample: false,
    async load() {
      const date = today();
      const members = await read(db.from("members").select("user_id, display_name, role, family_id").order("joined_at"));
      const mine = members.find((m) => m.user_id === userId);
      if (!mine) return null;
      family = mine.family_id;
      const [families, plans, income, budgets, bills, purchases, totals, requests, extra, invites, cash, lenders, topUps, repayments, cardBuys, accounts, balances, moves, subs, skips, kept, toPay, asideRows, big, holdings] = await Promise.all([
        read(db.from("families").select("id, name")),
        read(db.from("plans").select("savings_goal")),
        read(db.from("income").select("id, user_id, label, amount").order("created_at")),
        planned(),
        read(db.from("bills").select("id, label, amount").order("created_at")),
        purchasesIn(monthStart(date)),
        read(db.rpc("month_spending", { month_start: monthStart(date) }) as PromiseLike<Reply<{ category: Category; total: number }[]>>),
        read(
          db.from("requests").select("id, user_id, for_name, label, said, amount, category, status")
            .or(`status.eq.waiting,decided_on.gte.${monthStart(date)}`).order("created_at"),
        ),
        acceptedIn(monthStart(date)),
        read(db.from("invites").select("code, role, expires_at").gt("expires_at", new Date().toISOString()).order("expires_at")),
        read(db.rpc("month_cash", { month_start: monthStart(date) }) as PromiseLike<Reply<{ card_planned: number; card_spent: number; from_purse: number; added: number }[]>>),
        read(db.from("lenders").select("id, kind, name, statement_day, due_day, owed, emi, due_on, finished").order("created_at")),
        read(db.from("top_ups").select("id, source, taken_from, amount, lender_id, into_purse").eq("month", monthStart(date)).order("created_at")),
        read(db.from("repayments").select("id, lender_id, amount, due_on, paid_on, from_purse, account_id").order("paid_on", { ascending: false })),
        read(db.from("purchases").select("id, lender_id, amount, spent_on, next_statement").not("lender_id", "is", null).gte("spent_on", `${Number(date.slice(0, 4)) - 1}${date.slice(4, 7)}-01`)),
        read(db.from("accounts").select("id, bank, name, opening, opened_on, closed").order("main_since", { ascending: false, nullsFirst: false }).order("created_at").order("id")),
        read(db.rpc("account_balances") as PromiseLike<Reply<{ id: string; balance: number }[]>>),
        read(db.from("account_moves").select("id, kind, account_id, to_account_id, amount, label, income_id, moved_on").gte("moved_on", monthStart(date)).order("created_at", { ascending: false })),
        read(db.from("subscriptions").select("id, name, amount, every, first_on, settled_on, checked_on, stopping, used_by, category, lender_id, account_id").order("created_at")),
        read(db.from("skips").select("id, label, amount, category, skipped_on").gte("skipped_on", monthStart(date)).order("created_at", { ascending: false })),
        read(db.rpc("month_kept", { month_start: monthStart(date) }) as PromiseLike<Reply<number>>),
        read(db.from("to_pay").select("id, label, amount, category, due_on").order("due_on").order("created_at")),
        read(db.rpc("month_to_pay", { month_start: monthStart(date) }) as PromiseLike<Reply<{ category: Category; total: number }[]>>),
        read(db.from("big_costs").select("id, label, amount, had, start_on, due_on, paid_on").or(`paid_on.is.null,paid_on.gte.${monthStart(date)}`).order("due_on").order("created_at")),
        read(db.from("savings").select("id, kind, name, amount, as_of").order("created_at")),
      ]);
      const people: Member[] = members.map((m) => ({ id: m.user_id, name: m.display_name, role: m.role }));
      const spent = zero();
      for (const t of totals) spent[t.category] = Number(t.total);
      const aside = zero();
      for (const t of asideRows) aside[t.category] = Number(t.total);
      return {
        date, budgets, spent, limits: plus(budgets, extra),
        me: people.find((p) => p.id === userId)!,
        family: families[0],
        members: people,
        income: income.map((i) => ({ id: i.id, userId: i.user_id, label: i.label, amount: Number(i.amount) })),
        savingsGoal: Number(plans[0]?.savings_goal ?? 0),
        bills: bills.map((b) => ({ id: b.id, label: b.label, amount: Number(b.amount) })),
        purchases,
        requests: requests.map((r) => ({
          id: r.id, userId: r.user_id, forName: r.for_name, label: r.label, said: r.said, amount: Number(r.amount), category: r.category, status: r.status,
        })),
        invites: invites.map((i) => ({ code: i.code, role: i.role, expires: i.expires_at })),
        cash: cash[0] ? { cardPlanned: Number(cash[0].card_planned), cardSpent: Number(cash[0].card_spent), fromPurse: Number(cash[0].from_purse), added: Number(cash[0].added) } : noCash(),
        lenders: lenders.map((l) => ({
          id: l.id, kind: l.kind, name: l.name, statementDay: l.statement_day, dueDay: l.due_day,
          owed: Number(l.owed), emi: l.emi === null ? null : Number(l.emi), dueOn: l.due_on, finished: l.finished,
        })),
        topUps: topUps.map((t) => ({ id: t.id, source: t.source, takenFrom: t.taken_from, amount: Number(t.amount), lenderId: t.lender_id, intoPurse: t.into_purse })),
        repayments: repayments.map((r) => ({ id: r.id, lenderId: r.lender_id, amount: Number(r.amount), dueOn: r.due_on, paidOn: r.paid_on, fromPurse: Number(r.from_purse), accountId: r.account_id })),
        // A Member may own a purchase the head moved to a card. Members do not follow repayments.
        cardBuys: people.find((p) => p.id === userId)!.role === "member" ? [] : cardBuys.map((p) => ({ id: p.id, lenderId: p.lender_id, amount: Number(p.amount), date: p.spent_on, nextStatement: p.next_statement })),
        accounts: accounts.map((a) => ({ id: a.id, bank: a.bank, name: a.name, opening: Number(a.opening), openedOn: a.opened_on, closed: a.closed, balance: Number(balances.find((b) => b.id === a.id)?.balance ?? a.opening) })),
        moves: moves.map((m) => ({ id: m.id, kind: m.kind, accountId: m.account_id, toAccountId: m.to_account_id, amount: Number(m.amount), label: m.label, incomeId: m.income_id, date: m.moved_on })),
        subs: subs.map((s) => ({ id: s.id, name: s.name, amount: Number(s.amount), every: s.every, firstOn: s.first_on, settledOn: s.settled_on, checkedOn: s.checked_on, stopping: s.stopping, usedBy: s.used_by, category: s.category, lenderId: s.lender_id, accountId: s.account_id })),
        skips: skips.map((s) => ({ id: s.id, label: s.label, amount: Number(s.amount), category: s.category, date: s.skipped_on })),
        kept: Number(kept),
        // Paid on another phone a moment ago: the purchase has the same id.
        toPay: toPay.filter((b) => !purchases.some((p) => p.id === b.id)).map((b) => ({ id: b.id, label: b.label, amount: Number(b.amount), category: b.category, dueOn: b.due_on })),
        aside,
        big: big.map((b) => ({ id: b.id, label: b.label, amount: Number(b.amount), had: Number(b.had), startOn: b.start_on, dueOn: b.due_on, paidOn: b.paid_on })),
        holdings: holdings.map((h) => ({ id: h.id, kind: h.kind, name: h.name, amount: Number(h.amount), asOf: h.as_of })),
      };
    },
    async report(month) {
      const [purchases, before, budgets, extra, first] = await Promise.all([
        purchasesIn(month), purchasesIn(monthBefore(month)), planned(), acceptedIn(month), firstDay(),
      ]);
      return { purchases, before, limits: plus(budgets, extra), first };
    },
    async between(from, to) {
      const first = await firstDay();
      return { purchases: await purchasesBetween(purchasesIn, first, from, to, today()), first };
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
    deleteAccount: () => call(db.rpc("delete_account")),
    deleteFamily: () => call(db.rpc("delete_family")),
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
        list.map((p) => ({ id: p.id, family_id: family, label: p.label, amount: p.amount, category: p.category, feeling: p.feeling, spent_on: p.date, bill_id: p.billId, lender_id: p.lenderId, next_statement: p.nextStatement, account_id: p.accountId })),
      );
      if (!error) return;
      if (error.code === "23505" && error.message.includes("purchases_pkey")) return; // The first try did reach the database.
      if (error.code === "23505") throw new Friendly("That bill is already marked as paid this month.");
      throw new Friendly("That could not be saved. Check your connection and try again.");
    },
    editPurchase: (id, e) =>
      change(db.from("purchases").update({ label: e.label, amount: e.amount, category: e.category, feeling: e.feeling, spent_on: e.date, lender_id: e.lenderId, next_statement: e.nextStatement, account_id: e.accountId }).eq("id", id).select("id")),
    removePurchase: (id) => change(db.from("purchases").delete().eq("id", id).select("id")),
    async addSkips(list) {
      const { error } = await db.from("skips").insert(list.map((s) => ({ id: s.id, family_id: family, label: s.label, amount: s.amount, category: s.category })));
      if (error && error.code !== "23505") throw new Friendly("That could not be saved. Check your connection and try again."); // 23505: the first try did arrive.
    },
    async removeSkips(ids) {
      const { error } = await db.from("skips").delete().in("id", ids);
      if (error) throw new Friendly("That could not be saved. Check your connection and try again.");
    },
    async addToPay(b) {
      const { error } = await db.from("to_pay").insert({ id: b.id, family_id: family, label: b.label, amount: b.amount, category: b.category, due_on: b.dueOn });
      if (error && error.code !== "23505") throw new Friendly("That could not be saved. Check your connection and try again."); // 23505: the first try did arrive.
    },
    editToPay: (id, b) => change(db.from("to_pay").update({ label: b.label, amount: b.amount, category: b.category, due_on: b.dueOn }).eq("id", id).select("id")),
    async removeToPay(ids) {
      const { error } = await db.from("to_pay").delete().in("id", ids);
      if (error) throw new Friendly("That could not be saved. Check your connection and try again.");
    },
    setBudget: (category, budget) => change(db.from("baskets").update({ budget }).eq("family_id", family).eq("category", category).select("category")),
    setSavingsGoal: (savings_goal) => change(db.from("plans").update({ savings_goal }).eq("family_id", family).select("family_id")),
    addIncome: (user_id, label, amount) => change(db.from("income").insert({ family_id: family, user_id, label, amount }).select("id")),
    editIncome: (id, edit) => change(db.from("income").update(edit).eq("id", id).select("id")),
    removeIncome: (id) => change(db.from("income").delete().eq("id", id).select("id")),
    addBill: (label, amount) => change(db.from("bills").insert({ family_id: family, label, amount }).select("id")),
    editBill: (id, edit) => change(db.from("bills").update(edit).eq("id", id).select("id")),
    removeBill: (id) => change(db.from("bills").delete().eq("id", id).select("id")),
    async addMoney(lenders, sources) {
      const { error } = await db.rpc("add_money", {
        new_lenders: lenders.map((l) => ({ id: l.id, kind: l.kind, name: l.name, statement_day: l.statementDay, due_day: l.dueDay, owed: l.owed, emi: l.emi, due_on: l.dueOn })),
        sources: sources.map((s) => ({ id: s.id, source: s.source, taken_from: s.takenFrom, amount: s.amount, lender_id: s.lenderId, into_purse: s.intoPurse })),
      });
      if (error && error.code !== "23505") throw new Friendly("That could not be saved. Check your connection and try again."); // 23505: the first try did arrive.
    },
    // Money that was borrowed goes together with the debt it created.
    removeTopUp: (t) => change(t.source === "loan" || t.source === "person"
      ? db.from("lenders").delete().eq("id", t.lenderId!).select("id") : db.from("top_ups").delete().eq("id", t.id).select("id")),
    editLender: (l) => change(db.from("lenders").update({ name: l.name, statement_day: l.statementDay, due_day: l.dueDay, owed: l.owed, emi: l.emi, due_on: l.dueOn, finished: l.finished }).eq("id", l.id).select("id")),
    removeLender: (id) => change(db.from("lenders").delete().eq("id", id).select("id")),
    async addRepayment(r) {
      const { error } = await db.from("repayments").insert({ id: r.id, family_id: family, lender_id: r.lenderId, amount: r.amount, due_on: r.dueOn, from_purse: r.fromPurse, account_id: r.accountId ?? null });
      if (error && error.code !== "23505") throw new Friendly("That could not be saved. Check your connection and try again.");
    },
    removeRepayment: (id) => change(db.from("repayments").delete().eq("id", id).select("id")),
    async addAccount(a) {
      const { error } = await db.from("accounts").insert({ id: a.id, family_id: family, bank: a.bank, name: a.name, opening: a.opening });
      if (error && error.code !== "23505") throw new Friendly("That could not be saved. Check your connection and try again.");
    },
    editAccount: (id, edit) => change(db.from("accounts").update(edit).eq("id", id).select("id")),
    setMainAccount: (id) => change(db.from("accounts").update({ main_since: new Date().toISOString() }).eq("id", id).select("id")),
    closeAccount: (id, closed) => change(db.from("accounts").update({ closed }).eq("id", id).select("id")),
    removeAccount: (id) => change(db.from("accounts").delete().eq("id", id).select("id"), USED_ACCOUNT),
    async addMove(m) {
      const { error } = await db.from("account_moves").insert({ id: m.id, family_id: family, kind: m.kind, account_id: m.accountId, to_account_id: m.toAccountId, amount: m.amount, label: m.label, income_id: m.incomeId });
      if (!error || (error.code === "23505" && error.message.includes("pkey"))) return;
      throw new Friendly(error.code === "23505" ? "That income is already marked as received this month." : "That could not be saved. Check your connection and try again.");
    },
    removeMove: (id) => change(db.from("account_moves").delete().eq("id", id).select("id")),
    async addSub(s) {
      const { error } = await db.from("subscriptions").insert({ id: s.id, family_id: family, ...subRow(s) });
      if (error && error.code !== "23505") throw new Friendly("That could not be saved. Check your connection and try again."); // 23505: the first try did arrive.
    },
    editSub: (id, edit) => change(db.from("subscriptions").update(subRow(edit)).eq("id", id).select("id")),
    removeSub: (id) => change(db.from("subscriptions").delete().eq("id", id).select("id")),
    async addBig(b) {
      const { error } = await db.from("big_costs").insert({ id: b.id, family_id: family, label: b.label, amount: b.amount, had: b.had, start_on: b.startOn, due_on: b.dueOn });
      if (error && error.code !== "23505") throw new Friendly("That could not be saved. Check your connection and try again."); // 23505: the first try did arrive.
    },
    editBig: (id, b) => change(db.from("big_costs").update({ label: b.label, amount: b.amount, had: b.had, start_on: b.startOn, due_on: b.dueOn, paid_on: b.paidOn }).eq("id", id).select("id")),
    removeBig: (id) => change(db.from("big_costs").delete().eq("id", id).select("id")),
    async addHolding(h) {
      const { error } = await db.from("savings").insert({ id: h.id, family_id: family, kind: h.kind, name: h.name, amount: h.amount });
      if (error && error.code !== "23505") throw new Friendly("That could not be saved. Check your connection and try again."); // 23505: the first try did arrive.
    },
    editHolding: (id, h) => change(db.from("savings").update({ kind: h.kind, name: h.name, amount: h.amount, as_of: today() }).eq("id", id).select("id")),
    removeHolding: (id) => change(db.from("savings").delete().eq("id", id).select("id")),
    settleSub: (sub, due, purchase) => call(db.rpc("settle_subscription", { sub, due, purchase })),
    correctBalance: (account, actual) => call(db.rpc("correct_balance", { account, actual })),
  };
}
