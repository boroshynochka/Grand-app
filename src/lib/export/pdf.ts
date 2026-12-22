// PDF summary of the plan: key numbers, budget, checks, and interview preparation.

import PDFDocument from "pdfkit";
import path from "node:path";
import { PROJECT_TYPE_LABEL, TAX_SYSTEM_LABEL, TERM_LABEL } from "../rules";
import { PLAN_FIELDS, SECTIONS } from "../template/fields";
import type { Check } from "../plan/checks";
import type { Metrics } from "../plan/metrics";
import { ROW_LABELS, TOTAL_ROWS, VIEW_ROWS, fmt, type Pnl } from "../plan/pnl";
import { monthName } from "../plan/dates";
import type { Draft, ProjectSetup } from "../plan/types";

const FONT = path.join(process.cwd(), "assets", "fonts", "DejaVuSans.ttf");
const FONT_BOLD = path.join(process.cwd(), "assets", "fonts", "DejaVuSans-Bold.ttf");

export interface PrepData {
  summary: string;
  strengths: string[];
  weakPoints: string[];
  questions: { question: string; answer: string }[];
}

function startDoc(title: string) {
  const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: title } });
  doc.registerFont("r", FONT);
  doc.registerFont("b", FONT_BOLD);
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));
  return { doc, done };
}

const pct = (x: number | null) => (x === null ? "—" : `${fmt(x * 100, 1)}%`);

export async function buildSummaryPdf(title: string, setup: ProjectSetup, draft: Draft, m: Metrics, checks: Check[], prep: PrepData): Promise<Buffer> {
  const { doc, done } = startDoc(`Підсумок бізнес-плану: ${title}`);

  const h1 = (t: string) => doc.font("b").fontSize(18).fillColor("#14365d").text(t).moveDown(0.4);
  const h2 = (t: string) => {
    if (doc.y > 720) doc.addPage();
    doc.moveDown(0.6).font("b").fontSize(13).fillColor("#14365d").text(t).moveDown(0.3);
  };
  const p = (t: string) => doc.font("r").fontSize(10).fillColor("#222").text(t, { align: "left" }).moveDown(0.3);
  const row = (k: string, v: string) => {
    const y = doc.y;
    doc.font("r").fontSize(10).fillColor("#555").text(k, 50, y, { width: 260 });
    const y1 = doc.y;
    doc.font("b").fillColor("#222").text(v, 320, y, { width: 225 });
    doc.y = Math.max(y1, doc.y) + 2;
    doc.x = 50;
  };

  h1(title);
  p(`${PROJECT_TYPE_LABEL[setup.type]} · ${TERM_LABEL[setup.term]} · ${monthName(setup.startMonth, 1)} – ${monthName(setup.startMonth, setup.term)}`);
  p(`${setup.legalForm === "fop" ? "ФОП" : "Юридична особа"}, ${TAX_SYSTEM_LABEL[setup.taxSystem]}, ${setup.vatPayer ? "платник ПДВ" : "неплатник ПДВ"}. Версія бізнес-плану ${draft.version}.`);
  doc.font("r").fontSize(9).fillColor("#8a5a00").text("Документ для підготовки до перевірки та співбесіди. Він не є частиною заявки. Застосунок готує документи, але не гарантує отримання гранту.").moveDown(0.5);

  if (prep.summary) {
    h2("Коротко про план");
    p(prep.summary);
  }

  h2("Ключові показники");
  row("Запитувана сума гранту", `${fmt(setup.requestedGrant)} грн`);
  row("Загальний бюджет проєкту", `${fmt(m.totalInvestment)} грн (власні кошти ${fmt(m.ownInvestment)} грн)`);
  row(`Дохід за ${m.term} міс.`, `${fmt(m.totalRevenue)} грн`);
  row("Прибуток від діяльності", `${fmt(m.operatingProfit)} грн`);
  row("Рентабельність діяльності", pct(m.profitability));
  row("Рентабельність інвестицій (ROI)", pct(m.roi));
  row("Внутрішня норма прибутковості (IRR)", pct(m.irr));
  row("Строк окупності", m.paybackMonth ? `${m.paybackMonth} міс.` : "поза строком проєкту");
  row("Точка беззбитковості", m.breakEvenMonth ? `${m.breakEvenMonth}-й місяць` : "не досягається");
  row("Податки, збори та ЄСВ за строк", `${fmt(m.totalTaxes)} грн`);
  row("Нові робочі місця", String(m.newJobs));
  row("Найменший залишок коштів", `${fmt(m.minCash)} грн (${m.minCashMonth}-й міс.)`);

  h2("Дохід і прибуток за роками");
  m.revenueByYear.forEach((v, i) => row(`${i + 1}-й рік`, `дохід ${fmt(v)} грн · прибуток ${fmt(m.profitByYear[i])} грн`));

  h2("Інвестиційний план");
  for (const x of draft.assumptions.investments) {
    row(`${x.name} (${x.funding === "grant" ? "грант" : "власні"}, ${x.month}-й міс.)`, `${fmt(x.amount)} грн`);
  }

  h2("Перевірки");
  for (const c of checks) {
    const mark = c.level === "ok" ? "✓" : c.level === "warning" ? "!" : "✗";
    doc.font("b").fontSize(10).fillColor(c.level === "ok" ? "#1b7a3d" : c.level === "warning" ? "#8a5a00" : "#b00020").text(`${mark} ${c.title}`);
    doc.font("r").fontSize(9).fillColor("#444").text(c.message).moveDown(0.2);
  }

  if (prep.strengths.length) {
    h2("Сильні сторони");
    prep.strengths.forEach((s) => p(`• ${s}`));
  }
  if (prep.weakPoints.length) {
    h2("Де можуть бути питання");
    prep.weakPoints.forEach((s) => p(`• ${s}`));
  }
  if (prep.questions.length) {
    h2("Ймовірні питання на співбесіді");
    prep.questions.forEach((q, i) => {
      if (doc.y > 740) doc.addPage();
      doc.font("b").fontSize(10).fillColor("#222").text(`${i + 1}. ${q.question}`);
      doc.font("r").fontSize(10).fillColor("#333").text(q.answer).moveDown(0.4);
    });
  }

  p("Повний текст плану — у файлі «Бізнес-план (PDF)» або в Excel.");

  doc.end();
  return done;
}

const BALANCE_ROWS = new Set([50, 71, 76, 78]);

/** The full plan as PDF: every "Бізнес план" field, the budget, the staff and the P&L by year. */
export async function buildPlanPdf(title: string, setup: ProjectSetup, draft: Draft, pnl: Pnl, m: Metrics): Promise<Buffer> {
  const { doc, done } = startDoc(`Бізнес-план: ${title}`);
  const h2 = (t: string) => {
    if (doc.y > 700) doc.addPage();
    doc.moveDown(0.6).font("b").fontSize(13).fillColor("#14365d").text(t, 50).moveDown(0.3);
  };
  const p = (t: string) => doc.font("r").fontSize(10).fillColor("#222").text(t, 50, undefined, { width: 495 }).moveDown(0.3);

  doc.font("b").fontSize(18).fillColor("#14365d").text(title).moveDown(0.3);
  p(`${PROJECT_TYPE_LABEL[setup.type]} · ${TERM_LABEL[setup.term]} · ${monthName(setup.startMonth, 1)} – ${monthName(setup.startMonth, setup.term)}`);
  p(`${setup.legalForm === "fop" ? "ФОП" : "Юридична особа"}, ${TAX_SYSTEM_LABEL[setup.taxSystem]}, ${setup.vatPayer ? "платник ПДВ" : "неплатник ПДВ"}. Запитувана сума гранту ${fmt(setup.requestedGrant)} грн. Версія ${draft.version}.`);
  doc.font("r").fontSize(9).fillColor("#8a5a00").text("Блок «Загальні відомості» заповніть самі в Excel-файлі. Для подачі використовуйте Excel на офіційному шаблоні.").moveDown(0.4);

  for (const section of SECTIONS) {
    const fields = PLAN_FIELDS.filter((f) => f.section === section && draft.texts[f.id]);
    if (!fields.length) continue;
    h2(section);
    for (const f of fields) {
      if (doc.y > 720) doc.addPage();
      doc.font("b").fontSize(10.5).fillColor("#14365d").text(f.label, 50).moveDown(0.1);
      p(draft.texts[f.id]);
    }
  }

  const table = (cols: { title: string; width: number; align?: "left" | "right" }[], rows: string[][], opts: { bold?: (i: number) => boolean; size?: number; left?: number } = {}) => {
    const size = opts.size ?? 9;
    const left = opts.left ?? 50;
    const header = () => {
      let x = left;
      const y = doc.y;
      doc.font("b").fontSize(size).fillColor("#14365d");
      cols.forEach((c) => {
        doc.text(c.title, x, y, { width: c.width - 4, align: c.align ?? "left" });
        x += c.width;
      });
      doc.y = Math.max(doc.y, y + size + 4);
    };
    header();
    rows.forEach((r, i) => {
      const bottom = doc.page.height - doc.page.margins.bottom - 30;
      if (doc.y > bottom) {
        doc.addPage({ size: "A4", layout: doc.page.width > doc.page.height ? "landscape" : "portrait", margin: 40 });
        header();
      }
      const y = doc.y;
      let x = left;
      let maxY = y;
      cols.forEach((c, j) => {
        doc.font(opts.bold?.(i) ? "b" : "r").fontSize(size).fillColor("#222").text(r[j] ?? "", x, y, { width: c.width - 4, align: c.align ?? "left" });
        maxY = Math.max(maxY, doc.y);
        x += c.width;
      });
      doc.y = maxY + 2;
    });
    doc.x = left;
  };

  h2("Інвестиційний план");
  const inv = draft.assumptions.investments;
  table(
    [{ title: "Стаття витрат", width: 230 }, { title: "Джерело", width: 70 }, { title: "Місяць", width: 55, align: "right" }, { title: "Сума, грн", width: 140, align: "right" }],
    [
      ...inv.map((x) => [x.name, x.funding === "grant" ? "грант" : "власні", String(x.month), fmt(x.amount)]),
      ["Разом", "", "", fmt(m.totalInvestment)],
    ],
    { bold: (i) => i === inv.length },
  );

  if (draft.assumptions.staff.length) {
    h2("Працівники");
    table(
      [{ title: "Посада", width: 200 }, { title: "Кількість", width: 65, align: "right" }, { title: "Зарплата, грн/міс.", width: 110, align: "right" }, { title: "З місяця", width: 60, align: "right" }, { title: "Нове місце", width: 60 }],
      draft.assumptions.staff.map((x) => [x.title, String(x.count), fmt(x.salary), String(x.startMonth), x.isNew ? "так" : "ні"]),
    );
  }

  // P&L by year on a landscape page.
  doc.addPage({ size: "A4", layout: "landscape", margin: 40 });
  doc.font("b").fontSize(14).fillColor("#14365d").text("Прибутки та збитки за роками, грн", 40).moveDown(0.4);
  const years = Math.ceil(setup.term / 12);
  const yearVal = (r: number, y: number) => {
    const vals = pnl.rows[r].slice(y * 12, Math.min((y + 1) * 12, setup.term));
    return BALANCE_ROWS.has(r) ? vals[vals.length - 1] ?? 0 : vals.reduce((a, b) => a + b, 0);
  };
  const labelW = 762 - 85 * (years + 1);
  table(
    [{ title: "Показник", width: labelW }, ...Array.from({ length: years }, (_, y) => ({ title: `${y + 1}-й рік`, width: 85, align: "right" as const })), { title: "Разом", width: 85, align: "right" }],
    VIEW_ROWS.map((r) => [
      ROW_LABELS[r] ?? `Рядок ${r}`,
      ...Array.from({ length: years }, (_, y) => fmt(yearVal(r, y))),
      BALANCE_ROWS.has(r) ? "" : fmt(pnl.rows[r].slice(0, setup.term).reduce((a, b) => a + b, 0)),
    ]),
    { bold: (i) => TOTAL_ROWS.has(VIEW_ROWS[i]), size: 8, left: 40 },
  );
  doc.moveDown(0.5).font("r").fontSize(8).fillColor("#555").text("Для залишків коштів показано значення на кінець року. Помісячний розрахунок — у файлі Excel.", 40);

  doc.end();
  return done;
}
