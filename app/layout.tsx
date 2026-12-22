import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Log Kya Kahenge? | The wedding game",
  description: "Survive the relatives, outrun the gossip and reach the paneer before 10 PM.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
