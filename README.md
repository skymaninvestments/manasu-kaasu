# Ask My Wallet

**The family budget you can talk to,** in Tamil, Hindi, Telugu, Kannada, Malayalam and English.

### [Open the app: askmywallet.com](https://askmywallet.com)

### [Watch the demo (94 seconds)](https://www.youtube.com/shorts/9RqirFyALEw)

![Ask My Wallet: Can we afford it? Just ask.](app/opengraph-image.png)

Most money apps tell you what you spent after it is gone. Ask My Wallet answers first. Ask "2,500 ரூபாக்கு ஷூ வாங்கலாமா?" (shall I buy shoes for 2,500 rupees?) and it says aloud what that would leave in the shopping basket and in the family's wallet.

Built for the Sarvam Year-End Hackathon 2026, Save More Money track. `manasu-kaasu` is the project's internal name.

## New on 27 December

- **Pay the card bill in full, in part, or only the minimum?** Someone who tried the app asked for this on X. Ask aloud, or tap the bill under Repayments. The wallet compares the bill with what is in the bank after this month's needs, shows the interest on whatever stays unpaid, and says whether savings such as a fixed deposit could cover the rest. The app does the sums, and it never tells anyone to sell an investment.

## New on 26 December

- **Small UPI payments, all at once.** Choose a screenshot of your payment history. Document AI reads each payment, you say which account it came from, and each one goes into its basket. Money received goes into the account you pick.
- **Snap a bill, pay it later.** The bill waits with its last date, and "a day is safe" already leaves that money out.
- **Big costs ahead.** Insurance, a festival or a trip: see what to set aside each month, and whether the plan has room.
- **Kept by asking first.** Ask, decide not to buy, and see how much stayed in the wallet this month.
- **Three more languages, and one voice.** Telugu, Kannada and Malayalam joined Tamil, Hindi and English. Every answer is spoken in the maker's own cloned voice.

We chose UPI history and Big costs ahead after reading over 5,000 app store reviews of budgeting apps. Unrecorded small payments and big, irregular costs were among the most common complaints.

## Try it in one minute

No sign-up needed. Open [askmywallet.com](https://askmywallet.com) on a phone, tap **Try a sample family**, then:

1. Tap the big mic and say **"Auto 120, coffee 40"**. Two cards appear, each in the right basket. Tap **Add**.
2. Tap the mic again and ask **"2,500 ரூபாக்கு ஷூ வாங்கலாமா?"**, **"2500 के जूते ले लूँ क्या?"** or **"Can we buy shoes for 2,500?"** The answer is spoken.
3. Tap **Take the tour** for a quick look around. Home shows one reminder at a time: tap **1 of 2** until you see **Still using Netflix?**, then tap it to see what a forgotten subscription costs in a year.
4. Ask **"How much is left for food?"**, **"போன மாசம் எவ்வளவு செலவாச்சு?"** or **"How much can we spend today?"**
5. Tap the mic, then **Try a sample bill**, or **Snap a bill** and use one of your own. Check the card, then add it.
6. Tap the mic, then **UPI history**, then **Try a sample list**. Untick what you don't want, then add the rest together.
7. Ask before buying, then tap **Not buying**. The amount joins **Kept by asking first**, under **Plan**.
8. Open **Requests** in the bar at the bottom and accept or reject what the family asked for. Use the list at the top to see the app as Meena, Arun or Divya.

You can type instead of speaking anywhere there is a mic.

## What it does

- **Plan together.** Income, six baskets, bills and a savings goal. The purse shows what is left and how much a day is safe.
- **Ask before buying.** The answer covers both the basket and the whole wallet. It gives the numbers, not advice.
- **Ask about your money.** What is left, what was spent this month or last month, how much a day is safe, and what is set aside for savings. If it has no answer, it says so.
- **Kept by asking first.** Tap "Not buying" after asking, and the amount joins the month's total. It counts only if the wallet could have paid, asking twice counts once, and buying it later takes it off. Each person sees only their own list; the family shares one total.
- **Snap a bill.** Take a photo, and the shop, amount, date and basket are filled in for you to check. If the last date to pay is still ahead, it shows whether the bill fits before you pay. The photo is not kept by the app.
- **UPI history.** Choose a screenshot of your payment list from any UPI app, and add the small payments together. Say which account paid, for all of them or one by one. Money received is listed too, and goes into the account you choose. Failed payments are left out, and one that seems to be in the wallet already starts without a tick. The screenshot is not kept by the app.
- **Bills to pay.** Tap "Pay later" and the bill waits with its last date. If it is due this month, "a day is safe" leaves that money out at once, so paying it changes nothing. The nearest payment stays on the home screen and asks "Paid?" when the date is close. Reminders show inside the app only.
- **Big costs ahead.** Enter insurance, a festival or a trip and when it is needed. The wallet works out what to set aside each month, says whether the plan has room, and keeps that money out of "Money left". It stays in your own account.
- **Family requests.** A child or partner asks by voice. The head sees what saying yes does to the plan, then accepts or rejects.
- **Your reports.** Any month, quarter, financial year (April to March) or dates you choose: where it went, month by month, the biggest purchases, and how you felt when you spent. A month also shows each basket against its budget and the month before, and can be heard in six languages. Download any of them as a PDF or spreadsheet. Your moods are yours: the database gives them to nobody else, not even the head.
- **Subscriptions.** Shows the yearly cost, asks "Still using it?" before each renewal, and keeps a list to cancel. It cannot cancel anything itself.
- **Borrowed money.** When a plan runs short, choose where the money comes from. Cards, loans, and family or friends each get a pay-back date.
- **Bank accounts.** Give an opening balance, and spending, income and repayments move it. The app is not connected to any bank.
- **Up to five people.** The head invites them with codes that work once. The database holds the limit, so no screen can get around it.
- **Private inside the family.** Members see only their own purchases and requests, never income, accounts or subscriptions.

## How Sarvam is used

| Product | Model | What it does here |
|---|---|---|
| Speech to text | Saaras, `saaras:v4` | Hears Tamil, Hindi, Telugu, Kannada, Malayalam and English, mixed freely, with shop names and money words given as hints |
| Language model | Sarvam 105B, `sarvam-105b` | Turns one sentence into a list: bought, thinking of buying, request, or budget. If there is no amount, a second reading works out which question about the family's money was asked |
| Document AI | Extract, `/doc-ai/v1/job/extract` | Reads the shop, total, dates and kind of purchase from a photo of a bill, and every payment from a screenshot of a UPI history |
| Voice cloning | Instant voice cloning, `/voices/clone` | Speaks every answer in one voice across all six languages. It is a copy of the maker's own voice, made from 15 seconds of speech, with a second copy from their Tamil talk for Tamil |
| Text to speech | Bulbul, `bulbul:v4-flash` | Takes over with a ready-made voice if the copy fails or takes more than five seconds |

```mermaid
flowchart LR
  A[You speak] --> B[Saaras: words]
  B --> C[Sarvam 105B: items]
  P[You snap a bill or choose a UPI screenshot] --> Q[Document AI: shops, amounts, dates]
  Q --> D
  C --> D[Code: checks and maths]
  D --> E[You confirm]
  D --> F[Cloned voice, or Bulbul: spoken answer]
```

**The model never does the maths.** It only reads the sentence or the bill. Code checks every field, works out every amount and date, and fills the numbers into fixed sentences, so the voice always matches the screen. Nothing is saved until you confirm.

## How well it works

- **Understanding:** in typed tests, 36 or 37 of 40 sentences are read fully right, depending on the run, plus all 24 in a second set and all 22 in a set that tells a question ("Can we buy this?") from a request ("I need this"). The three steady misses are Tamil or Hindi number words typed in English letters. Run them with `npm run eval`, `npm run eval -- extra` and `npm run eval -- questions`, a minute apart, because Sarvam allows 60 sentences a minute.
- **Telugu, Kannada and Malayalam:** 66 sentences spoken by computer voices go through the whole path, from sound to basket; 65 are read fully right (`tests/south-phrases.json`). Spoken amounts were checked in all six languages by listening back to them.
- **Speech:** the [`/test` page](https://askmywallet.com/test) scores 40 spoken phrases on a real phone.
- **Questions about money:** 36 of 36 typed questions and look-alikes in six languages are sorted correctly (`npm run eval:look`).
- **Bills:** eight made-up bills, in English, Tamil, Hindi, Telugu, Kannada and Malayalam and one of them a dim, tilted photo, all gave the right amount and basket, most in about four seconds. One Telugu shop name came back with one vowel different. Crumpled and handwritten bills have not been tested.
- **UPI history:** two made-up lists with 18 payments were read fully right: name, amount, date, basket, and paid, received or failed. It usually takes 4 to 20 seconds, and once took over 25. Three real screenshots, from PhonePe, Paytm and Google Pay and two of them in dark mode, were also read right: all 18 payments shown in full. A payment cut off at the edge of the picture can be misread, so one without a date starts without a tick.
- **Money rules:** 324 automated tests cover the sums, dates, repayments, reports and wording.
- **Privacy rules:** `supabase/tests` holds 266 database checks on who can see and change what.

## Run it on your computer

You need Node 24 and a [Sarvam API key](https://indus.sarvam.ai/key-management).

1. Get the code and install it:
   ```bash
   git clone https://github.com/skymaninvestments/manasu-kaasu.git
   cd manasu-kaasu
   npm install
   ```
2. Copy `.dev.vars.example` to `.dev.vars` and put your key in it. Git ignores that file.
   ```bash
   cp .dev.vars.example .dev.vars
   ```
3. Start it, then open http://localhost:8795 and tap **Try a sample family**.
   ```bash
   npm run dev
   ```

The sample family needs no database. `npm run dev` serves a finished build, so run it again after changing the code.

| Command | What it does |
|---|---|
| `npm test` | Runs the automated tests |
| `npm run typecheck` | Checks types in the app and the server |
| `npm run eval` | Sends the 40 test sentences to the running app; uses a few credits |

### Your own accounts and database

Sign-in uses the project's own Supabase database. To use yours, create a free [Supabase](https://supabase.com) project, run the files in `supabase/migrations` in number order in its SQL editor, then put your project's address and publishable key in `lib/supabase.ts`.

### Put it online

The app runs as one Cloudflare Worker. In `wrangler.jsonc`, change `name` and remove `routes`, which point to askmywallet.com. Then:

```bash
npx wrangler secret put SARVAM_API_KEY
```
```bash
npx next build && npx wrangler deploy
```

## How it is built

- **App:** Next.js and TypeScript, built as static files. `app` holds the screens and `lib` the money rules.
- **Server:** `worker` holds the Cloudflare Worker. It keeps the Sarvam key secret and limits use per minute and per day, so a public link cannot drain the credits.
- **Data:** Supabase (Postgres) in Mumbai. The database itself decides what each family member can see.

## Your data

The app never asks for a card number, account number, expiry date or CVV. People can delete their own account, and the head can delete the whole family. Read the [privacy](https://askmywallet.com/privacy), [data](https://askmywallet.com/data-policy) and [deletion](https://askmywallet.com/delete-data) pages.
