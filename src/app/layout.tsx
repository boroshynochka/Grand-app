import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: "Грант-план — бізнес-план для гранту «Власна справа»",
  description: "Підготуйте бізнес-план на офіційному шаблоні гранту «Власна справа» з допомогою ШІ: питання, розрахунки по місяцях, перевірки та Excel.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uk" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
