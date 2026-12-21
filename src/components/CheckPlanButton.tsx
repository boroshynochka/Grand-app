"use client";

import { useState } from "react";

/** "Check my plan" entry point. The checking itself is not built yet: the window only shows the upload field. */
export function CheckPlanButton({ className = "btn-secondary" }: { className?: string }) {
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
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
              Ця функція ще не працює. Скоро тут можна буде завантажити готовий бізнес-план у форматі Excel і отримати перевірку та поради.
            </p>
            <div>
              <label className="label" htmlFor="check-file">Файл бізнес-плану (.xlsx)</label>
              <input id="check-file" type="file" accept=".xlsx" disabled className="input cursor-not-allowed opacity-60" />
            </div>
            <button type="button" className="btn-primary w-full cursor-not-allowed opacity-60" disabled>
              Перевірити
            </button>
          </div>
        </div>
      )}
    </>
  );
}
