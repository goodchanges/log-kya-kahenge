import type { Metadata } from "next";
import type { ReactNode } from "react";
import localFont from "next/font/local";

const text = localFont({ src: "./fonts/nunito/latin.woff2", variable: "--text", weight: "200 1000", display: "swap" });
const display = localFont({ src: "./fonts/fraunces/latin.woff2", variable: "--display", weight: "100 900", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL("https://log-kya-kahenge-kappa.vercel.app"),
  title: "Log Kya Kahenge? | The wedding game",
  description: "Survive the relatives, outrun the gossip and reach the paneer before 10 PM.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en" className={`${text.variable} ${display.variable}`}><body>{children}</body></html>;
}
