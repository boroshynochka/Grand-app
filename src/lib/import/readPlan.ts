// Reads a business plan filled in on the official template ("Перевірити мій").
// The "Загальні відомості" block (name, codes, address, contacts) is never read.

import ExcelJS from "exceljs";
import { readFile } from "node:fs/promises";
import { BONUSES, PROJECT_TYPE_LABEL, TAX_SYSTEM_LABEL, TERM_LABEL, type Bonuses, type ProjectType, type SpendCategory, type TaxSystem, type Term } from "../rules";
import { GRANT_ROWS, OWN_ROWS, PLAN_FIELDS } from "../template/fields";
import { IMPORTED_BASE_ROWS, MONTHS, TAX_ROWS } from "../plan/pnl";
import { defaultStartMonth } from "../plan/dates";
import { TEMPLATE_PATH, monthColumn } from "../export/excel";
import type { Assumptions, ImportedPnl, Investment, PlanTexts, ProjectSetup, Staff } from "../plan/types";

export class PlanFileError extends Error {}

export interface ImportedPlan {
  setup: ProjectSetup;
  texts: PlanTexts;
  assumptions: Assumptions;
  imported: ImportedPnl;
}

type CellValue = ExcelJS.CellValue;

function text(v: CellValue): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === "object") {
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("result" in v) return text(v.result as CellValue);
    if ("text" in v) return String(v.text);
  }
  return "";
}

function num(v: CellValue): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (v && typeof v === "object" && "result" in v) return num(v.result as CellValue);
  const s = text(v).replace(/\s/g, "").replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

const norm = (s: string) => s.replace(/\s+/g, " ").trim().toLowerCase();

function byLabel<T extends string | number>(labels: Record<T, string>, value: string): T | undefined {
  const v = norm(value);
  return (Object.keys(labels) as T[]).find((k) => norm(labels[k]) === v);
}

let templateLabels: Promise<Record<string, string>> | undefined;
/** Label text of each "append"/"prefix" field cell in the blank template, to strip it from the applicant's answer. */
function loadTemplateLabels() {
  templateLabels ??= (async () => {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load((await readFile(TEMPLATE_PATH)) as unknown as ArrayBuffer);
    const bp = wb.getWorksheet("Бізнес план")!;
    const out: Record<string, string> = {};
    for (const f of PLAN_FIELDS) out[f.id] = text(bp.getCell(f.cell).value);
    return out;
  })();
  return templateLabels;
}

function stripLabel(value: string, label: string): string {
  const v = value.trim();
  const l = label.trim();
  if (!l) return v;
  if (norm(v) === norm(l)) return "";
  if (v.toLowerCase().startsWith(l.toLowerCase())) return v.slice(l.length).replace(/^[\s:.\-–—]+/, "").trim();
  return v;
}

/** Guess the program spending category from the item name. The applicant can correct it through comments. */
export function guessCategory(name: string): SpendCategory {
  const n = name.toLowerCase();
  if (/ремонт|оздоблен|будівельн/.test(n)) return "repair";
  if (/лізинг/.test(n)) return "leasing";
  if (/оренд/.test(n)) return /приміщ|земел|ділянк|площ/.test(n) ? "rent" : "equipmentRent";
  if (/автомоб|транспорт|причіп|фургон|вантажів|трактор/.test(n)) return "transport";
  if (/меблі|спецодяг|робоч(е|их) міс|стільц/.test(n)) return "workplace";
  if (/сировин|матеріал|товар|запас|тварин|насінн|саджан|корм/.test(n)) return "materials";
  return "equipment";
}

export async function readPlan(buffer: ArrayBuffer): Promise<ImportedPlan> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buffer);
  } catch {
    throw new PlanFileError("Не вдалося відкрити файл. Завантажте бізнес-план у форматі Excel (.xlsx).");
  }
  const bp = wb.getWorksheet("Бізнес план");
  const pl = wb.getWorksheet("Прибутки та збитки");
  if (!bp || !pl) {
    throw new PlanFileError("У файлі немає вкладок «Бізнес план» і «Прибутки та збитки». Потрібен бізнес-план на офіційному шаблоні гранту «Власна справа».");
  }

  // Grant matrix.
  const term = Number(byLabel(TERM_LABEL, text(bp.getCell("B22").value)) ?? 24) as Term;
  const typeText = text(bp.getCell("B24").value);
  const type: ProjectType = (byLabel(PROJECT_TYPE_LABEL, typeText) as ProjectType | undefined) ?? (/масштаб/i.test(typeText) ? "scale" : "start");
  const taxText = text(bp.getCell("B41").value);
  const taxSystem: TaxSystem =
    (byLabel(TAX_SYSTEM_LABEL, taxText) as TaxSystem | undefined) ??
    (/1\s*груп/i.test(taxText) ? "group1" : /2\s*груп/i.test(taxText) ? "group2" : /3\s*груп/i.test(taxText) ? "group3" : "general");
  const vatPayer = norm(text(bp.getCell("B43").value)) === "платник пдв" || norm(text(bp.getCell("C29").value)) === "платник пдв";
  const bonuses = Object.fromEntries(
    BONUSES.map((b) => [b.id, b.id === "vat" ? vatPayer : norm(text(bp.getCell(b.cell).value)) === "так"]),
  ) as Bonuses;
  // "ФІЗ/ФОП/ЮР" type only, no name. Profit tax (row 67) also means a company.
  const legalText = text(pl.getCell("D4").value).trim().toUpperCase();
  const hasProfitTax = Array.from({ length: MONTHS }, (_, i) => num(pl.getCell(`${monthColumn(i + 1)}67`).value)).some((v) => v > 0);
  const legalForm = legalText === "ЮР" || (hasProfitTax && taxSystem === "general") ? "company" : "fop";

  const setup: ProjectSetup = {
    type,
    term,
    legalForm,
    taxSystem: legalForm === "company" && (taxSystem === "group1" || taxSystem === "group2") ? "group3" : taxSystem,
    vatPayer,
    bonuses,
    requestedGrant: Math.round(num(bp.getCell("C26").value)),
    startMonth: defaultStartMonth(),
  };

  // Text fields.
  const labels = await loadTemplateLabels();
  const texts: PlanTexts = {};
  for (const f of PLAN_FIELDS) {
    if (f.source !== "ai") continue;
    const raw = text(bp.getCell(f.cell).value);
    if (f.mode === "append") texts[f.id] = stripLabel(raw, labels[f.id] ?? f.label);
    else if (f.mode === "prefix") texts[f.id] = stripLabel(raw, (f.prefix ?? "").trim() || labels[f.id]);
    else texts[f.id] = raw.trim();
  }

  // Investment plan.
  const investments: Investment[] = [];
  const readItems = (rows: number[], funding: "grant" | "own") => {
    for (const r of rows) {
      const name = text(bp.getCell(`B${r}`).value).trim();
      const amount = num(bp.getCell(`E${r}`).value);
      if (!name && !amount) continue;
      investments.push({
        name: name || "Без назви",
        category: guessCategory(name),
        amount,
        month: 1,
        funding,
        justification: text(bp.getCell(`F${r}`).value).trim(),
      });
    }
  };
  readItems(GRANT_ROWS, "grant");
  readItems(OWN_ROWS, "own");

  // «Прибутки та збитки»: monthly input rows.
  const imported: ImportedPnl = { rows: {}, descriptions: {} };
  for (const r of [...IMPORTED_BASE_ROWS, ...TAX_ROWS]) {
    const values = Array.from({ length: MONTHS }, (_, i) => (i < term ? num(pl.getCell(`${monthColumn(i + 1)}${r}`).value) : 0));
    imported.rows[r] = values;
    const d = text(pl.getCell(`C${r}`).value).trim();
    if (d) imported.descriptions[r] = d;
  }

  // Salaries: rough staff list so the jobs checks can run (exact amounts come from the rows above).
  const newJobs = Math.max(0, Math.round(num(bp.getCell("B99").value)));
  const staff: Staff[] = [];
  const firstMonth = (row: number) => imported.rows[row].findIndex((v) => v > 0) + 1;
  if (imported.rows[48].some((v) => v > 0)) {
    staff.push({ title: "Діючі працівники (з вашого плану)", count: 1, salary: Math.max(...imported.rows[48]), startMonth: 1, isNew: false, employment: "постійна", reason: "" });
  }
  if (imported.rows[49].some((v) => v > 0) || newJobs > 0) {
    const start = Math.max(1, firstMonth(49));
    const count = Math.max(1, newJobs);
    staff.push({ title: "Нові працівники (з вашого плану)", count, salary: Math.round((imported.rows[49][start - 1] || 0) / count), startMonth: start, isNew: true, employment: "постійна", reason: "" });
  }

  const assumptions: Assumptions = {
    products: [],
    otherIncomeMonthly: 0,
    monthlyCosts: [],
    investments,
    staff,
    ownerSalary: Math.max(0, ...imported.rows[47]),
    openingCash: num(pl.getCell("D76").value),
    esvExempt: false,
    notes: text(pl.getCell("C83").value).trim(),
  };

  const filled = Object.values(texts).filter(Boolean).length;
  const hasNumbers = imported.rows[16].some((v) => v > 0);
  if (!filled && !hasNumbers && !setup.requestedGrant) {
    throw new PlanFileError("Файл схожий на порожній шаблон: немає ні текстів, ні цифр. Заповніть бізнес-план або скористайтеся «Створити новий».");
  }
  return { setup, texts, assumptions, imported };
}
