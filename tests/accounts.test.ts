import { describe, expect, it } from "vitest";
import { sampleStore } from "../lib/sample";
import { saveRows, spokenPaid } from "../lib/save";
import { purseOf } from "../lib/snap";
import { type Account, balanceOf, type Move, namedAccount, readAccount, saysCash } from "../lib/accounts";

const acc = (id: string, bank: string, name = bank): Account => ({ id, bank, name, opening: 1000, openedOn: "2026-12-10", balance: 0, closed: false });
const move = (kind: Move["kind"], amount: number, accountId = "a", toAccountId: string | null = null): Move => ({ id: kind, kind, accountId, toAccountId, amount, label: "", incomeId: null, date: "2026-12-12" });

describe("bank balances", () => {
  it("adds what came in and takes off what went out", () => {
    const h = {
      moves: [move("income", 5000), move("in", 200), move("out", 100), move("transfer", 1500, "a", "b"), move("correct", -50)],
      purchases: [{ id: "1", accountId: "a", amount: 300.5, date: "2026-12-10" }, { id: "2", accountId: "a", amount: 999, date: "2026-12-09" }, { id: "3", accountId: null, amount: 70, date: "2026-12-12" }],
      repayments: [{ id: "4", accountId: "a", amount: 400, paidOn: "2026-12-15" }],
    };
    expect(balanceOf(acc("a", "HDFC"), h)).toBe(3849.5); // The one from before the opening balance is already in it.
    expect(balanceOf(acc("b", "SBI"), h)).toBe(2500);
  });
  it("takes a name and a balance, and never an account number", () => {
    expect(readAccount(" HDFC ", "", "12,500.50")).toEqual({ bank: "HDFC", name: "HDFC", opening: 12500.5 });
    expect(readAccount("SBI", "House", "-200")).toEqual({ bank: "SBI", name: "House", opening: -200 });
    expect(readAccount("SBI", "50100 2345 6789", "0")).toMatch(/never the account number/);
    expect(readAccount("", "x", "0")).toMatch(/bank's name/);
    expect(readAccount("SBI", "", "")).toMatch(/how much/);
  });
});

describe("the account a sentence names", () => {
  const all = [acc("h", "HDFC Bank", "Salary account"), acc("s", "SBI", "House savings"), acc("i", "Indian Bank")];
  const id = (s: string, list = all) => namedAccount(s, list)?.id ?? null;
  it("knows a bank or the family's own name for it", () => {
    expect([id("Paid 500 from HDFC for petrol"), id("HDFC-la irundhu 500 petrol"), id("HDFCல petrol 500"), id("SBI से 200 की सब्ज़ी"), id("Vegetables 300 from house savings")]).toEqual(["h", "h", "h", "s", "s"]);
  });
  it("does not mistake everyday words for a bank", () => {
    expect([id("Indian food 200"), id("Milk 60"), id("Food from Indian Bank 200")]).toEqual([null, null, "i"]);
  });
  it("does not guess between two accounts at one bank", () => {
    const two = [acc("1", "HDFC", "Salary"), acc("2", "HDFC", "Kids")];
    expect([id("Petrol 500 from HDFC", two), id("Petrol 500 from HDFC kids", two)]).toEqual([null, "2"]);
  });
  it("knows cash", () => { expect([saysCash("Paid 50 cash"), saysCash("नकद 50"), saysCash("cashew 50")]).toEqual([true, true, false]); });
});

describe("accounts in the sample family", () => {
  const coffee = (id: string, paid?: { lenderId: string | null; accountId: string | null }) => ({ id, paid, item: { kind: "purchase" as const, label: "Coffee", amount: 100, category: "food" as const, feeling: null } });
  it("takes a purchase from the named account, cash from none, and moves money without spending it", async () => {
    const store = sampleStore();
    const a = (await store.load())!;
    const [main, house] = a.accounts;
    expect([spokenPaid("Coffee 100", a), spokenPaid("Coffee 100 from SBI", a), spokenPaid("Coffee 100 cash", a), spokenPaid("Coffee 100 by credit card", a)].map((x) => [x.paid.accountId, x.paid.lenderId, x.said]))
      .toEqual([[main.id, null, false], [house.id, null, true], [null, null, true], [null, a.lenders[0].id, true]]);
    await saveRows(store, [coffee("1", { lenderId: null, accountId: house.id }), coffee("2", { lenderId: null, accountId: null })], a);
    await store.addMove({ id: "t", kind: "transfer", accountId: house.id, toAccountId: main.id, amount: 1000, label: "", incomeId: null });
    const b = (await store.load())!;
    expect(b.accounts.map((x) => x.balance)).toEqual([main.balance + 1000, house.balance - 1100]);
    expect(purseOf(a).left - purseOf(b).left).toBe(200); // Moving money is not spending.
    await store.correctBalance(main.id, 5);
    await store.setMainAccount(house.id);
    expect((await store.load())!.accounts.map((x) => [x.id, x.balance])).toEqual([[house.id, house.balance - 1100], [main.id, 5]]);
    await expect(store.removeAccount(house.id)).rejects.toThrow(/Close it/);
  });
  it("hides accounts from a Member, whose purchase still comes out of the main one", async () => {
    const store = sampleStore();
    const head = (await store.load())!;
    store.viewAs!(head.members[2].id);
    const seen = (await store.load())!;
    expect([seen.accounts, seen.moves]).toEqual([[], []]);
    await saveRows(store, [coffee("3")], seen);
    store.viewAs!(head.me.id);
    expect((await store.load())!.accounts[0].balance).toBe(head.accounts[0].balance - 100);
    await expect(store.removeMember(head.members[2].id)).resolves.toBeUndefined();
    expect((await store.load())!.accounts[0].balance).toBe(head.accounts[0].balance - 100);
  });
});
