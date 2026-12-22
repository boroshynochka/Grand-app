import { notFound } from "next/navigation";
import { desc, lt, sql, eq } from "drizzle-orm";
import { isAdmin, requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { aiEnabled, monthlyCapUsd, spentThisMonthUsd } from "@/lib/ai/client";
import { cleanupInactiveAction, saveAiRulesAction } from "./actions";
import { AI_RULES_MAX, getAiRules } from "@/lib/ai/rules";
import { REFUSAL_REASONS } from "@/lib/ai/knowledge";
import { SubmitButton } from "@/components/SubmitButton";

const usd = (n: number) => `$${n.toFixed(2)}`;

export default async function Admin() {
  const user = await requireUser();
  if (!isAdmin(user)) notFound();
  const d = await db();
  const spent = await spentThisMonthUsd();
  const cap = monthlyCapUsd();
  const perProject = await d
    .select({
      projectId: schema.aiUsage.projectId,
      title: schema.projects.title,
      cost: sql<number>`sum(${schema.aiUsage.costUsd})`,
      calls: sql<number>`count(*)`,
    })
    .from(schema.aiUsage)
    .leftJoin(schema.projects, eq(schema.projects.id, schema.aiUsage.projectId))
    .groupBy(schema.aiUsage.projectId, schema.projects.title)
    .orderBy(desc(sql`sum(${schema.aiUsage.costUsd})`))
    .limit(50);
  const perStep = await d
    .select({ step: schema.aiUsage.step, cost: sql<number>`sum(${schema.aiUsage.costUsd})`, calls: sql<number>`count(*)` })
    .from(schema.aiUsage)
    .groupBy(schema.aiUsage.step);
  const [counts] = await d
    .select({ users: sql<number>`(select count(*) from users)`, projects: sql<number>`(select count(*) from projects)`, drafts: sql<number>`(select count(*) from projects where draft is not null)` })
    .from(schema.users)
    .limit(1);
  const rules = await getAiRules();
  const stale = await d.select({ n: sql<number>`count(*)` }).from(schema.projects).where(lt(schema.projects.updatedAt, sql`now() - interval '90 days'`));

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Адміністрування</h1>
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="card"><p className="text-xs text-slate-500">ШІ цього місяця</p><p className="text-xl font-bold">{usd(spent)} / {usd(cap)}</p></div>
        <div className="card"><p className="text-xs text-slate-500">Користувачі</p><p className="text-xl font-bold">{counts?.users ?? 0}</p></div>
        <div className="card"><p className="text-xs text-slate-500">Проєкти / з чернеткою</p><p className="text-xl font-bold">{counts?.projects ?? 0} / {counts?.drafts ?? 0}</p></div>
        <div className="card"><p className="text-xs text-slate-500">ШІ</p><p className="text-xl font-bold">{aiEnabled() ? "увімкнено" : "демо-режим"}</p></div>
      </div>
      <section className="card space-y-3">
        <h2 className="font-semibold">Правила для ШІ</h2>
        <p className="text-sm text-slate-600">
          Тут можна записати причини відмов і будь-які інші правила. ШІ враховує їх, коли ставить питання, пише, перевіряє й доопрацьовує план.
          Зміни діють одразу для всіх нових запитів. Пишіть по одному правилу в рядку.
        </p>
        <form action={saveAiRulesAction} className="space-y-2">
          <textarea name="rules" defaultValue={rules.text} rows={12} maxLength={AI_RULES_MAX} className="input font-mono text-sm" placeholder={"- Наприклад: комісія відмовляє, якщо в плані немає листів-намірів від покупців.\n- …"} />
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton className="btn-primary" pendingText="Зберігаємо…">Зберегти правила</SubmitButton>
            {rules.updatedAt && <span className="text-xs text-slate-500">Збережено {rules.updatedAt.toLocaleString("uk-UA", { timeZone: "Europe/Kyiv" })}</span>}
          </div>
        </form>
        <details className="text-sm">
          <summary className="cursor-pointer text-slate-500">Причини відмов, які ШІ вже знає (вбудовані)</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-slate-600">
            {REFUSAL_REASONS.map((r) => <li key={r}>{r}</li>)}
          </ul>
        </details>
      </section>
      <section className="card">
        <h2 className="mb-3 font-semibold">Вартість ШІ за проєктами (усього)</h2>
        <table className="w-full text-sm">
          <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1">Проєкт</th><th>Запитів</th><th className="text-right">Вартість</th></tr></thead>
          <tbody>
            {perProject.map((r) => (
              <tr key={r.projectId ?? "none"} className="border-b border-slate-100"><td className="py-1">{r.title ?? "(видалений)"}</td><td>{Number(r.calls)}</td><td className="text-right">{usd(Number(r.cost))}</td></tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="card">
        <h2 className="mb-3 font-semibold">За кроками</h2>
        <ul className="text-sm">
          {perStep.map((r) => <li key={r.step}>{r.step}: {Number(r.calls)} запитів, {usd(Number(r.cost))}</li>)}
        </ul>
      </section>
      <section className="card space-y-2">
        <h2 className="font-semibold">Неактивні проєкти</h2>
        <p className="text-sm text-slate-600">Без змін понад 90 днів: {Number(stale[0]?.n ?? 0)}. За політикою конфіденційності їх треба видаляти.</p>
        <form action={cleanupInactiveAction}><button className="btn-secondary">Видалити неактивні проєкти</button></form>
      </section>
    </div>
  );
}
