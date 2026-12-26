import { expect, test } from "vitest";
import { readItems } from "../lib/items";

const amount = (sentence: string, quantity: number, unit_amount: number) =>
  readItems({ items: [{ kind: "purchase", label: "Thing", quantity, unit_amount, category: "food" }] }, sentence).items[0].amount;

test.each([["ரெண்டு coffee 30", 2, 30], ["3 idli 45", 3, 45], ["do chai 30 rupaye", 2, 30], ["two teas 30", 2, 30], ["ரெண்டு சட்டை 1200", 2, 1200], ["2 person dinner 900", 2, 900], ["aam 3 kilo 300", 3, 300], ["ரெண்டு கிலோ தக்காளி 80", 2, 80], ["3 kg rice ₹180", 3, 180], ["రెండు కాఫీ 30", 2, 30], ["2 coffee ₹30 ಕೊಟ್ಟೆ", 2, 30]])(
  "a count and one price is the total: %s", (say, count, price) => expect(amount(say, count, price)).toBe(price));

test.each([["two shirts, 500 each", 2, 500], ["ரெண்டு சட்டை, ஒண்ணு 600", 2, 600], ["Paal rendu packet, onnu muppadhu rooba", 2, 30], ["do samose, ek ka 15", 2, 15], ["दो समोसे, एक का 15", 2, 15], ["4 tickets 150 per ticket", 4, 150], ["ரெண்டு கிலோ தக்காளி, ஒரு கிலோ 40", 2, 40], ["Teen kilo aam liye, sau rupaye kilo", 3, 100], ["3 kilo mangoes, ₹100 a kilo", 3, 100], ["ரெண்டு கிலோ தக்காளி, கிலோ 40", 2, 40], ["2 shirt, 1-ಕ್ಕೆ 600.", 2, 600], ["2 shirt ഒന്നിന് ₹600.", 2, 600], ["2 షర్టులు, ఒక్కోటి 600", 2, 600], ["3 kilo tomato, ಕಿಲೋಗೆ 40", 3, 40], ["3 kg-ల టమాటాలు, ₹40/kg.", 3, 40]])(
  "a price for one is multiplied: %s", (say, count, price) => expect(amount(say, count, price)).toBe(count * price));
