import { afterEach, describe, expect, it, vi } from "vitest";
import { billDate, fitText, mayBeUnpaid, readBill } from "../lib/bill";
import { sampleStore } from "../lib/sample";
import { saveRows } from "../lib/save";
import { understandBill } from "../worker/bill";

const good = { shop: "Sri Murugan Stores", total: 900, date: "2026-12-24", due_date: null, category: "groceries" };

describe("a bill read from a photo", () => {
  it("becomes one purchase", () => {
    expect(readBill(good)).toEqual({ item: { kind: "purchase", label: "Sri Murugan Stores", amount: 900, category: "groceries", feeling: null }, date: "2026-12-24", due: null });
  });
  it("trusts nothing in the reply", () => {
    expect(readBill({ ...good, total: -5 })!.item.amount).toBeNull();
    expect(readBill({ ...good, total: 5e9 })!.item.amount).toBeNull();
    expect(readBill({ ...good, total: "900" })!.item.amount).toBeNull();
    expect(readBill({ ...good, category: "crypto" })!.item.category).toBe("bills_other");
    expect(readBill({ ...good, date: "2026-02-31", due_date: "soon" })).toMatchObject({ date: null, due: null });
    expect(readBill({ ...good, shop: "TANGEDCO 0123 4567 8901" })!.item.label).toBe("TANGEDCO");
    for (const none of [null, "text", {}, { shop: "", total: null }]) expect(readBill(none)).toBeNull();
  });
  it("goes in on its own date this month or last, or else today", () => {
    const on = (date: string | null) => billDate({ ...readBill(good)!, date }, "2026-12-26");
    expect([on("2026-12-24"), on("2026-11-30"), on("2026-10-30"), on("2026-12-27"), on(null)]).toEqual(["2026-12-24", "2026-11-30", "2026-12-26", "2026-12-26", "2026-12-26"]);
  });
  it("may be unpaid until its last date has passed", () => {
    const due = (d: string | null) => mayBeUnpaid({ ...readBill(good)!, due: d }, "2026-12-26");
    expect([due("2027-01-05"), due("2026-12-26"), due("2026-12-20"), due(null)]).toEqual([true, true, false, false]);
  });
  it("says whether it fits, and a card leaves the wallet alone", () => {
    expect(fitText(2340, 3000, 9230, "Bills and other", false)).toEqual({ text: "If you pay it now: ₹660 left in Bills and other, ₹6,890 left in the wallet.", short: false });
    expect(fitText(2340, 0, 9230, "Bills and other", true)).toEqual({ text: "If you pay it now: ₹2,340 over in Bills and other, ₹9,230 left in the wallet.", short: true });
  });
  it("is saved on the date it was given", async () => {
    const store = sampleStore();
    const snap = (await store.load())!;
    const date = `${snap.date.slice(0, 8)}01`;
    const [bought] = await saveRows(store, [{ id: crypto.randomUUID(), item: readBill(good)!.item, date }], snap);
    expect(bought).toMatchObject({ date, amount: 900 });
  });
});

describe("asking Sarvam to read it", () => {
  afterEach(() => vi.unstubAllGlobals());
  const photo = new Blob(["x"], { type: "image/jpeg" });
  const replies = (...list: unknown[]) => { const f = vi.fn(async (_url: string) => Response.json(list.length > 1 ? list.shift() : list[0])); vi.stubGlobal("fetch", f); return f; };
  it("waits until it is done", async () => {
    const f = replies({ job_id: "j1" }, { status: "processing" }, { status: "completed" }, { result: good });
    expect((await understandBill("k", photo, [0, 0, 0])).item.amount).toBe(900);
    expect(f.mock.calls.map(([url]) => url.split("/job/")[1])).toEqual(["extract", "j1/status", "j1/status", "j1/results?format=json"]);
  });
  it("explains a photo with no bill, a refusal, and a long wait", async () => {
    replies({ job_id: "j1" }, { status: "completed" }, { result: { shop: null, total: null } });
    await expect(understandBill("k", photo, [0])).rejects.toMatchObject({ code: "no_bill" });
    replies({ job_id: "j1" }, { status: "failed" });
    await expect(understandBill("k", photo, [0])).rejects.toMatchObject({ code: "no_bill" });
    replies({ job_id: "j1" }, { status: "processing" });
    await expect(understandBill("k", photo, [0, 0])).rejects.toMatchObject({ code: "slow_bill" });
  });
});
