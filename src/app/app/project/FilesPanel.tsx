"use client";

import { useActionState } from "react";
import { deleteFileAction, uploadFilesAction, type ActionState } from "@/app/actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";
import { ACCEPT_ATTR } from "@/lib/fileTypes";

export function FilesPanel({ files }: { files: { id: string; name: string; size: number; mime: string }[] }) {
  const [state, upload] = useActionState<ActionState, FormData>(uploadFilesAction, {});
  return (
    <div className="card space-y-3">
      <h3 className="font-semibold">Файли</h3>
      <p className="text-xs text-slate-600">Рахунки, комерційні пропозиції, прайси, фото, нотатки, старий бізнес-план. PDF, фото, Excel, Word або текст, до 4 МБ.</p>
      <form action={upload} className="space-y-2">
        <input type="file" name="files" multiple accept={ACCEPT_ATTR} className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-light file:px-3 file:py-2 file:text-brand" />
        <SubmitButton className="btn-secondary w-full" pendingText="Завантажуємо…">Завантажити</SubmitButton>
        <FormMessage state={state} />
      </form>
      {files.length > 0 && (
        <ul className="divide-y divide-slate-100 text-sm">
          {files.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2 py-2">
              <span className="truncate" title={f.name}>{f.name}</span>
              <form action={deleteFileAction}>
                <input type="hidden" name="id" value={f.id} />
                <button className="text-xs text-red-700 hover:underline">Видалити</button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
