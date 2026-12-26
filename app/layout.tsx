import type { Metadata, Viewport } from "next";
import { Google_Sans } from "next/font/google";
import "./globals.css";

// Copied into the app at build time, so phones never contact Google. Indian scripts load only when they appear.
const font = Google_Sans({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://askmywallet.com"),
  title: "Ask My Wallet: the family budget you can talk to",
  description: "Say what you spent, or ask before you buy, in Tamil, Hindi, Telugu, Kannada, Malayalam or English. See what's left for the family before the money is gone.",
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: "Ask My Wallet", title: "Can we afford it? Just ask.", description: "The family budget you can talk to, in Tamil, Hindi, Telugu, Kannada, Malayalam and English." },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fff6ee" };

// Runs before the page is drawn. Someone who is signed in, or opening an invite, should not see the welcome page flash past.
const RETURNING = `try{if(/^#(join|signin|signup|access_token)/.test(location.hash)||Object.keys(localStorage).some(function(k){return /^sb-.*-auth-token$/.test(k)}))document.documentElement.classList.add("returning")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.className} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: RETURNING }} /></head>
      <body><main>{children}</main></body>
    </html>
  );
}
