import { requireUser } from "@/lib/auth";
import { getProject } from "@/lib/service";
import { deleteAccountAction, deleteProjectAction } from "@/app/actions";

export default async function Settings({ searchParams }: PageProps<"/app/settings">) {
  const user = await requireUser();
  const p = await getProject(user.id);
  const sp = await searchParams;
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Налаштування</h1>
      {sp.error === "confirm" && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Щоб підтвердити, введіть слово ВИДАЛИТИ великими літерами.</p>}
      <section className="card space-y-1 text-sm">
        <p><span className="text-slate-500">Обліковий запис:</span> {user.email}</p>
        <p className="text-slate-500">У першій версії — один проєкт на обліковий запис. Щоб почати інший, видаліть поточний.</p>
      </section>
      {p && (
        <section className="card space-y-3">
          <h2 className="font-semibold">Видалити проєкт «{p.title}»</h2>
          <p className="text-sm text-slate-600">Будуть видалені відповіді, файли, коментарі та чернетка. Цю дію не можна скасувати.</p>
          <form action={deleteProjectAction} className="flex flex-wrap gap-2">
            <input name="confirm" className="input max-w-48" placeholder="ВИДАЛИТИ" autoComplete="off" />
            <button className="btn border border-red-300 bg-white text-red-700 hover:bg-red-50">Видалити проєкт</button>
          </form>
        </section>
      )}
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
