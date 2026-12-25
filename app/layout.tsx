import type { Metadata, Viewport } from "next";
import { Google_Sans } from "next/font/google";
import "./globals.css";

// Copied into the app at build time, so phones never contact Google. Tamil and Hindi load only when they appear.
const font = Google_Sans({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "Ask My Wallet",
  description: "The family budget you can talk to, in Tamil, Hindi and English.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fff6ee" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={font.className}>
      <body><main>{children}</main></body>
    </html>
  );
}
