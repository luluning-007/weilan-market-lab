import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "尾澜 · A股尾盘研究台",
  description: "A股主板八维筛选、同花顺行情接入与可追溯研究记录。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">{children}</body>
    </html>
  );
}
