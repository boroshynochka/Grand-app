import Link from "next/link";
import { Logo } from "@/components/Logo";
import { isAdmin, requireUser } from "@/lib/auth";
import { logoutAction } from "../actions";
import { aiEnabled } from "@/lib/ai/client";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const user = await requireUser();
  return (
    <div className="flex flex-1 flex-col">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <Logo />
          <nav className="flex items-center gap-1 text-sm">
            <Link href="/app/projects" className="btn-ghost">Мої проєкти</Link>
            <Link href="/app/project" className="btn-ghost">Відповіді</Link>
            <Link href="/app/project/plan" className="btn-ghost">План</Link>
            <Link href="/app/settings" className="btn-ghost">Налаштування</Link>
            {isAdmin(user) && <Link href="/app/admin" className="btn-ghost">Адмін</Link>}
            <form action={logoutAction}>
              <button className="btn-ghost text-slate-500">Вийти</button>
            </form>
          </nav>
        </div>
      </header>
      {!aiEnabled() && (
        <div className="bg-amber-100 px-4 py-2 text-center text-sm text-amber-900">
          Демо-режим: ШІ не підключено (немає ключа API). План заповнюється прикладом вигаданого бізнесу.
        </div>
      )}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </div>
  );
}
