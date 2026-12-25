// Sends the 40 phrases (or, with "extra", 24 others kept aside to check we did not overfit, or, with "questions", 22 that tell "can we buy this?" from "I need this") as text to a running local server and scores the replies.
// Checks understanding only. Speech is checked on the /test page.
import { readFileSync } from "node:fs";
import { score } from "../lib/score.ts";

const base = process.env.BASE ?? "http://localhost:8795";
const file = process.argv.includes("extra") ? "../tests/extra-phrases.json" : process.argv.includes("questions") ? "../tests/question-phrases.json" : "../lib/phrases.json";
const phrases = JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));
const results = [];
const queue = [...phrases];

await Promise.all(Array.from({ length: 4 }, async () => {
  for (let p; (p = queue.shift()); ) {
    const res = await fetch(`${base}/api/understand`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: p.say }),
    });
    const heard = await res.json();
    results.push(res.ok ? { p, heard, ...score(p, heard) } : { p, error: heard.error?.message ?? String(res.status) });
  }
}));

results.sort((a, b) => a.p.id - b.p.id);
for (const r of results) {
  if (r.error) console.log(`${r.p.id} ERROR ${r.error}`);
  else if (!r.passed || r.feelingRight === false) {
    console.log(`${r.p.id} ${r.passed ? "feeling" : "WRONG"}: ${r.p.say}\n   got ${JSON.stringify(r.heard.items)}`);
  }
}
const scored = results.filter((r) => r.p.feelingScored);
console.log(`Passed ${results.filter((r) => r.passed).length}/${phrases.length}. Feeling right ${scored.filter((r) => r.feelingRight).length}/${scored.length}. Errors ${results.filter((r) => r.error).length}.`);
