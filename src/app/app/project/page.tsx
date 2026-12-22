import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { getProject, limitsFor, listFiles } from "@/lib/service";
import { QUESTION_BLOCKS, visibleQuestions } from "@/lib/questions";
import { PROJECT_TYPE_LABEL, TERM_LABEL, maxGrant } from "@/lib/rules";
import { fmt } from "@/lib/plan/pnl";
import { QuestionsForm } from "./QuestionsForm";
import { FilesPanel } from "./FilesPanel";

export const maxDuration = 300;

export default async function ProjectPage() {
  const user = await requireUser();
  const p = await getProject(user.id);
  if (!p) redirect("/app/new");
  const files = await listFiles(p.id);
  const shown = QUESTION_BLOCKS.flatMap((b) => visibleQuestions(b, p.answers));
  const total = shown.length;
  const answered = shown.filter((q) => p.answers[q.id]?.trim()).length;
  const s = p.setup;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{p.title}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {PROJECT_TYPE_LABEL[s.type]} · {TERM_LABEL[s.term]} · грант {fmt(s.requestedGrant)} грн (максимум {fmt(maxGrant(s.type, s.bonuses))} грн)
          </p>
        </div>
        {p.draft && <Link href="/app/project/plan" className="btn-secondary">Перейти до плану →</Link>}
      </div>

      {p.draft?.imported && (
        <p className="rounded-lg bg-brand-light p-4 text-sm">
          Це план із вашого файлу. Його можна доопрацьовувати на сторінці плану. Кнопка «Створити чернетку заново» напише новий план з відповідей нижче і замінить
          завантажений.
        </p>
      )}

      {p.demoId && (
        <p className="rounded-lg bg-brand-light p-4 text-sm">
          Це демо-проєкт вигаданого бізнесу. Відповідати не обов’язково: натисніть «Створити чернетку плану», щоб побачити готовий результат.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <QuestionsForm
          blocks={QUESTION_BLOCKS}
          answers={p.answers}
          rounds={p.rounds}
          answered={answered}
          total={total}
          hasDraft={!!p.draft}
          draftsLeft={limitsFor(user).drafts - p.draftsMade}
          roundsLeft={limitsFor(user).interviewRounds - p.rounds.length}
        />
        <aside className="space-y-4">
          <FilesPanel files={files.map((f) => ({ id: f.id, name: f.name, size: f.size, mime: f.mime }))} />
          <div className="card text-sm text-slate-600">
            <h3 className="mb-2 font-semibold text-slate-900">Порада</h3>
            <p>Пишіть як є, коротко і з цифрами. Не вказуйте ПІБ, код, адресу і контакти: блок «Загальні відомості» ви заповните самі в Excel.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
