"use client";

import Link from "next/link";
import { useState } from "react";

/** "Check my plan" entry point on the main page: explains the check and leads to the upload page. */
export function CheckPlanButton({ className = "btn-secondary", loggedIn }: { className?: string; loggedIn: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        Перевірити мій
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="check-title"
          onClick={() => setOpen(false)}
        >
          <div className="card w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <h2 id="check-title" className="text-lg font-semibold">Перевірити мій бізнес-план</h2>
              <button type="button" className="text-slate-400 hover:text-slate-700" aria-label="Закрити" onClick={() => setOpen(false)}>
                ✕
              </button>
            </div>
            <p className="text-sm text-slate-700">
              Завантажте готовий бізнес-план на офіційному шаблоні (Excel). Ви побачите всі поля зі своїми текстами й цифрами, перелік помилок і що виправити, а
              потім зможете коментувати поля, щоб ШІ доопрацював план.
            </p>
            {!loggedIn && <p className="text-xs text-slate-500">Для перевірки потрібен безкоштовний обліковий запис.</p>}
            <Link href={loggedIn ? "/app/check" : "/register?next=/app/check"} className="btn-primary w-full">
              {loggedIn ? "Завантажити файл" : "Зареєструватися і завантажити"}
            </Link>
            {!loggedIn && (
              <p className="text-center text-sm text-slate-600">
                Уже маєте обліковий запис? <Link href="/login?next=/app/check" className="font-semibold text-brand">Увійти</Link>
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
}
