import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Manasu Kaasu",
  description: "Plan your family's month together, by voice, in Tamil, Hindi and English.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#fff6ee" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body><main>{children}</main></body>
    </html>
  );
}
