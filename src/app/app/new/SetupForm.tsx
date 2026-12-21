"use client";

import { useActionState, useMemo, useState } from "react";
import { createProjectAction, type ActionState } from "@/app/actions";
import { BONUSES, GRANT_LIMITS, TAX_SYSTEM_LABEL, maxGrant, type Bonuses, type ProjectType } from "@/lib/rules";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

const nf = new Intl.NumberFormat("uk-UA");

export function SetupForm({ defaultStart }: { defaultStart: string }) {
  const [state, action] = useActionState<ActionState, FormData>(createProjectAction, {});
  const [type, setType] = useState<ProjectType>("start");
  const [vat, setVat] = useState(false);
  const [legal, setLegal] = useState<"fop" | "company">("fop");
  const [bonuses, setBonuses] = useState<Record<string, boolean>>({});
  const all = { ...bonuses, vat } as Bonuses;
  const max = useMemo(() => maxGrant(type, all), [type, vat, bonuses]); // eslint-disable-line react-hooks/exhaustive-deps
  const lim = GRANT_LIMITS[type];

  return (
    <form action={action} className="space-y-6">
      <section className="card space-y-4">
        <h2 className="font-semibold">Умови участі</h2>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="eligible" required className="mt-1" />
          Я громадянин(-ка) України віком від 18 років (або бізнес, яким я керую, зареєстрований в Україні).
        </label>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" name="noOpenApplication" required className="mt-1" />
          У мене немає іншої відкритої заявки на цей грант або грант для ветеранів.
        </label>
        {type === "scale" && (
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="notStateOwned" required className="mt-1" />
            Бізнес приватний: не належить до державного чи комунального сектору.
          </label>
        )}
      </section>

      <section className="card grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label" htmlFor="title">Робоча назва проєкту</label>
          <input className="input" id="title" name="title" placeholder="Наприклад: Пекарня в центрі міста" maxLength={120} required />
          <p className="mt-1 text-xs text-slate-500">Без імені та прізвища.</p>
        </div>
        <fieldset>
          <legend className="label">Тип проєкту</legend>
          <div className="space-y-2 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="type" value="start" checked={type === "start"} onChange={() => setType("start")} /> Започаткування власної справи</label>
            <label className="flex items-center gap-2"><input type="radio" name="type" value="scale" checked={type === "scale"} onChange={() => setType("scale")} /> Масштабування діючого бізнесу</label>
          </div>
        </fieldset>
        <div>
          <label className="label" htmlFor="term">Строк проєкту</label>
          <select className="input" id="term" name="term" defaultValue="24">
            <option value="24">24 місяці</option>
            <option value="36">36 місяців</option>
            <option value="60">60 місяців</option>
          </select>
          <p className="mt-1 text-xs text-slate-500">За цей час податки бізнесу мають покрити суму гранту.</p>
        </div>
        <div>
          <label className="label" htmlFor="startMonth">Місяць початку проєкту</label>
          <input className="input" type="month" id="startMonth" name="startMonth" defaultValue={defaultStart} required />
        </div>
        <fieldset>
          <legend className="label">Форма бізнесу {type === "start" && "(після отримання гранту)"}</legend>
          <div className="space-y-2 text-sm">
            <label className="flex items-center gap-2"><input type="radio" name="legalForm" value="fop" checked={legal === "fop"} onChange={() => setLegal("fop")} /> ФОП</label>
            <label className="flex items-center gap-2"><input type="radio" name="legalForm" value="company" checked={legal === "company"} onChange={() => setLegal("company")} /> Юридична особа (ТОВ тощо)</label>
          </div>
        </fieldset>
        <div>
          <label className="label" htmlFor="taxSystem">Система оподаткування</label>
          <select className="input" id="taxSystem" name="taxSystem" defaultValue="group3">
            {(["group3", "group2", "group1", "general"] as const)
              .filter((t) => legal === "fop" || (t !== "group1" && t !== "group2"))
              .map((t) => (
                <option key={t} value={t}>{TAX_SYSTEM_LABEL[t]}</option>
              ))}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="vatPayer" checked={vat} onChange={(e) => setVat(e.target.checked)} /> Зареєстрований платник ПДВ на дату подання заяви (+20% до гранту)
        </label>
      </section>

      <section className="card space-y-3">
        <h2 className="font-semibold">Підстави для збільшення гранту</h2>
        <p className="text-sm text-slate-600">Оберіть лише ті, які ви зможете підтвердити документами.</p>
        {BONUSES.filter((b) => b.id !== "vat").map((b) => (
          <label key={b.id} className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              name={`bonus_${b.id}`}
              className="mt-1"
              checked={!!bonuses[b.id]}
              onChange={(e) => setBonuses((s) => ({ ...s, [b.id]: e.target.checked }))}
            />
            <span>
              {b.label} <span className="font-semibold text-brand">+{Math.round(b.pct * 100)}%</span>
            </span>
          </label>
        ))}
      </section>

      <section className="card grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="requestedGrant">Запитувана сума гранту, грн</label>
          <input className="input" id="requestedGrant" name="requestedGrant" inputMode="numeric" placeholder={String(lim.base)} required />
        </div>
        <div className="rounded-lg bg-brand-light p-4 text-sm">
          <p>Допустимо для вашого проєкту:</p>
          <p className="text-lg font-bold text-brand">від {nf.format(lim.min)} до {nf.format(max)} грн</p>
          {type === "scale" && <p className="mt-1 text-xs">Для масштабування потрібно створити щонайменше 1 нове робоче місце.</p>}
        </div>
      </section>

      <FormMessage state={state} />
      <SubmitButton pendingText="Створюємо…">Створити проєкт</SubmitButton>
    </form>
  );
}

export function DemoButton({ id }: { id: string }) {
  const [state, action] = useActionState<ActionState, FormData>(createProjectAction, {});
  return (
    <form action={action}>
      <input type="hidden" name="demoId" value={id} />
      <SubmitButton className="btn-secondary w-full text-xs" pendingText="Відкриваємо…">Відкрити демо</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
