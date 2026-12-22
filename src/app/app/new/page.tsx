import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { canAddProject } from "@/lib/service";
import { DEMOS } from "@/lib/demo";
import { defaultStartMonth } from "@/lib/plan/dates";
import { SetupForm, DemoButton } from "./SetupForm";

export default async function NewProject() {
  const user = await requireUser();
  const room = await canAddProject(user);
  if (!room.ok) redirect("/app/projects");
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Новий проєкт</h1>
        <p className="mt-1 text-slate-600">Спершу кілька параметрів: від них залежать максимальна сума гранту і розрахунки. Персональні дані не потрібні.</p>
      </div>
      <SetupForm defaultStart={defaultStartMonth()} />
      <section className="card">
        <h2 className="font-semibold">Або подивіться демо</h2>
        <p className="mb-4 mt-1 text-sm text-slate-600">Вигаданий бізнес із готовими відповідями. Демо додається як окремий проєкт; його можна видалити на сторінці «Мої проєкти».</p>
        <div className="grid gap-3 sm:grid-cols-3">
          {DEMOS.map((d) => (
            <div key={d.id} className="rounded-lg border border-slate-200 p-4">
              <h3 className="text-sm font-semibold">{d.title}</h3>
              <p className="mb-3 mt-1 text-xs text-slate-600">{d.summary}</p>
              <DemoButton id={d.id} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
