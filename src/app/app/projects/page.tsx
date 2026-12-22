import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getProject, listProjects, projectLimitFor } from "@/lib/service";
import { deleteProjectAction, selectProjectAction } from "@/app/actions";

export default async function Projects({ searchParams }: PageProps<"/app/projects">) {
  const user = await requireUser();
  const [projects, current] = await Promise.all([listProjects(user.id), getProject(user.id)]);
  const limit = projectLimitFor(user);
  const full = projects.length >= limit;
  const sp = await searchParams;
  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Мої проєкти</h1>
          <p className="mt-1 text-sm text-slate-600">
            {limit === Infinity ? `${projects.length} проєктів, без обмежень.` : `${projects.length} з ${limit} можливих проєктів.`}
          </p>
        </div>
        {!full && (
          <div className="flex flex-wrap gap-2">
            <Link href="/app/new" className="btn-primary">Створити новий</Link>
            <Link href="/app/check" className="btn-secondary">Перевірити мій</Link>
          </div>
        )}
      </div>
      {sp.error === "confirm" && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">Щоб підтвердити видалення, введіть слово ВИДАЛИТИ великими літерами.</p>}
      {sp.deleted && <p className="rounded-lg bg-green-50 p-3 text-sm text-green-800">Проєкт видалено.</p>}
      {full && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
          Ви вже маєте {limit} проєкти. Щоб створити новий, видаліть один із наявних.
        </p>
      )}
      {projects.length === 0 && (
        <div className="card text-sm text-slate-600">
          Проєктів ще немає. <Link href="/app/new" className="text-brand underline">Створіть перший</Link>.
        </div>
      )}
      <ul className="space-y-3">
        {projects.map((p) => (
          <li key={p.id} className={`card space-y-3 ${p.id === current?.id ? "ring-2 ring-brand" : ""}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold">{p.title}</h2>
                <p className="text-sm text-slate-500">
                  {p.draft ? `Бізнес-план, версія ${p.draft.version}` : "Відповіді на питання, плану ще немає"} · оновлено{" "}
                  {new Date(p.updatedAt).toLocaleDateString("uk-UA")}
                  {p.id === current?.id && " · відкритий зараз"}
                </p>
              </div>
              <form action={selectProjectAction}>
                <input type="hidden" name="projectId" value={p.id} />
                <button className="btn-primary">Відкрити</button>
              </form>
            </div>
            <details className="text-sm" open={sp.error === "confirm" && sp.id === p.id}>
              <summary className="cursor-pointer text-slate-500">Видалити проєкт</summary>
              <p className="mt-2 text-slate-600">Будуть видалені відповіді, файли, коментарі та план. Цю дію не можна скасувати.</p>
              <form action={deleteProjectAction} className="mt-2 flex flex-wrap gap-2">
                <input type="hidden" name="projectId" value={p.id} />
                <input name="confirm" className="input max-w-48" placeholder="ВИДАЛИТИ" autoComplete="off" />
                <button className="btn border border-red-300 bg-white text-red-700 hover:bg-red-50">Видалити</button>
              </form>
            </details>
          </li>
        ))}
      </ul>
    </div>
  );
}
