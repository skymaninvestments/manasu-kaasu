# Ask My Wallet

**The family budget you can talk to,** in Tamil, Hindi and English.

[Open the app](https://askmywallet.com) (`manasu-kaasu` is the project's internal name)

A family plans its month together, everyone can ask for what they need, and the app says before the money is spent whether the family can afford it.

Being built for the Sarvam Year-End Hackathon, December 25–30, 2026 (Save More Money track). Setup steps and a live link will be added as the app takes shape.

## Run it on your computer

You need Node 24 and a [Sarvam](https://indus.sarvam.ai) API key.

1. `npm install`
2. Copy `.dev.vars.example` to `.dev.vars` and put your key in it. Git ignores that file.
3. `npm run dev`, then open http://localhost:8795

Other commands: `npm test`, `npm run typecheck`, and `npm run eval` (sends 40 test sentences to the running app; uses a few credits).

## How it works

- **First page:** explains the app before sign-up. Its picture and voice clips are ready-made, so visitors use no Sarvam credits until they try the sample family.
- **Your data:** privacy, data and deletion pages at `/privacy`, `/data-policy` and `/delete-data`. People can delete their own account in the app, and the head can delete the whole family.
- **Speech to text:** Saaras (`saaras:v4`)
- **Understanding:** Sarvam 105B turns the sentence into a list of items. Code checks every field and does all the maths.
- **Borrowed money:** when a plan runs short, the head chooses where the money comes from. Cards, loans and family or friends each get a pay-back date, and each month's plan keeps that money aside once. The app never asks for a card number.
- **Bank accounts:** each account has a name you choose and an opening balance. Purchases, bills, income and repayments move the balance, which is always worked out from the entries. The app is not connected to any bank and never asks for an account number.
- **Subscriptions:** say "Netflix 649 every month on the 12th". The app adds up the yearly cost and asks "Still using it?" a few days before each renewal. Code works out the dates; it cannot cancel anything itself.
- **A mic on every screen:** Home has the big one. Everywhere else a small floating mic opens a sheet, records, and leaves you on the same page.
- **Voice:** Bulbul (`bulbul:v4-flash`) reads answers and the month summary. The phone sends only numbers; the server writes the sentence from fixed wording.
- **Server:** one Cloudflare Worker serves the app, keeps the key secret and limits use per minute and per day.

The `/test` page scores 40 spoken phrases in Tamil, Hindi and English on a real phone.
