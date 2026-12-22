"use client";

import { useActionState, useState } from "react";
import { draftAction, interviewAction, saveAnswersAction, type ActionState } from "@/app/actions";
import type { QuestionBlock } from "@/lib/questions";
import type { InterviewRound } from "@/lib/db/schema";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import { DraftWaiting } from "@/components/DraftWaiting";

export function QuestionsForm(props: {
  blocks: QuestionBlock[];
  answers: Record<string, string>;
  rounds: InterviewRound[];
  answered: number;
  total: number;
  hasDraft: boolean;
  draftsLeft: number;
  roundsLeft: number;
}) {
  const [saveState, save, saving] = useActionState<ActionState, FormData>(saveAnswersAction, {});
  const [roundState, round, checking] = useActionState<ActionState, FormData>(interviewAction, {});
  const [draftState, draft, drafting] = useActionState<ActionState, FormData>(draftAction, {});
  const pct = Math.round((props.answered / props.total) * 100);
  const [toggles, setToggles] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(props.blocks.filter((b) => b.toggle).map((b) => [b.toggle!.id, props.answers[b.toggle!.id] === "так"])),
  );
  const shown = (b: QuestionBlock) => b.questions.filter((q) => !b.toggle || toggles[b.toggle.id] || b.toggle.alwaysShow.includes(q.id));

  return (
    <form action={save} className="space-y-4">
      {drafting && <DraftWaiting />}
      <p className="rounded-lg bg-brand-light p-4 text-sm text-slate-700">
        Якщо не знаєте відповіді або сумніваєтеся, нічого страшного. Так і напишіть або залиште поле порожнім. Відповісти можна пізніше, а ШІ підкаже, чого бракує.
      </p>

      <div className="card">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span>Відповіді на основні питання</span>
          <span className="font-semibold">{props.answered} з {props.total}</span>
        </div>
        <div className="h-2 rounded-full bg-slate-200">
          <div className="h-2 rounded-full bg-brand" style={{ width: `${pct}%` }} />
        </div>
      </div>

      {props.blocks.map((b, i) => (
        <details key={b.id} className="card group" open={i === 0}>
          <summary className="flex cursor-pointer list-none items-center justify-between">
            <span className="font-semibold">{i + 1}. {b.title}</span>
            <span className="text-xs text-slate-500">
              {shown(b).filter((q) => props.answers[q.id]?.trim()).length}/{shown(b).length}
            </span>
          </summary>
          <p className="mt-2 text-sm text-slate-600">{b.intro}</p>
          {b.toggle && (
            <label className="mt-4 flex items-start gap-2 rounded-lg border border-slate-200 p-3 text-sm font-medium">
              <input type="hidden" name={`q:${b.toggle.id}`} value="ні" />
              <input
                type="checkbox"
                name={`q:${b.toggle.id}`}
                value="так"
                className="mt-0.5"
                checked={!!toggles[b.toggle.id]}
                onChange={(e) => setToggles((t) => ({ ...t, [b.toggle!.id]: e.target.checked }))}
              />
              {b.toggle.label}
            </label>
          )}
          <div className="mt-4 space-y-4">
            {shown(b).map((q) => (
              <div key={q.id}>
                <label className="label" htmlFor={`q-${q.id}`}>{q.text}</label>
                {q.hint && <p className="mb-1 text-xs text-slate-500">{q.hint}</p>}
                <textarea id={`q-${q.id}`} name={`q:${q.id}`} defaultValue={props.answers[q.id] ?? ""} rows={3} className="input" maxLength={8000} />
              </div>
            ))}
          </div>
        </details>
      ))}

      {props.rounds.map((r, i) => {
        const isLast = i === props.rounds.length - 1;
        return (
          <details key={i} className="card border-brand/30" open={isLast}>
            <summary className="cursor-pointer list-none font-semibold">Уточнення від ШІ, раунд {i + 1}</summary>
            {isLast && (
              <div className="mt-3 space-y-3">
                <div className="flex items-center gap-3 text-sm">
                  <span>Готовність інформації:</span>
                  <div className="h-2 w-40 rounded-full bg-slate-200">
                    <div className="h-2 rounded-full bg-green-600" style={{ width: `${r.readiness}%` }} />
                  </div>
                  <span className="font-semibold">{r.readiness}%</span>
                </div>
                <p className="text-sm text-slate-700">{r.comment}</p>
                {r.missing.length > 0 && (
                  <div className="rounded-lg bg-amber-50 p-3 text-sm">
                    <p className="mb-1 font-semibold text-amber-900">Чого ще бракує</p>
                    <ul className="list-disc space-y-1 pl-5 text-amber-900">
                      {r.missing.map((m, k) => (
                        <li key={k}><b>{m.topic}</b> — {m.why}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
            <div className="mt-4 space-y-4">
              {r.questions.length === 0 && <p className="text-sm text-green-700">Додаткових питань немає.</p>}
              {r.questions.map((q) => (
                <div key={q.id}>
                  <label className="label" htmlFor={`q-${q.id}`}>{q.text}</label>
                  {q.hint && <p className="mb-1 text-xs text-slate-500">{q.hint}</p>}
                  <textarea id={`q-${q.id}`} name={`q:${q.id}`} defaultValue={props.answers[q.id] ?? ""} rows={3} className="input" maxLength={8000} />
                </div>
              ))}
            </div>
          </details>
        );
      })}

      <div className="card sticky bottom-4 flex flex-wrap items-center gap-3 shadow-lg">
        <SubmitButton className="btn-secondary" pending={saving} pendingText="Зберігаємо…">Зберегти</SubmitButton>
        <SubmitButton className="btn-secondary" formAction={round} pending={checking} pendingText="ШІ аналізує відповіді…">
          Перевірити, чого бракує
        </SubmitButton>
        <SubmitButton className="btn-primary" formAction={draft} pending={drafting} pendingText="Пишемо план, це займе 2–4 хвилини…">
          {props.hasDraft ? "Створити чернетку заново" : "Створити чернетку плану"}
        </SubmitButton>
        <p className="text-xs text-slate-500">
          {Number.isFinite(props.roundsLeft) ? `Залишилось: уточнень — ${props.roundsLeft}, чернеток — ${props.draftsLeft}.` : "Тестовий обліковий запис: без обмежень."}
        </p>
        <div className="basis-full">
          <FormMessage state={draftState.error ? draftState : roundState.error || roundState.ok ? roundState : saveState} />
        </div>
      </div>
    </form>
  );
}
