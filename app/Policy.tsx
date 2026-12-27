import type { ReactNode } from "react";
import { Logo } from "./Logo";
import "./welcome.css";

export const CONTACT = "privacy@askmywallet.com";
const PAGES = [["/privacy", "Privacy policy"], ["/data-policy", "Data policy"], ["/delete-data", "Deleting your data"]] as const;

export function PolicyLinks({ now }: { now?: string }) {
  return <>{PAGES.map(([href, name]) => (href === now ? <strong key={href}>{name}</strong> : <a key={href} href={href}>{name}</a>))}</>;
}

/** The frame around each policy page. These pages are plain, so they open without signing in. */
export function Policy({ at, title, short, updated = "25 December 2026", children }: { at: string; title: string; short: ReactNode; updated?: string; children: ReactNode }) {
  return (
    <article className="policy">
      <a className="brand" href="/"><Logo /></a>
      <nav aria-label="Policies"><PolicyLinks now={at} /></nav>
      <header>
        <h1>{title}</h1>
        <p className="note">Last updated: {updated}</p>
      </header>
      <div className="effect short-version"><h2>The short version</h2>{short}</div>
      {children}
      <section>
        <h2>Contact us</h2>
        <p>Write to <a href={`mailto:${CONTACT}`}>{CONTACT}</a>. We reply within 30 days.</p>
      </section>
    </article>
  );
}
