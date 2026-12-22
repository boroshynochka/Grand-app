"use client";

import { useActionState } from "react";
import { importPlanAction, type ActionState } from "@/app/actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import { DraftWaiting } from "@/components/DraftWaiting";

export function CheckForm() {
  const [state, action, pending] = useActionState<ActionState, FormData>(importPlanAction, {});
  return (
    <form action={action} className="card space-y-4">
      {pending && <DraftWaiting title="Перевіряємо ваш план…" note="Це займе 1–2 хвилини. Не закривайте сторінку." />}
      <div>
        <label className="label" htmlFor="file">Файл бізнес-плану (.xlsx)</label>
        <input id="file" name="file" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" required className="input" />
        <p className="mt-1 text-xs text-slate-500">До 4 МБ. Підходить файл на офіційному шаблоні 2026 року з вкладками «Бізнес план» і «Прибутки та збитки».</p>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Перевіряємо…">Перевірити</SubmitButton>
    </form>
  );
}
