import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { evaluate, getProject, limitsFor, listComments } from "@/lib/service";
import { BONUSES, PROJECT_TYPE_LABEL, TAX_SYSTEM_LABEL, TERM_LABEL, maxGrant } from "@/lib/rules";
import { PLAN_FIELDS, SECTIONS } from "@/lib/template/fields";
import { EDITABLE_ROWS, ROW_LABELS, TOTAL_ROWS, VIEW_ROWS, fmt } from "@/lib/plan/pnl";
import { monthName } from "@/lib/plan/dates";
import { PlanView } from "./PlanView";

export const maxDuration = 300;

export default async function PlanPage() {
  const user = await requireUser();
  const p = await getProject(user.id);
  if (!p) redirect("/app/new");
  if (!p.draft) {
    return (
      <div className="card text-center">
        <h1 className="text-xl font-bold">Чернетки ще немає</h1>
        <p className="mt-2 text-slate-600">Дайте відповіді на питання і натисніть «Створити чернетку плану».</p>
        <Link href="/app/project" className="btn-primary mt-4">До питань</Link>
      </div>
    );
  }
  const ev = evaluate(p)!;
  const comments = await listComments(p.id);
  const s = p.setup;
  const months = Array.from({ length: s.term }, (_, i) => monthName(s.startMonth, i + 1));

  return (
    <PlanView
      title={p.title}
      version={p.draft.version}
      updatedAt={p.draft.updatedAt}
      matrix={{
        type: PROJECT_TYPE_LABEL[s.type],
        term: TERM_LABEL[s.term],
        grant: fmt(s.requestedGrant),
        max: fmt(maxGrant(s.type, s.bonuses)),
        tax: TAX_SYSTEM_LABEL[s.taxSystem],
        vat: s.vatPayer ? "Платник ПДВ" : "Неплатник ПДВ",
        bonuses: BONUSES.filter((b) => s.bonuses[b.id]).map((b) => `${b.label} (+${Math.round(b.pct * 100)}%)`),
      }}
      sections={SECTIONS.map((name) => ({
        name,
        fields: PLAN_FIELDS.filter((f) => f.section === name).map((f) => ({
          id: f.id,
          label: f.label,
          hint: f.hint,
          editable: f.source === "ai",
          financial: !!f.financial,
          text:
            f.source === "ai"
              ? p.draft!.texts[f.id] ?? ""
              : f.id === "version"
                ? `Версія ${p.draft!.version}`
                : f.id === "date"
                  ? new Date(p.draft!.updatedAt).toLocaleDateString("uk-UA")
                  : String(ev.metrics.newJobs),
        })),
      }))}
      investments={p.draft.assumptions.investments}
      staff={p.draft.assumptions.staff}
      pnl={{
        term: s.term,
        months,
        rows: VIEW_ROWS.map((r) => ({
          row: r,
          label: ROW_LABELS[r],
          total: TOTAL_ROWS.has(r),
          description: ev.pnl.descriptions[r] ?? "",
          values: ev.pnl.rows[r].slice(0, s.term),
          sum: [76, 78, 71, 50].includes(r) ? null : ev.pnl.rows[r].slice(0, s.term).reduce((a: number, b: number) => a + b, 0),
          editable: EDITABLE_ROWS.has(r),
          edited: Object.keys(p.draft!.cellEdits ?? {})
            .filter((k) => k.startsWith(`${r}:`))
            .map((k) => Number(k.split(":")[1])),
        })),
        openingCash: ev.pnl.openingCash,
        notes: p.draft.assumptions.notes,
      }}
      checks={ev.checks}
      metrics={{
        revenue: fmt(ev.metrics.totalRevenue),
        profit: fmt(ev.metrics.operatingProfit),
        payback: ev.metrics.paybackMonth ? `${ev.metrics.paybackMonth} міс.` : "поза строком",
        breakEven: ev.metrics.breakEvenMonth ? `${ev.metrics.breakEvenMonth}-й міс.` : "—",
        irr: ev.metrics.irr === null ? "—" : `${fmt(ev.metrics.irr * 100, 1)}%`,
        taxes: fmt(ev.metrics.totalTaxes),
        minCash: fmt(ev.metrics.minCash),
      }}
      comments={comments.map((c) => ({ id: c.id, target: c.target, text: c.text, status: c.status, reply: c.reply, issue: c.issue, createdAt: c.createdAt.toISOString() }))}
      revisionsLeft={limitsFor(user).revisions - p.revisionsUsed}
      revisionsTotal={limitsFor(user).revisions}
      review={p.draft.review}
      imported={!!p.draft.imported}
      canRecheck={p.draft.review?.version !== p.draft.version}
      textsStale={!!p.draft.textsStale}
    />
  );
}
