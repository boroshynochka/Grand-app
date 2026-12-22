"use client";

import { useActionState, useState, useTransition } from "react";
import { addCommentAction, applyCommentsAction, deleteCommentAction, editCellAction, editTextAction, recheckAction, type ActionState } from "@/app/actions";
import type { Check } from "@/lib/plan/checks";
import type { Investment, Review, ReviewIssue, Staff } from "@/lib/plan/types";
import { DraftWaiting } from "@/components/DraftWaiting";
import { SPEND_CATEGORIES } from "@/lib/rules";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

interface CommentView {
  id: string;
  target: string;
  text: string;
  status: "open" | "done";
  reply: string | null;
  issue: string | null;
  createdAt: string;
}
interface FieldView {
  id: string;
  label: string;
  hint: string;
  editable: boolean;
  financial: boolean;
  text: string;
}
interface PnlRowView {
  row: number;
  label: string;
  total: boolean;
  description: string;
  values: number[];
  sum: number | null;
  editable: boolean;
  /** Months (from 1) whose value was changed by hand. */
  edited: number[];
}

const nf0 = new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 });
const catLabel = (id: string) => SPEND_CATEGORIES.find((c) => c.id === id)?.label ?? id;

export function PlanView(props: {
  title: string;
  version: number;
  updatedAt: string;
  matrix: { type: string; term: string; grant: string; max: string; tax: string; vat: string; bonuses: string[] };
  sections: { name: string; fields: FieldView[] }[];
  investments: Investment[];
  staff: Staff[];
  pnl: { term: number; months: string[]; rows: PnlRowView[]; openingCash: number; notes: string };
  checks: Check[];
  metrics: Record<string, string>;
  comments: CommentView[];
  revisionsLeft: number;
  revisionsTotal: number;
  review?: Review;
  imported: boolean;
  canRecheck: boolean;
  textsStale: boolean;
}) {
  const [tab, setTab] = useState<"bp" | "pnl">("bp");
  const [applyState, apply, applying] = useActionState<ActionState, FormData>(applyCommentsAction, {});
  const labels = Object.fromEntries(props.sections.flatMap((s) => s.fields.map((f) => [f.id, f.label])));
  const issuesFor = (target: string) => props.review?.issues.filter((i) => i.target === target) ?? [];
  const open = props.comments.filter((c) => c.status === "open");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{props.title}</h1>
          <p className="text-sm text-slate-600">
            Версія {props.version} · оновлено {new Date(props.updatedAt).toLocaleString("uk-UA")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href="/api/export/xlsx" className="btn-primary">Завантажити Excel</a>
          <a href="/api/export/plan-pdf" className="btn-secondary">Завантажити PDF</a>
          <a href="/api/export/pdf" className="btn-secondary">Короткий підсумок (PDF)</a>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-4">
        <Metric label="Дохід за строк" value={`${props.metrics.revenue} грн`} />
        <Metric label="Прибуток від діяльності" value={`${props.metrics.profit} грн`} />
        <Metric label="Окупність · беззбитковість" value={`${props.metrics.payback} · ${props.metrics.breakEven}`} />
        <Metric label="Податки за строк" value={`${props.metrics.taxes} грн`} />
      </div>

      {applying && <DraftWaiting title="ШІ доопрацьовує план…" note="Це займе 1–3 хвилини. Не закривайте сторінку." />}
      <ReviewPanel review={props.review} labels={labels} comments={props.comments} canRecheck={props.canRecheck} onShowPnl={() => setTab("pnl")} />
      {props.imported && (
        <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-600">
          Цифри «Прибутків та збитків» взято з вашого файлу. Якщо в коментарях попросите змінити цифри, ШІ перебудує розрахунок за правилами застосунку.
        </p>
      )}
      <ChecksPanel checks={props.checks} />

      <div className="card flex flex-wrap items-center justify-between gap-3 border-brand/30 bg-brand-light">
        <div className="text-sm">
          <p className="font-semibold">Коментарі для ШІ: {open.length} нових</p>
          {props.textsStale && <p className="font-medium text-amber-800">Ви змінили цифри вручну. Натисніть кнопку, щоб оновити фінансові тексти за новими цифрами.</p>}
          <p className="text-slate-600">
            Коментуйте поля і рядки нижче, потім натисніть кнопку — ШІ доопрацює план. {Number.isFinite(props.revisionsLeft) ? `Залишилось раундів: ${props.revisionsLeft} з ${props.revisionsTotal}.` : "Раундів без обмежень."} Текст можна також редагувати вручну.
          </p>
        </div>
        <form action={apply} className="flex flex-col items-end gap-1">
          <SubmitButton pending={applying} pendingText="ШІ доопрацьовує план…" className="btn-primary">
            Застосувати коментарі
          </SubmitButton>
          <FormMessage state={applyState} />
        </form>
      </div>

      <div className="flex gap-1 border-b border-slate-200">
        <TabButton active={tab === "bp"} onClick={() => setTab("bp")}>Бізнес план</TabButton>
        <TabButton active={tab === "pnl"} onClick={() => setTab("pnl")}>Прибутки та збитки</TabButton>
      </div>

      {tab === "bp" ? (
        <div className="space-y-6">
          <section className="card border-dashed">
            <h2 className="font-semibold">Загальні відомості про суб’єкта</h2>
            <p className="mt-1 text-sm text-slate-600">
              Назву або ПІБ, код ЄДРПОУ/РНОКПП, організаційно-правову форму, місце діяльності, КВЕД, досвід і контакти ви заповнюєте самі у файлі Excel. Застосунок їх не збирає.
            </p>
          </section>

          <section className="card">
            <h2 className="mb-3 font-semibold">Розрахунок максимальної суми гранту</h2>
            <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              <Row k="Тип проєкту" v={props.matrix.type} />
              <Row k="Строк" v={props.matrix.term} />
              <Row k="Запитувана сума" v={`${props.matrix.grant} грн`} />
              <Row k="Максимально допустима сума" v={`${props.matrix.max} грн`} />
              <Row k="Система оподаткування" v={props.matrix.tax} />
              <Row k="Статус ПДВ" v={props.matrix.vat} />
              <div className="sm:col-span-2">
                <Row k="Підстави для збільшення" v={props.matrix.bonuses.length ? props.matrix.bonuses.join("; ") : "немає"} />
              </div>
            </dl>
          </section>

          {props.sections.map((s) => (
            <section key={s.name} className="space-y-3">
              <h2 className="text-lg font-bold text-brand">{s.name}</h2>
              {s.fields.map((f) => (
                <FieldCard key={f.id} field={f} comments={props.comments.filter((c) => c.target === f.id)} issues={issuesFor(f.id)} />
              ))}
              {s.name === "Резюме проекту" && (
                <>
                  {issuesFor("investments").map((x, k) => <IssueNote key={k} issue={x} />)}
                  <InvestmentsCard items={props.investments} comments={props.comments.filter((c) => c.target === "investments")} />
                </>
              )}
              {s.name === "Кадровий план" && (
                <>
                  {issuesFor("staff").map((x, k) => <IssueNote key={k} issue={x} />)}
                  <StaffCard staff={props.staff} comments={props.comments.filter((c) => c.target === "staff")} />
                </>
              )}
            </section>
          ))}
        </div>
      ) : (
        <PnlTable pnl={props.pnl} comments={props.comments} />
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="card py-3">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 font-bold">{value}</p>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-slate-100 py-1">
      <dt className="text-slate-500">{k}</dt>
      <dd className="text-right font-medium">{v}</dd>
    </div>
  );
}

function TabButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold ${active ? "border-brand text-brand" : "border-transparent text-slate-500 hover:text-slate-800"}`}
    >
      {children}
    </button>
  );
}

const SEVERITY: Record<ReviewIssue["severity"], { label: string; cls: string }> = {
  error: { label: "Помилка", cls: "bg-red-100 text-red-800" },
  warning: { label: "Звернути увагу", cls: "bg-amber-100 text-amber-900" },
  tip: { label: "Порада", cls: "bg-sky-100 text-sky-900" },
};

function IssueNote({ issue }: { issue: ReviewIssue }) {
  const sv = SEVERITY[issue.severity];
  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
      <span className={`mr-2 rounded px-1.5 py-0.5 text-xs font-semibold ${sv.cls}`}>{sv.label}</span>
      <b>{issue.problem}</b>
      <p className="mt-1 text-slate-600">Що зробити: {issue.fix}</p>
    </div>
  );
}

function ReviewPanel({
  review,
  labels,
  comments,
  canRecheck,
  onShowPnl,
}: {
  review?: Review;
  labels: Record<string, string>;
  comments: CommentView[];
  canRecheck: boolean;
  onShowPnl: () => void;
}) {
  const [recheckState, recheck, rechecking] = useActionState<ActionState, FormData>(recheckAction, {});
  const where = (t: string) =>
    labels[t] ?? (t === "investments" ? "Інвестиційний план" : t === "staff" ? "Кадровий план" : t === "pnl" ? "Прибутки та збитки" : "Загалом");
  const recheckForm = canRecheck && (
    <form action={recheck} className="flex flex-col items-start gap-1">
      {rechecking && <DraftWaiting title="Перевіряємо план…" note="Це займе 1–2 хвилини. Не закривайте сторінку." />}
      <SubmitButton className="btn-secondary text-sm" pending={rechecking} pendingText="Перевіряємо…">
        {review ? "Перевірити ще раз" : "Перевірити план"}
      </SubmitButton>
      <FormMessage state={recheckState} />
    </form>
  );
  if (!review) {
    return (
      <section className="card flex flex-wrap items-center justify-between gap-3 border-brand/30">
        <p className="text-sm text-slate-700">Перевірте план: застосунок покаже помилки і що виправити.</p>
        {recheckForm}
      </section>
    );
  }
  const counts = (["error", "warning", "tip"] as const).map((k) => [k, review.issues.filter((i) => i.severity === k).length] as const);
  return (
    <section className="card space-y-4 border-brand/30">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold text-brand">Результат перевірки вашого плану</h2>
        <div className="flex gap-2 text-xs">
          {counts.map(([k, n]) => (
            <span key={k} className={`rounded px-2 py-0.5 font-semibold ${SEVERITY[k].cls}`}>
              {SEVERITY[k].label}: {n}
            </span>
          ))}
        </div>
      </div>
      <p className="text-sm text-slate-700">{review.summary}</p>
      {canRecheck && <p className="text-xs text-amber-800">План змінився після цієї перевірки.</p>}
      {review.issues.length > 0 && (
        <ol className="space-y-2">
          {review.issues.map((x, k) => {
            const key = `${review.createdAt}#${k}`;
            return (
              <li key={key} className="rounded-lg border border-slate-200 p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded px-1.5 py-0.5 text-xs font-semibold ${SEVERITY[x.severity].cls}`}>{SEVERITY[x.severity].label}</span>
                  {x.target === "pnl" ? (
                    <button type="button" className="text-xs font-semibold text-brand underline" onClick={onShowPnl}>{where(x.target)}</button>
                  ) : x.target === "general" ? (
                    <span className="text-xs text-slate-500">{where(x.target)}</span>
                  ) : (
                    <a href={`#${x.target}`} className="text-xs font-semibold text-brand underline">{where(x.target)}</a>
                  )}
                </div>
                <p className="mt-1 font-semibold">{x.problem}</p>
                <p className="text-slate-600">Що зробити: {x.fix}</p>
                <IssueFix issueKey={key} comment={comments.filter((c) => c.issue === key).at(-1)} />
              </li>
            );
          })}
        </ol>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <p className="text-xs text-slate-500">
          Позначте «Виправити з AI» біля зауважень і натисніть «Застосувати коментарі». Ці зауваження ШІ виправить разом із вашими коментарями до полів.
        </p>
        {recheckForm}
      </div>
    </section>
  );
}

/** Comment and "fix with AI" switch for one item of the plan check. */
function IssueFix({ issueKey, comment }: { issueKey: string; comment?: CommentView }) {
  const [state, add] = useActionState<ActionState, FormData>(addCommentAction, {});
  const [removing, startRemove] = useTransition();
  if (comment?.status === "done") {
    return (
      <div className="mt-2 rounded-lg bg-green-50 p-2 text-xs text-green-900">
        <b>Виправлено з AI.</b> {comment.reply}
      </div>
    );
  }
  if (comment) {
    const own = comment.text.split("Коментар заявника: ")[1];
    return (
      <div className="mt-2 flex flex-wrap items-start justify-between gap-2 rounded-lg bg-amber-50 p-2 text-xs text-amber-900">
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            checked
            disabled={removing}
            className="mt-0.5"
            onChange={() => {
              const f = new FormData();
              f.set("id", comment.id);
              startRemove(() => deleteCommentAction(f));
            }}
          />
          <span>
            <b>Виправити з AI</b> — буде виправлено, коли натиснете «Застосувати коментарі».
            {own && <span className="block text-amber-800">Ваш коментар: {own}</span>}
          </span>
        </label>
      </div>
    );
  }
  return (
    <form action={add} className="mt-2 space-y-1">
      <input type="hidden" name="issue" value={issueKey} />
      <textarea name="text" rows={1} maxLength={2000} className="input text-xs" placeholder="Ваш коментар до цього зауваження (необов’язково)" />
      <label className="flex items-center gap-2 text-xs font-medium">
        <input type="checkbox" onChange={(e) => e.currentTarget.form?.requestSubmit()} />
        Виправити з AI
      </label>
      <FormMessage state={state} />
    </form>
  );
}

function ChecksPanel({ checks }: { checks: Check[] }) {
  const errors = checks.filter((c) => c.level === "error");
  const warnings = checks.filter((c) => c.level === "warning");
  const ok = checks.filter((c) => c.level === "ok");
  return (
    <details className="card" open={errors.length > 0}>
      <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3">
        <span className="font-semibold">Перевірки програми</span>
        {errors.length > 0 ? (
          <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">помилок: {errors.length}</span>
        ) : (
          <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">усі обов’язкові перевірки пройдено</span>
        )}
        {warnings.length > 0 && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">зауважень: {warnings.length}</span>}
      </summary>
      <ul className="mt-3 space-y-2 text-sm">
        {[...errors, ...warnings, ...ok].map((c) => (
          <li key={c.id} className="flex gap-2">
            <span className={c.level === "ok" ? "text-green-700" : c.level === "warning" ? "text-amber-700" : "text-red-700"}>
              {c.level === "ok" ? "✓" : c.level === "warning" ? "!" : "✗"}
            </span>
            <span>
              <b>{c.title}.</b> {c.message}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}

function CommentThread({ target, comments, compact }: { target: string; comments: CommentView[]; compact?: boolean }) {
  const [openForm, setOpenForm] = useState(!compact);
  const [formKey, setFormKey] = useState(0);
  const [state, add] = useActionState<ActionState, FormData>(async (s: ActionState, f: FormData) => {
    const r = await addCommentAction(s, f);
    if (r.ok) {
      if (compact) setOpenForm(false);
      setFormKey((k) => k + 1);
    }
    return r;
  }, {});
  return (
    <div className="space-y-2">
      {comments.map((c) => (
        <div key={c.id} className={`rounded-lg p-2 text-xs ${c.status === "open" ? "bg-amber-50" : "bg-slate-50"}`}>
          <div className="flex items-start justify-between gap-2">
            <p>
              <b>Ви:</b> {c.text}
            </p>
            {c.status === "open" && (
              <form action={deleteCommentAction}>
                <input type="hidden" name="id" value={c.id} />
                <button className="text-slate-400 hover:text-red-700" aria-label="Видалити коментар">✕</button>
              </form>
            )}
          </div>
          {c.reply && (
            <p className="mt-1 text-slate-600">
              <b>ШІ:</b> {c.reply}
            </p>
          )}
          {c.status === "open" && <p className="mt-1 text-amber-700">Чекає на застосування</p>}
        </div>
      ))}
      {openForm ? (
        <form key={formKey} action={add} className="space-y-2">
          <input type="hidden" name="target" value={target} />
          {!compact && <label className="text-xs font-medium text-slate-600" htmlFor={`c-${target}`}>💬 Коментар для ШІ</label>}
          <textarea id={`c-${target}`} name="text" rows={2} className="input text-xs" placeholder="Що змінити? Наприклад: «ціна кави 50 грн, а не 55»" autoFocus={compact} maxLength={2000} />
          <div className="flex gap-2">
            <SubmitButton className="btn-primary px-3 py-1 text-xs">Додати коментар</SubmitButton>
            {compact && <button type="button" className="btn-ghost text-xs" onClick={() => setOpenForm(false)}>Скасувати</button>}
          </div>
          <FormMessage state={state} />
        </form>
      ) : (
        <button type="button" className={`btn-ghost ${compact ? "text-xs" : "text-xs"}`} onClick={() => setOpenForm(true)}>
          💬 Коментувати
        </button>
      )}
    </div>
  );
}

function FieldCard({ field, comments, issues = [] }: { field: FieldView; comments: CommentView[]; issues?: ReviewIssue[] }) {
  const [editing, setEditing] = useState(false);
  const [state, save] = useActionState<ActionState, FormData>(async (s: ActionState, f: FormData) => {
    const r = await editTextAction(s, f);
    if (r.ok) setEditing(false);
    return r;
  }, {});
  return (
    <div id={field.id} className="card space-y-2">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-semibold">{field.label}</h3>
          {field.financial && <p className="text-xs text-slate-500">Цифри взято з розрахунку «Прибутки та збитки».</p>}
        </div>
        {field.editable && !editing && (
          <button type="button" className="btn-secondary shrink-0 px-4 py-2 text-sm" onClick={() => setEditing(true)}>
            ✎ Редагувати
          </button>
        )}
      </div>
      {issues.map((x, k) => (
        <IssueNote key={k} issue={x} />
      ))}
      {editing ? (
        <form action={save} className="space-y-2">
          <input type="hidden" name="field" value={field.id} />
          <textarea name="text" defaultValue={field.text} rows={Math.min(16, Math.max(4, Math.ceil(field.text.length / 90)))} className="input" maxLength={8000} />
          <div className="flex gap-2">
            <SubmitButton className="btn-primary px-3 py-1 text-xs">Зберегти</SubmitButton>
            <button type="button" className="btn-ghost text-xs" onClick={() => setEditing(false)}>Скасувати</button>
          </div>
          <FormMessage state={state} />
        </form>
      ) : (
        <p className={`whitespace-pre-line text-sm ${field.text ? "text-slate-800" : "italic text-red-700"}`}>{field.text || "Порожньо"}</p>
      )}
      {field.editable && <CommentThread target={field.id} comments={comments} />}
    </div>
  );
}

function InvestmentsCard({ items, comments }: { items: Investment[]; comments: CommentView[] }) {
  const grant = items.filter((x) => x.funding === "grant");
  const own = items.filter((x) => x.funding === "own");
  const table = (rows: Investment[], title: string) => (
    <div>
      <h4 className="mb-2 text-sm font-semibold">{title}</h4>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-slate-500">
              <th className="py-1 pr-3">Стаття витрат</th>
              <th className="py-1 pr-3 text-right">Сума, грн</th>
              <th className="py-1 pr-3">Місяць</th>
              <th className="py-1">Обґрунтування</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((x, i) => (
              <tr key={i} className="border-b border-slate-100 align-top">
                <td className="py-2 pr-3">
                  {x.name}
                  <div className="text-xs text-slate-500">{catLabel(x.category)}</div>
                </td>
                <td className="py-2 pr-3 text-right font-medium">{nf0.format(x.amount)}</td>
                <td className="py-2 pr-3">{x.month}-й</td>
                <td className="py-2 text-slate-600">{x.justification}</td>
              </tr>
            ))}
            <tr>
              <td className="py-2 font-semibold">Разом</td>
              <td className="py-2 pr-3 text-right font-semibold">{nf0.format(rows.reduce((s, x) => s + x.amount, 0))}</td>
              <td colSpan={2} />
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
  return (
    <div id="investments" className="card space-y-4">
      <h3 className="font-semibold">Інвестиційний план</h3>
      {table(grant, "За рахунок грантових коштів")}
      {own.length > 0 && table(own, "Власні або залучені кошти")}
      <CommentThread target="investments" comments={comments} />
    </div>
  );
}

function StaffCard({ staff, comments }: { staff: Staff[]; comments: CommentView[] }) {
  return (
    <div id="staff" className="card space-y-3">
      <h3 className="font-semibold">Посади в розрахунку</h3>
      {staff.length === 0 ? (
        <p className="text-sm text-slate-600">Найманих працівників немає.</p>
      ) : (
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-xs text-slate-500">
              <th className="py-1">Посада</th>
              <th className="py-1">Кількість</th>
              <th className="py-1 text-right">Зарплата, грн</th>
              <th className="py-1">З місяця</th>
              <th className="py-1">Тип</th>
            </tr>
          </thead>
          <tbody>
            {staff.map((s, i) => (
              <tr key={i} className="border-b border-slate-100">
                <td className="py-1">{s.title}</td>
                <td className="py-1">{s.count}</td>
                <td className="py-1 text-right">{nf0.format(s.salary)}</td>
                <td className="py-1">{s.startMonth}-го</td>
                <td className="py-1">{s.isNew ? "нове місце" : "діючий"}, {s.employment}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <CommentThread target="staff" comments={comments} />
    </div>
  );
}

/** One editable cell of «Прибутки та збитки». */
function EditableCell({ row, month, value, edited }: { row: number; month: number; value: number; edited: boolean }) {
  const [editing, setEditing] = useState(false);
  const [saving, startSave] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const save = (raw: string) => {
    setEditing(false);
    if (raw.replace(/\s/g, "") === String(Math.round(value * 100) / 100)) return;
    startSave(async () => {
      const r = await editCellAction(row, month, raw);
      setError(r.error ?? null);
    });
  };
  const base = `whitespace-nowrap border-b border-slate-100 px-1 py-0.5 text-right ${edited ? "bg-amber-100" : ""}`;
  if (editing) {
    return (
      <td className={base}>
        <input
          autoFocus
          defaultValue={Math.round(value * 100) / 100}
          inputMode="decimal"
          aria-label={`Рядок ${row}, місяць ${month}`}
          className="w-24 rounded border border-brand px-1 py-0.5 text-right text-xs"
          onKeyDown={(e) => {
            if (e.key === "Enter") save(e.currentTarget.value);
            if (e.key === "Escape") setEditing(false);
          }}
          onBlur={(e) => save(e.currentTarget.value)}
        />
      </td>
    );
  }
  return (
    <td className={base} title={error ?? (edited ? "Змінено вручну. Очистіть значення, щоб повернути розрахунок." : "Натисніть, щоб змінити")}>
      <button
        type="button"
        onClick={() => setEditing(true)}
        className={`w-full rounded px-2 py-1 text-right hover:bg-brand-light ${saving ? "opacity-50" : ""} ${error ? "text-red-700" : value < 0 ? "text-red-700" : value === 0 ? "text-slate-300" : ""}`}
      >
        {nf0.format(value)}
      </button>
    </td>
  );
}

function PnlTable({ pnl, comments }: { pnl: { term: number; months: string[]; rows: PnlRowView[]; openingCash: number; notes: string }; comments: CommentView[] }) {
  const [active, setActive] = useState<number | null>(null);
  const forRow = (r: number) => comments.filter((c) => c.target === `pnl:${r}` || c.target.startsWith(`pnl:${r}:`));
  const activeRow = pnl.rows.find((r) => r.row === active);
  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600">
        Підсумкові рядки рахує застосунок за тими ж формулами, що й шаблон. Натисніть на число в рядку доходів, витрат, зарплат чи податків, щоб змінити його:
        Enter — зберегти, Esc — скасувати, порожнє значення повертає розрахунок. Змінені клітинки підсвічено{" "}
        <span className="rounded bg-amber-100 px-1">жовтим</span>. Натисніть на назву рядка, щоб прокоментувати його. Залишок коштів на початок проєкту:{" "}
        <b>{nf0.format(pnl.openingCash)} грн</b>.
      </p>
      {activeRow && (
        <div className="card space-y-2 border-brand/40">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="font-semibold">{activeRow.label}</h3>
              {activeRow.description && <p className="text-xs text-slate-600">{activeRow.description}</p>}
            </div>
            <button type="button" className="btn-ghost text-xs" onClick={() => setActive(null)}>Закрити</button>
          </div>
          <CommentThread target={`pnl:${activeRow.row}`} comments={forRow(activeRow.row)} />
        </div>
      )}
      <div className="overflow-auto rounded-xl border border-slate-200 bg-white shadow-sm" style={{ maxHeight: "70vh" }}>
        <table className="border-separate border-spacing-0 text-xs">
          <thead className="sticky top-0 z-20 bg-slate-100">
            <tr>
              <th className="sticky left-0 z-30 min-w-72 border-b border-r border-slate-200 bg-slate-100 px-3 py-2 text-left">Стаття</th>
              <th className="border-b border-slate-200 px-3 py-2 text-right">Всього</th>
              {pnl.months.map((m, i) => (
                <th key={i} className="whitespace-nowrap border-b border-slate-200 px-3 py-2 text-right font-medium">
                  <div>{i + 1}</div>
                  <div className="font-normal text-slate-500">{m.replace(" р.", "")}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pnl.rows.map((r) => {
              const n = forRow(r.row).length;
              return (
                <tr key={r.row} className={r.total ? "bg-slate-50 font-semibold" : ""}>
                  <td className={`sticky left-0 z-10 border-b border-r border-slate-200 px-3 py-1.5 ${r.total ? "bg-slate-50" : "bg-white"}`}>
                    <button type="button" className="text-left hover:text-brand hover:underline" onClick={() => setActive(r.row)} title={r.description || undefined}>
                      {r.label}
                      {n > 0 && <span className="ml-1 rounded-full bg-amber-100 px-1.5 text-[10px] text-amber-800">💬 {n}</span>}
                    </button>
                  </td>
                  <td className="border-b border-slate-100 px-3 py-1.5 text-right font-semibold">{r.sum === null ? "" : nf0.format(r.sum)}</td>
                  {r.values.map((v, i) =>
                    r.editable ? (
                      <EditableCell key={i} row={r.row} month={i + 1} value={v} edited={r.edited.includes(i + 1)} />
                    ) : (
                      <td key={i} className={`whitespace-nowrap border-b border-slate-100 px-3 py-1.5 text-right ${v < 0 ? "text-red-700" : v === 0 ? "text-slate-300" : ""}`}>
                        {nf0.format(v)}
                      </td>
                    ),
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {pnl.notes && (
        <div className="card text-sm">
          <h3 className="mb-1 font-semibold">Пояснення до розрахунків</h3>
          <p className="whitespace-pre-line text-slate-700">{pnl.notes}</p>
        </div>
      )}
    </div>
  );
}
