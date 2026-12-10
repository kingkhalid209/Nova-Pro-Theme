import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "المحلل الذكي لمتاجر سلة | مقارنة الأسعار وأفضل الأقسام",
  description:
    "تطبيق شركاء سلة لتحليل الأسعار والروابط وأفضل الأقسام تلقائياً مع شرح ذكي باللغة العربية.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl">
      <body className={`${cairo.className} bg-slate-50 text-slate-900 antialiased`}>
        {children}
      </body>
    </html>
  );
}
