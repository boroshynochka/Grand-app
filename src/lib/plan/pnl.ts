// Builds the monthly "Прибутки та збитки" table from the assumptions.
// Input rows are filled by code; total rows repeat the template's own formulas so the
// browser view shows exactly what Excel will calculate.

import { DEPRECIATION_MONTHS, TAX, spendCategory } from "../rules";
import { COST_ROW_NUMBER, type Assumptions, type Draft, type ImportedPnl, type ProjectSetup } from "./types";

export const MONTHS = 60;

/** Input rows the app writes into the template (columns E..BL). */
/** Input rows of an uploaded plan used as they are (income, costs, depreciation, salaries). */
export const IMPORTED_BASE_ROWS = [15, 16, 17, 18, 19, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 47, 48, 49];
/** Tax rows; for an uploaded plan the app also calculates them itself to compare. */
export const TAX_ROWS = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69];

export const INPUT_ROWS = [15, 16, 17, 18, 19, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 47, 48, 49, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69] as const;

export const ROW_LABELS: Record<number, string> = {
  14: "Розмір гранту",
  15: "Власні або залучені кошти, вкладені у проєкт",
  16: "Дохід від реалізації продукції, товарів або послуг",
  17: "Додаткові доходи від реалізації товарів або послуг",
  18: "Доходи від реалізації майна",
  19: "Інші джерела надходжень грошових коштів",
  27: "Всього надходжень",
  32: "Витрати, пов’язані з реалізацією продукції / наданням послуг",
  33: "Придбання майна для здійснення діяльності",
  34: "Оренда нежитлових приміщень та/або земельної ділянки",
  35: "Оренда обладнання",
  36: "Інші обов’язкові або господарські платежі",
  37: "Комунальні послуги (газ, світло, вода)",
  38: "Страхування",
  39: "Маркетинг та реклама",
  40: "Зв’язок, інтернет, охорона та інші супутні послуги",
  41: "Основні засоби, обладнання та облаштування робочих місць",
  42: "Ремонт приміщень та обладнання, матеріали та послуги",
  43: "Транспорт і доставка",
  44: "Професійні послуги, програмне забезпечення, цифровізація",
  45: "Амортизаційні відрахування (довідково)",
  46: "Всього витрат на оплату праці",
  47: "Заробітна плата заявника (для ФОП)",
  48: "Оплата праці працівників, які працюють на дату початку",
  49: "Оплата праці працівників, працевлаштованих протягом проєкту",
  50: "Залишок зобов’язання за грантом",
  52: "ПДФО за діючих працівників",
  53: "Військовий збір за діючих працівників",
  54: "ЄСВ за діючих працівників",
  56: "ПДФО за нових працівників",
  57: "Військовий збір за нових працівників",
  58: "ЄСВ за нових працівників",
  60: "Спрощена система — єдиний податок",
  61: "Військовий збір ФОП на спрощеній системі",
  62: "Загальна система (ФОП) — оподатковуваний дохід",
  63: "ПДФО від підприємницької діяльності ФОП",
  64: "Військовий збір ФОП на загальній системі",
  65: "ЄСВ за ФОП",
  66: "Загальна система (підприємство) — оподатковуваний прибуток",
  67: "Податок на прибуток підприємств",
  68: "Екологічний податок",
  69: "Рентна плата",
  70: "Разом податки та обов’язкові платежі за місяць",
  71: "Накопичені податки та обов’язкові платежі",
  72: "Всього витрати",
  74: "Фінансовий результат за місяць",
  76: "Залишок коштів на початок місяця",
  78: "Залишок коштів на кінець місяця",
};

/** Rows shown in the browser view, in template order. */
export const VIEW_ROWS = [14, 15, 16, 17, 18, 19, 27, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 52, 53, 54, 56, 57, 58, 60, 61, 62, 63, 64, 65, 66, 67, 70, 71, 72, 74, 76, 78];
export const TOTAL_ROWS = new Set([27, 32, 46, 70, 72, 74, 78]);

export interface Pnl {
  term: number;
  /** row number -> 60 monthly values (0 after the term) */
  rows: Record<number, number[]>;
  /** column C descriptions */
  descriptions: Record<number, string>;
  /** For an uploaded plan: tax rows 60–69 as the app would calculate them from the plan's income and costs. */
  expectedTaxes?: Record<number, number[]>;
  openingCash: number;
  /** One-off investment spending per month (grant + own), part of row 72 */
  investmentByMonth: number[];
}

const r2 = (n: number) => Math.round(n * 100) / 100;
const zeros = () => new Array<number>(MONTHS).fill(0);

function calendarMonth(startMonth: string, m: number): number {
  const [, mm] = startMonth.split("-").map(Number);
  return ((mm - 1 + (m - 1)) % 12) + 1; // 1..12
}

export function productUnits(p: Assumptions["products"][number], m: number, startMonth: string): number {
  if (m < p.salesStartMonth) return 0;
  const k = m - p.salesStartMonth; // 0-based month of sales
  const ramp = Math.max(1, p.rampMonths);
  const base = k >= ramp ? p.unitsTarget : p.unitsFirstMonth + ((p.unitsTarget - p.unitsFirstMonth) * k) / ramp;
  const season = p.seasonality?.length === 12 ? p.seasonality[calendarMonth(startMonth, m) - 1] ?? 1 : 1;
  return base * season;
}

export function productPrice(p: Assumptions["products"][number], m: number): number {
  const year = Math.floor((m - 1) / 12);
  return p.price * Math.pow(1 + (p.priceGrowthPerYear || 0), year);
}

/** P&L of a saved draft: its assumptions, the uploaded file's rows (if any) and cells changed by hand. */
export function draftPnl(setup: ProjectSetup, d: Pick<Draft, "assumptions" | "imported" | "cellEdits">): Pnl {
  return buildPnl(setup, d.assumptions, d.imported, d.cellEdits);
}

/** Rows a user can change by hand on the «Прибутки та збитки» tab. */
export const EDITABLE_ROWS = new Set<number>([15, 16, 17, 18, 19, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 47, 48, 49, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69]);

export function buildPnl(setup: ProjectSetup, a: Assumptions, imported?: ImportedPnl, edits?: Record<string, number>): Pnl {
  const term = setup.term;
  const rows: Record<number, number[]> = {};
  for (const r of [14, 15, 16, 17, 18, 19, 27, 32, 33, 34, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 52, 53, 54, 56, 57, 58, 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 74, 76, 78]) {
    rows[r] = zeros();
  }
  const descriptions: Record<number, string> = {};
  const investmentByMonth = zeros();
  const inTerm = (m: number) => m >= 1 && m <= term;

  // Grant arrives in month 1 (template formula E14 = C10).
  rows[14][0] = setup.requestedGrant;

  // Revenue and direct costs from products.
  for (let m = 1; m <= term; m++) {
    let revenue = 0;
    let cogs = 0;
    for (const p of a.products) {
      const units = productUnits(p, m, setup.startMonth);
      const price = productPrice(p, m);
      revenue += units * price;
      cogs += units * p.unitCost * Math.pow(1 + (p.priceGrowthPerYear || 0), Math.floor((m - 1) / 12));
    }
    rows[16][m - 1] = r2(revenue);
    rows[17][m - 1] = r2(a.otherIncomeMonthly || 0);
    rows[33][m - 1] += r2(cogs);
  }
  if (a.products.length) {
    descriptions[16] = a.products
      .map((p) => `${p.name}: ${fmt(p.price)} грн/${p.unit} × до ${fmt(p.unitsTarget)} ${p.unit}/міс.`)
      .join("; ");
  }
  if (a.products.some((p) => p.unitCost > 0)) descriptions[33] = "Закупівля товарів, сировини та матеріалів для продажів";

  // Regular monthly costs.
  for (const c of a.monthlyCosts) {
    const row = COST_ROW_NUMBER[c.row];
    const end = c.endMonth && c.endMonth > 0 ? Math.min(c.endMonth, term) : term;
    for (let m = Math.max(1, c.startMonth); m <= end; m++) {
      const year = Math.floor((m - 1) / 12);
      rows[row][m - 1] += r2(c.amount * Math.pow(1 + (c.growthPerYear || 0), year));
    }
    descriptions[row] = [descriptions[row], c.description].filter(Boolean).join("; ");
  }

  // Investments (grant and own funds) go into the matching expense row in their month.
  for (const inv of a.investments) {
    const cat = spendCategory(inv.category);
    const m = Math.min(Math.max(1, inv.month), term);
    rows[cat.pnlRow][m - 1] += r2(inv.amount);
    investmentByMonth[m - 1] += inv.amount;
    if (inv.funding === "own") rows[15][m - 1] += r2(inv.amount);
    const tag = inv.funding === "grant" ? "кошти гранту" : "власні кошти";
    descriptions[cat.pnlRow] = [descriptions[cat.pnlRow], `${inv.name} (${tag})`].filter(Boolean).join("; ");
    if (cat.depreciable) {
      const monthly = inv.amount / DEPRECIATION_MONTHS;
      for (let k = m; k <= term && k < m + DEPRECIATION_MONTHS; k++) rows[45][k - 1] += monthly;
    }
  }
  rows[45] = rows[45].map(r2);
  if (rows[45].some((v) => v > 0)) descriptions[45] = `Лінійно, ${DEPRECIATION_MONTHS} місяців; не впливає на залишок коштів`;

  // Payroll.
  for (let m = 1; m <= term; m++) {
    if (setup.legalForm === "fop") rows[47][m - 1] = r2(a.ownerSalary || 0);
    for (const s of a.staff) {
      if (m < Math.max(1, s.startMonth)) continue;
      const amount = s.salary * s.count;
      if (s.isNew) rows[49][m - 1] += r2(amount);
      else rows[48][m - 1] += r2(amount);
    }
  }
  const existing = a.staff.filter((s) => !s.isNew).map((s) => `${s.title} × ${s.count}`);
  const hired = a.staff.filter((s) => s.isNew).map((s) => `${s.title} × ${s.count} з ${s.startMonth}-го міс.`);
  if (existing.length) descriptions[48] = existing.join("; ");
  if (hired.length) descriptions[49] = hired.join("; ");

  // Business taxes.
  const vatRate = setup.vatPayer ? TAX.group3RateVat : TAX.group3Rate;
  // Uploaded plan: the applicant's own income, cost and salary rows replace the calculated ones.
  if (imported) {
    for (const r of IMPORTED_BASE_ROWS) {
      const v = imported.rows[r];
      if (v) rows[r] = Array.from({ length: MONTHS }, (_, i) => (i < term ? v[i] ?? 0 : 0));
    }
    for (const [r, text] of Object.entries(imported.descriptions)) if (text) descriptions[Number(r)] = text;
  }
  // Cells changed by hand: income, costs and salaries before taxes are worked out from them.
  const applyEdits = (which: (row: number) => boolean) => {
    for (const [key, value] of Object.entries(edits ?? {})) {
      const [row, month] = key.split(":").map(Number);
      if (which(row) && rows[row] && month >= 1 && month <= term) rows[row][month - 1] = value;
    }
  };
  applyEdits((r) => !TAX_ROWS.includes(r));

  for (let m = 1; m <= term; m++) {
    const i = m - 1;
    const income = rows[16][i] + rows[17][i] + rows[18][i] + rows[19][i];
    switch (setup.taxSystem) {
      case "group1":
        rows[60][i] = TAX.group1SingleTax;
        rows[61][i] = TAX.group12MilitaryLevy;
        break;
      case "group2":
        rows[60][i] = TAX.group2SingleTax;
        rows[61][i] = TAX.group12MilitaryLevy;
        break;
      case "group3":
        rows[60][i] = r2(income * vatRate);
        if (setup.legalForm === "fop") rows[61][i] = r2(income * TAX.group3MilitaryLevyRate);
        break;
      case "general":
        // computed below, after employer ЄСВ is known
        break;
    }
  }
  descriptions[60] = setup.taxSystem === "group3" ? `${Math.round(vatRate * 100)}% доходу` : descriptions[60];

  // Template formulas.
  for (let m = 1; m <= term; m++) {
    const i = m - 1;
    rows[52][i] = rows[48][i] * 0.18;
    rows[53][i] = rows[48][i] * 0.05;
    rows[54][i] = rows[48][i] * 0.22;
    rows[56][i] = rows[49][i] * 0.18;
    rows[57][i] = rows[49][i] * 0.05;
    rows[58][i] = rows[49][i] * 0.22;
  }
  // General tax system: taxable base = income minus operating costs (fixed assets via depreciation).
  if (setup.taxSystem === "general") {
    for (let m = 1; m <= term; m++) {
      const i = m - 1;
      const income = rows[16][i] + rows[17][i] + rows[18][i] + rows[19][i];
      let opex = 0;
      for (let r = 33; r <= 44; r++) if (r !== 41) opex += rows[r][i];
      opex += rows[45][i] + rows[48][i] + rows[49][i] + rows[54][i] + rows[58][i];
      const base = Math.max(0, income - opex);
      if (setup.legalForm === "fop") {
        rows[62][i] = r2(base);
        rows[63][i] = r2(base * TAX.incomeTaxRate);
        rows[64][i] = r2(base * TAX.militaryLevyRate);
      } else {
        rows[66][i] = r2(base);
        rows[67][i] = r2(base * TAX.profitTaxRate);
      }
    }
  }
  if (setup.legalForm === "fop" && !a.esvExempt) {
    for (let m = 1; m <= term; m++) {
      const i = m - 1;
      const esv = setup.taxSystem === "general" ? Math.max(TAX.fopEsv, rows[62][i] * TAX.esvRate) : TAX.fopEsv;
      rows[65][i] = r2(esv);
    }
  }

  let expectedTaxes: Record<number, number[]> | undefined;
  if (imported) {
    expectedTaxes = {};
    for (const r of TAX_ROWS) {
      expectedTaxes[r] = [...rows[r]];
      const v = imported.rows[r];
      if (v) rows[r] = Array.from({ length: MONTHS }, (_, i) => (i < term ? v[i] ?? 0 : 0));
    }
  }

  applyEdits((r) => TAX_ROWS.includes(r));

  let cumTax = 0;
  let cash = a.openingCash || 0;
  for (let m = 1; m <= MONTHS; m++) {
    const i = m - 1;
    if (!inTerm(m)) continue;
    rows[27][i] = sumRows(rows, [14, 15, 16, 17, 18, 19], i);
    rows[32][i] = sumRange(rows, 33, 44, i);
    rows[46][i] = sumRows(rows, [47, 48, 49], i);
    rows[70][i] = sumRows(rows, [52, 53, 54, 56, 57, 58, 60, 61, 63, 64, 65, 67, 68, 69], i);
    cumTax += rows[70][i];
    rows[71][i] = cumTax;
    rows[50][i] = Math.max(0, setup.requestedGrant - rows[71][i]);
    rows[72][i] = rows[32][i] + rows[46][i] + rows[54][i] + rows[58][i] + sumRows(rows, [60, 61, 63, 64, 65, 67, 68, 69], i);
    rows[74][i] = rows[27][i] - rows[72][i];
    rows[76][i] = cash;
    rows[78][i] = rows[74][i] + rows[76][i];
    cash = rows[78][i];
  }

  return { term, rows, descriptions, openingCash: a.openingCash || 0, investmentByMonth, expectedTaxes };
}

function sumRows(rows: Record<number, number[]>, list: number[], i: number) {
  return list.reduce((s, r) => s + (rows[r]?.[i] ?? 0), 0);
}
function sumRange(rows: Record<number, number[]>, from: number, to: number, i: number) {
  let s = 0;
  for (let r = from; r <= to; r++) s += rows[r]?.[i] ?? 0;
  return s;
}

export function fmt(n: number, digits = 0): string {
  return new Intl.NumberFormat("uk-UA", { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(n);
}
