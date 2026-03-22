import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "英语影子跟读练习",
  description: "沉浸式英语口语练习应用",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
