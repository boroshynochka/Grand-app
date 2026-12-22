import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getProject } from "@/lib/service";
import { CheckForm } from "./CheckForm";

export const maxDuration = 300;

export default async function CheckPage() {
  const user = await requireUser();
  const p = await getProject(user.id);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Перевірити мій бізнес-план</h1>
        <p className="mt-1 text-slate-600">
          Завантажте бізнес-план, заповнений на офіційному шаблоні гранту «Власна справа» (Excel). Застосунок перенесе тексти й цифри, перевірить правила
          програми і покаже, що виправити. Далі ви коментуєте поля, а ШІ доопрацьовує план.
        </p>
      </div>
      {p ? (
        <div className="card space-y-3">
          <p>У вас уже є проєкт «{p.title}». Один обліковий запис — один проєкт.</p>
          <p className="text-sm text-slate-600">Щоб перевірити інший план, видаліть поточний проєкт у налаштуваннях.</p>
          <div className="flex flex-wrap gap-2">
            <Link href="/app" className="btn-primary">До мого проєкту</Link>
            <Link href="/app/settings" className="btn-secondary">Налаштування</Link>
          </div>
        </div>
      ) : (
        <CheckForm />
      )}
      <div className="rounded-lg bg-brand-light p-4 text-sm text-slate-700">
        <p className="mb-1 font-semibold">Про ваші дані</p>
        <p>
          Блок «Загальні відомості» (ПІБ, коди, адреса, контакти) застосунок не читає і не зберігає. Сам файл теж не зберігається: ми беремо з нього лише
          тексти полів і цифри розрахунку. У завантаженому з застосунку Excel цей блок буде порожнім, і ви заповните його самі.
        </p>
      </div>
    </div>
  );
}
