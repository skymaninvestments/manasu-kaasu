import type { Metadata } from "next";
import type { ReactNode } from "react";

/** Our own speech test. It works for anyone with the address, but stays out of search results. */
export const metadata: Metadata = { title: "Speech test · Ask My Wallet", description: "Checks how well the wallet hears each language.", robots: { index: false, follow: false }, alternates: { canonical: "/test" } };

export default function TestLayout({ children }: { children: ReactNode }) { return children; }
