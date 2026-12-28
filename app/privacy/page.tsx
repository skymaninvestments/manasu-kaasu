import type { Metadata } from "next";
import { Policy } from "../Policy";

export const metadata: Metadata = { title: "Privacy policy · Ask My Wallet", description: "What Ask My Wallet collects, who it is shared with, and your choices.", alternates: { canonical: "/privacy" } };

export default function Privacy() {
  return (
    <Policy at="/privacy" title="Privacy policy" updated="28 December 2026" short={
      <ul>
        <li>We store only what you and your family enter, and your email address for signing in.</li>
        <li>We never ask for card numbers, account numbers, PINs or bank passwords.</li>
        <li>We don&apos;t sell your data, show ads or use tracking cookies.</li>
        <li>What you say or type to the wallet goes to Sarvam, the AI company that understands it.</li>
        <li>You can delete your account in the app whenever you like.</li>
      </ul>}>
      <section>
        <h2>Who this covers</h2>
        <p>Ask My Wallet (&ldquo;we&rdquo;) is a family budget app at askmywallet.com. This policy is for everyone who visits the site or uses the app. The app is new and still being tested, so we will update this page as it grows.</p>
      </section>
      <section>
        <h2>What we collect</h2>
        <ul>
          <li><strong>Your account:</strong> your email address, and your password in a scrambled form that we cannot read.</li>
          <li><strong>Your family:</strong> the family&apos;s name, the name each person chooses to show, and each person&apos;s role.</li>
          <li><strong>Your budget:</strong> income, bills, baskets, purchases, requests, things you chose not to buy, bills to pay, big costs ahead, savings goal, bank and card names, balances you enter, borrowed money, repayments and subscriptions.</li>
          <li><strong>Feelings, only if you add or say them:</strong> for example, that you were tired when you bought something.</li>
        </ul>
        <p>The <a href="/data-policy">data policy</a> lists each item and why we need it.</p>
      </section>
      <section>
        <h2>Your voice and Sarvam</h2>
        <p>When you tap the mic, your recording goes through our server to Sarvam, which turns it into words. Those words, or a sentence you type, then go to Sarvam&apos;s language model to pick out the items and amounts. When the wallet speaks, the basket names, amounts and dates in that answer go to Sarvam to be turned into sound.</p>
        <p>We don&apos;t send your name, email address or family&apos;s name along with it. If you say a name aloud, it is part of the recording. <strong>We don&apos;t keep the recording.</strong> The words are kept only when you send a family request, so the head of the family can see what was asked.</p>
        <p>When you snap a bill, the photo goes through our server to Sarvam, which reads the shop, total and dates. The app first makes the photo smaller, which also leaves out where and when it was taken. Everything printed on the bill is in the photo, so cover anything private. <strong>We don&apos;t keep the photo.</strong> Sarvam says it keeps documents and results for 8 days.</p>
        <p>A screenshot of your UPI history goes the same way. It can show the names of people you paid or who paid you, so crop out anything you don&apos;t want read. <strong>We don&apos;t keep the screenshot.</strong> Only the payments you tick are saved, without phone numbers or UPI IDs.</p>
        <p>Sarvam handles what it receives under <a href="https://www.sarvam.ai/privacy-policy">its own privacy policy</a>. Sarvam can use what it receives to improve its AI only if we allow it. <strong>We have that setting switched off.</strong> If you would rather send nothing to Sarvam, use &ldquo;Fill in a card myself&rdquo;, and don&apos;t tap the mic, &ldquo;Snap a bill&rdquo;, &ldquo;UPI history&rdquo;, &ldquo;Read it&rdquo; or &ldquo;Listen&rdquo;.</p>
      </section>
      <section>
        <h2>How we use it</h2>
        <p>To run your family&apos;s budget, keep you signed in, protect the service from misuse, and answer you when you write to us. We don&apos;t use it for advertising, or for marketing, upselling or cross-selling, ours or anyone else&apos;s. We don&apos;t sell it, and we don&apos;t train AI models with it ourselves.</p>
      </section>
      <section>
        <h2>Who can see it</h2>
        <ul>
          <li><strong>Your family,</strong> by role. The head and partner see the whole plan. Members see the basket totals and their own purchases and requests, but never income, bills, subscriptions or bank balances.</li>
          <li><strong>Us.</strong> We run the database, so we are able to open it. We do so only to keep the app working, fix a problem or answer your request.</li>
          <li><strong>The companies that run parts of the app for us:</strong> Supabase (database and sign-in), Cloudflare (website, server and our email) and Sarvam (voice and understanding).</li>
          <li><strong>The authorities,</strong> only if the law requires it.</li>
        </ul>
      </section>
      <section>
        <h2>Where it is kept</h2>
        <p>Your budget is stored in Supabase&apos;s database in Mumbai. Cloudflare and Supabase work worldwide, so some information, such as your internet address when you open the site, may pass through other countries. Everything travels over an encrypted connection.</p>
      </section>
      <section>
        <h2>On your phone</h2>
        <p>Your browser remembers that you are signed in and which language you like to hear. We don&apos;t use advertising or analytics cookies.</p>
      </section>
      <section>
        <h2>Your rights</h2>
        <p>You can see and correct most entries in the app, and <a href="/delete-data">delete your account</a> there. You can also write to us for a copy of your data, a correction, a deletion, or to complain about how we handled it. If you withdraw your consent, you can stop using the voice features or delete your account. If you are in India and our answer doesn&apos;t settle it, you may complain to the Data Protection Board of India.</p>
      </section>
      <section>
        <h2>Children</h2>
        <p>Anyone under 18 should use the app only when a parent or guardian has agreed and has invited them to the family. If you think a child joined without that, write to us and we will delete the account.</p>
      </section>
      <section>
        <h2>If something goes wrong, or changes</h2>
        <p>If someone gets into your data who shouldn&apos;t, we will tell you and the authorities as the law requires. If we change this policy in a way that matters to you, we will say so in the app before it applies.</p>
      </section>
    </Policy>
  );
}
