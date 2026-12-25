import type { Metadata } from "next";
import { CONTACT, Policy } from "../Policy";

export const metadata: Metadata = { title: "Deleting your data · Ask My Wallet", description: "How to delete an entry, your account or your whole family from Ask My Wallet, and what is removed.", alternates: { canonical: "/delete-data" } };

export default function DeleteData() {
  return (
    <Policy at="/delete-data" title="Deleting your data" short={<p>You can delete your account in the app, without asking us. It takes effect at once and can&apos;t be undone.</p>}>
      <section>
        <h2>One entry</h2>
        <p>Open it in the app and choose Remove, Delete or the × beside it. You can delete your own purchases, and the head can delete anyone&apos;s. A bank account that has been used can only be closed, because other balances depend on it. It goes when the family is deleted.</p>
      </section>
      <section>
        <h2>Your account</h2>
        <ol>
          <li>Sign in and open the monthly plan.</li>
          <li>Open your family&apos;s page, and scroll to <strong>Your account</strong>.</li>
          <li>Choose <strong>Delete my account</strong> and confirm.</li>
        </ol>
        <p>This removes your email address, password, name, income, purchases and requests. Bank accounts, bills, cards, repayments and subscriptions belong to the family, so they stay with it. If any of your purchases came out of a family bank account, one total without your name stays, so the balance is still right.</p>
        <p>If you are the only head and others are in the family, first make someone else the head, or delete the family. If you are on your own, deleting your account deletes the family too.</p>
      </section>
      <section>
        <h2>The whole family</h2>
        <p>The head can choose <strong>Delete the family</strong> on the same page. Every plan, purchase, request, account, card, repayment and subscription is removed, for everyone. Each person keeps their own sign-in and can delete that too, or start another family.</p>
      </section>
      <section>
        <h2>Can&apos;t sign in?</h2>
        <p>Write to <a href={`mailto:${CONTACT}?subject=Delete%20my%20account`}>{CONTACT}</a> from the email address you signed up with. We will check it is you and delete your account within 30 days.</p>
      </section>
      <section>
        <h2>What may remain for a while</h2>
        <ul>
          <li>Supabase, which runs our database, may hold copies in its own backups and logs until they are overwritten.</li>
          <li>Cloudflare keeps short-lived technical logs of visits.</li>
          <li>Anything already sent to Sarvam is handled under <a href="https://www.sarvam.ai/privacy-policy">Sarvam&apos;s privacy policy</a>. We don&apos;t send your name or email address with it, so we may not be able to point to what was yours.</li>
          <li>If you wrote to us, we keep that email for as long as we need it to help you.</li>
        </ul>
      </section>
    </Policy>
  );
}
