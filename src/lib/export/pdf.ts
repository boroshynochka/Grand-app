// PDF summary of the plan: key numbers, budget, checks, and interview preparation.

import PDFDocument from "pdfkit";
import path from "node:path";
import { PROJECT_TYPE_LABEL, TAX_SYSTEM_LABEL, TERM_LABEL } from "../rules";
import { AI_FIELDS } from "../template/fields";
import type { Check } from "../plan/checks";
import type { Metrics } from "../plan/metrics";
import { fmt } from "../plan/pnl";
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

const pct = (x: number | null) => (x === null ? "—" : `${fmt(x * 100, 1)}%`);

export async function buildSummaryPdf(title: string, setup: ProjectSetup, draft: Draft, m: Metrics, checks: Check[], prep: PrepData): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", margin: 50, info: { Title: `Підсумок бізнес-плану: ${title}` } });
  doc.registerFont("r", FONT);
  doc.registerFont("b", FONT_BOLD);
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));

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

  doc.addPage();
  h1("Текст бізнес-плану");
  for (const f of AI_FIELDS) {
    const t = draft.texts[f.id];
    if (!t) continue;
    if (doc.y > 720) doc.addPage();
    doc.font("b").fontSize(10.5).fillColor("#14365d").text(f.label).moveDown(0.1);
    p(t);
  }

  doc.end();
  return done;
}
