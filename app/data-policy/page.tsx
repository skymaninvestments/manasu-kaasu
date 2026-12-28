import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Policy } from "../Policy";

export const metadata: Metadata = { title: "Data policy · Ask My Wallet", description: "Every kind of data Ask My Wallet uses, why, who sees it and how long it is kept.", alternates: { canonical: "/data-policy" } };

function Data({ name, why, who, kept, children }: { name: string; why: string; who: string; kept: string; children: ReactNode }) {
  return (
    <div className="data">
      <h3>{name}</h3>
      <p>{children}</p>
      <dl><dt>Why</dt><dd>{why}</dd><dt>Who sees it</dt><dd>{who}</dd><dt>Kept</dt><dd>{kept}</dd></dl>
    </div>
  );
}

export default function DataPolicy() {
  const all = "Until you delete it, or the account or family it belongs to";
  return (
    <Policy at="/data-policy" updated="28 December 2026" title="Data policy" short={<p>This page lists what data we use and how. If something isn&apos;t listed here, we don&apos;t collect it on purpose. The <a href="/privacy">privacy policy</a> covers your rights and the companies we work with.</p>}>
      <section>
        <h2>What you give us</h2>
        <Data name="Sign-in details" why="To let you in, and nobody else" who="Only us and Supabase" kept="Until you delete your account">Email address, and a scrambled password we cannot read.</Data>
        <Data name="Family and roles" why="So each person sees only what they should" who="Your family" kept={all}>Family name, the names people choose, and who is the head, a partner or a member. Unused invite codes stop working after 7 days.</Data>
        <Data name="Income, bills and savings goal" why="To work out how much can be planned" who="The head and partner" kept={all}>The names and amounts you enter.</Data>
        <Data name="Purchases" why="To show what is left in each basket" who="The head, the partner and the person who bought it. Members see only the basket totals of others" kept={all}>What it was, the amount, basket, date and how it was paid. A feeling is saved only if you say or choose one, and only you can see it, not even the head.</Data>
        <Data name="Things you chose not to buy" why="To show what you kept by asking first" who="Only you. Your family sees one total for everyone together" kept={all}>What it was, the amount, basket and date, saved only when you tap &ldquo;Not buying&rdquo;.</Data>
        <Data name="Requests" why="So the head can decide" who="The head, the partner and the person who asked" kept={all}>What is needed, the amount, whom it is for, and the sentence you said or typed.</Data>
        <Data name="Bills to pay" why="To remind you before the last date and keep that money aside" who="The head, the partner and the person who added it. Members see only what it does to the daily amount" kept="Until you pay or remove it, or the account or family it belongs to is deleted">What it is for, the amount, basket and last date. A paid bill becomes a purchase.</Data>
        <Data name="Big costs ahead" why="To work out how much to set aside each month" who="The head and partner" kept="Until you remove it, or the family is deleted">What it is for, the amount, the date it is needed, what is set aside and when it was paid.</Data>
        <Data name="Savings and investments" why="To show whether they could cover a card bill" who="The head and partner" kept={all}>The kind, a name you choose, and what you say it is worth. Never an account or folio number.</Data>
        <Data name="Bank accounts and cards" why="To follow balances and repayment dates" who="The head and partner" kept={all}>The bank&apos;s name, a name you choose, the balance you enter, money moved, and a card&apos;s statement and payment days. Never the number, expiry, CVV or PIN.</Data>
        <Data name="Subscriptions" why="To show what they cost and ask before each renewal" who="The head and partner" kept={all}>The name, price, renewal date, who uses it and how it is paid.</Data>
        <Data name="Borrowed money" why="To remind you what to pay back and when" who="The head and partner" kept={all}>Who or what it came from, the amount, dates and repayments.</Data>
      </section>
      <section>
        <h2>What passes through and isn&apos;t kept by us</h2>
        <Data name="Voice recordings" why="To turn speech into words" who="Sarvam" kept="Not kept by us. Sarvam follows its own policy">Up to 25 seconds, recorded only after you tap the mic.</Data>
        <Data name="Photos of bills" why="To read the shop, total and dates" who="Sarvam" kept="Not kept by us. Sarvam says it keeps documents for 8 days">One photo at a time, only after you choose it. Location details are left out before it is sent.</Data>
        <Data name="Screenshots of your UPI history" why="To list the payments, so you can choose which to add" who="Sarvam" kept="Not kept by us. Sarvam says it keeps documents for 8 days">One screenshot at a time, only after you choose it. It can show names of people you paid. Only the ones you tick are saved, as purchases or as money received in an account. Phone numbers and UPI IDs are left out.</Data>
        <Data name="Sentences you say or type" why="To find the items and amounts" who="Sarvam" kept="Not kept by us, except in a family request">Your words, without your name or email address attached.</Data>
        <Data name="Spoken answers" why="To read the answer aloud" who="Sarvam" kept="Not kept by us">Only the language, basket names, amounts and dates in the answer.</Data>
      </section>
      <section>
        <h2>What is collected automatically</h2>
        <Data name="Voice use count" why="To stop misuse of the voice service" who="Only us and Cloudflare" kept="Cleared the next time anyone uses voice on a later day">A count linked to a scrambled form of your internet address, never the address itself.</Data>
        <Data name="Technical logs" why="To deliver the site and keep it safe" who="Cloudflare and Supabase, and us when fixing a problem" kept="For the short period set by those companies">Such as internet address, browser type and time of a visit or sign-in. Our own error notes never include what you said or entered.</Data>
      </section>
      <section>
        <h2>How we protect it</h2>
        <ul>
          <li>The database checks who you are and what your role allows each time your data is read or changed.</li>
          <li>Everything travels over an encrypted connection.</li>
          <li>The keys that run the service are kept on the server, never in the app on your phone.</li>
          <li>Ordinary code does the sums. The AI only reads your sentence, and nothing is saved until you approve it.</li>
        </ul>
      </section>
      <section>
        <h2>What we don&apos;t do</h2>
        <ul>
          <li>Connect to your bank or read your messages</li>
          <li>Sell or rent your data</li>
          <li>Use it for ads, marketing, upselling or cross-selling</li>
          <li>Use it to decide on loans, credit or insurance</li>
        </ul>
      </section>
    </Policy>
  );
}
