// Asks the running app questions about the family's money, and checks which question it heard. Uses about two Sarvam calls each.
import { readFileSync } from "node:fs";
const base = process.env.BASE ?? "http://localhost:8795";
const list = JSON.parse(readFileSync(new URL("../tests/look-phrases.json", import.meta.url), "utf8"));
const queue = [...list], wrong = [];
await Promise.all(Array.from({ length: 2 }, async () => {
  for (let p; (p = queue.shift()); ) {
    const [say, want] = p;
    const res = await fetch(`${base}/api/understand`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: say }) });
    const { question: q, error } = await res.json();
    const got = error ? `error: ${error.message}` : !q ? "none" : q === "other" ? "other" : [q.ask, ["left", "spent"].includes(q.ask) && (q.category ?? "all"), q.lastMonth && "last", q.mine && "me"].filter(Boolean).join(" ");
    if (got !== want) wrong.push(`${say}\n   wanted ${want}, got ${got}`);
    await new Promise((done) => setTimeout(done, 1000));
  }
}));
console.log(wrong.join("\n"));
console.log(`Passed ${list.length - wrong.length}/${list.length}.`);
