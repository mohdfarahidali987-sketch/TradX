import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TradeX — BTC/USD",
  description: "A real-time order book and spot trading demo."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
