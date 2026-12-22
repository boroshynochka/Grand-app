import { requireUser } from "@/lib/auth";
import Link from "next/link";
import { deleteAccountAction } from "@/app/actions";

export default async function Settings({ searchParams }: PageProps<"/app/settings">) {
  const user = await requireUser();
  const sp = await searchParams;
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Налаштування</h1>
      {sp.error === "confirm" && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Щоб підтвердити, введіть слово ВИДАЛИТИ великими літерами.</p>}
      <section className="card space-y-1 text-sm">
        <p><span className="text-slate-500">Обліковий запис:</span> {user.email}</p>
        <p className="text-slate-500">Проєкти можна відкривати, створювати й видаляти на сторінці <Link href="/app/projects" className="text-brand underline">«Мої проєкти»</Link>.</p>
      </section>
      <section className="card space-y-3">
        <h2 className="font-semibold">Видалити обліковий запис</h2>
        <p className="text-sm text-slate-600">Будуть видалені обліковий запис і всі дані.</p>
        <form action={deleteAccountAction} className="flex flex-wrap gap-2">
          <input name="confirm" className="input max-w-48" placeholder="ВИДАЛИТИ" autoComplete="off" />
          <button className="btn border border-red-300 bg-white text-red-700 hover:bg-red-50">Видалити все</button>
        </form>
      </section>
    </div>
  );
}
