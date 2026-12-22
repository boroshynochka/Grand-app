import Link from "next/link";
import { Logo } from "@/components/Logo";
import { CheckPlanButton } from "@/components/CheckPlanButton";
import { DEMOS } from "@/lib/demo";
import { currentUser } from "@/lib/auth";

export default async function Home({ searchParams }: PageProps<"/">) {
  const user = await currentUser();
  const sp = await searchParams;
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="flex gap-2">
          {user ? (
            <Link href="/app" className="btn-primary">Мій проєкт</Link>
          ) : (
            <>
              <Link href="/login" className="btn-secondary">Увійти</Link>
              <Link href="/register" className="btn-primary">Створити новий</Link>
            </>
          )}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-6">
        {sp.deleted && <p className="mb-6 rounded-lg bg-green-50 p-3 text-sm text-green-800">Обліковий запис і всі дані видалено.</p>}
        <section className="py-10 sm:py-16">
          <p className="mb-3 text-sm font-semibold uppercase tracking-wide text-brand">Грант «Власна справа» · шаблон 2026</p>
          <h1 className="max-w-3xl text-3xl font-bold leading-tight sm:text-5xl">
            Бізнес-план для гранту на офіційному шаблоні — разом із ШІ
          </h1>
          <p className="mt-5 max-w-2xl text-lg text-slate-600">
            Відповідайте на прості питання, завантажте рахунки й нотатки. Застосунок напише вкладку «Бізнес план» та «Прибутки та збитки»,
            перевірить ліміти програми і віддасть готовий Excel-файл.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={user ? "/app" : "/register"} className="btn-primary px-6 py-3 text-base">Створити новий</Link>
            <CheckPlanButton className="btn-secondary px-6 py-3 text-base" loggedIn={!!user} />
          </div>
        </section>

        <section className="grid gap-4 pb-12 sm:grid-cols-3">
          {[
            ["1. Питання", "Тип проєкту, строк, сума гранту, а далі — про ідею, клієнтів, ціни, витрати і команду. Можна додати файли: рахунки, прайси, фото, старий план."],
            ["2. Чернетка", "ШІ пише тексти полів простою мовою, а застосунок сам розкладає цифри по місяцях, рахує податки, окупність, IRR і точку беззбитковості."],
            ["3. Перевірка і Excel", "Ви переглядаєте обидві вкладки, коментуєте поля і клітинки, ШІ доопрацьовує. Потім завантажуєте офіційний шаблон і PDF-підсумок для співбесіди."],
          ].map(([t, d]) => (
            <div key={t} className="card">
              <h3 className="mb-2 font-semibold text-brand">{t}</h3>
              <p className="text-sm text-slate-600">{d}</p>
            </div>
          ))}
        </section>

        <section className="mb-12 rounded-xl bg-brand-light p-6 text-base text-slate-700">
          <h2 className="mb-2 text-lg font-semibold text-brand">Важливо знати</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>Ми не питаємо персональних даних. Блок «Загальні відомості» (ПІБ, код, адреса, контакти) ви заповните самі в Excel.</li>
            <li>Застосунок готує документи, але не гарантує отримання гранту. Рішення ухвалює Державний центр зайнятості.</li>
            <li>У першій версії — безкоштовно, до 3 проєктів на обліковий запис.</li>
          </ul>
        </section>

        <section className="pb-16">
          <h2 className="mb-4 text-xl font-bold">Приклади планів</h2>
          <p className="mb-4 text-sm text-slate-600">Вигадані бізнеси, щоб побачити результат. Після реєстрації будь-який із них можна відкрити як демо.</p>
          <div className="grid gap-4 sm:grid-cols-3">
            {DEMOS.map((d) => (
              <div key={d.id} className="card">
                <h3 className="mb-2 font-semibold">{d.title}</h3>
                <p className="text-sm text-slate-600">{d.summary}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-6 text-center text-xs text-slate-500">
        <Link href="/privacy" className="underline">Умови та політика конфіденційності</Link>
      </footer>
    </div>
  );
}
