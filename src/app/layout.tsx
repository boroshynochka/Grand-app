import type { Metadata } from "next";
import { Comfortaa } from "next/font/google";
import "./globals.css";

const comfortaa = Comfortaa({ variable: "--font-comfortaa", subsets: ["latin", "cyrillic"] });

export const metadata: Metadata = {
  title: "Грантик — ваш бізнес-план за годину, без консультантів",
  description: "Підготуйте бізнес-план на офіційному шаблоні гранту «Власна справа» з допомогою ШІ: питання, розрахунки по місяцях, перевірки та Excel.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uk" className={`${comfortaa.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
