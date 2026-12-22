"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction, type ActionState } from "./actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next?: string }) {
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  const [state, action] = useActionState<ActionState, FormData>(mode === "login" ? loginAction : registerAction, {});
  return (
    <form action={action} className="card w-full max-w-sm space-y-4">
      <h1 className="text-xl font-bold">{mode === "login" ? "Вхід" : "Реєстрація"}</h1>
      {next && <input type="hidden" name="next" value={next} />}
      {next === "/app/check" && <p className="text-sm text-slate-600">Щоб перевірити ваш бізнес-план, {mode === "login" ? "увійдіть" : "створіть обліковий запис"}.</p>}
      <div>
        <label className="label" htmlFor="email">Електронна пошта</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Пароль</label>
        <input className="input" id="password" name="password" type="password" minLength={8} autoComplete={mode === "login" ? "current-password" : "new-password"} required />
        {mode === "register" && <p className="mt-1 text-xs text-slate-500">Щонайменше 8 символів.</p>}
      </div>
      {mode === "register" && (
        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input type="checkbox" name="consent" className="mt-1" required />
          <span>
            Я погоджуюся з <Link href="/privacy" target="_blank" className="underline">умовами та політикою конфіденційності</Link> і розумію, що застосунок не гарантує отримання гранту.
          </span>
        </label>
      )}
      <FormMessage state={state} />
      <SubmitButton className="btn-primary w-full">{mode === "login" ? "Увійти" : "Створити обліковий запис"}</SubmitButton>
      <p className="text-center text-sm text-slate-600">
        {mode === "login" ? (
          <>Ще немає облікового запису? <Link href={`/register${q}`} className="font-semibold text-brand">Зареєструватися</Link></>
        ) : (
          <>Уже маєте обліковий запис? <Link href={`/login${q}`} className="font-semibold text-brand">Увійти</Link></>
        )}
      </p>
    </form>
  );
}
