import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "每日 AI 资讯早报",
  description: "自动抓取、摘要和推荐的每日 AI 资讯 MVP"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
