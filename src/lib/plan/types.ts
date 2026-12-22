import { z } from "zod";
import { SPEND_CATEGORY_IDS, type Bonuses, type LegalForm, type ProjectType, type TaxSystem, type Term } from "../rules";

/** What the client chose on the setup screen. No personal data. */
export interface ProjectSetup {
  type: ProjectType;
  term: Term;
  legalForm: LegalForm;
  taxSystem: TaxSystem;
  vatPayer: boolean;
  bonuses: Bonuses;
  requestedGrant: number;
  /** First month of the project, "YYYY-MM". */
  startMonth: string;
}

export const MonthlyCostRow = z.enum([
  "materials", // 33 Придбання майна / товари / сировина
  "rent", // 34
  "equipmentRent", // 35
  "otherPayments", // 36
  "utilities", // 37
  "insurance", // 38
  "marketing", // 39
  "communications", // 40
  "fixedAssets", // 41
  "repair", // 42
  "transport", // 43
  "professional", // 44
]);
export type MonthlyCostRow = z.infer<typeof MonthlyCostRow>;

export const COST_ROW_NUMBER: Record<MonthlyCostRow, number> = {
  materials: 33,
  rent: 34,
  equipmentRent: 35,
  otherPayments: 36,
  utilities: 37,
  insurance: 38,
  marketing: 39,
  communications: 40,
  fixedAssets: 41,
  repair: 42,
  transport: 43,
  professional: 44,
};

export const ProductSchema = z.object({
  name: z.string().describe("Назва товару або послуги"),
  unit: z.string().describe("Одиниця: шт., послуга, кг, година тощо"),
  price: z.number().describe("Ціна продажу за одиницю, грн (без ПДВ для неплатника ПДВ)"),
  unitCost: z.number().describe("Прямі змінні витрати на одиницю (сировина, товар для перепродажу, матеріали), грн. 0 якщо немає"),
  unitsFirstMonth: z.number().describe("Кількість продажів у перший місяць продажів"),
  unitsTarget: z.number().describe("Кількість продажів на місяць після виходу на плановий обсяг"),
  salesStartMonth: z.number().describe("Номер місяця проєкту, з якого починаються продажі (1 = перший місяць)"),
  rampMonths: z.number().describe("За скільки місяців обсяг зростає від першого до планового"),
  seasonality: z
    .array(z.number())
    .describe("12 коефіцієнтів сезонності для календарних місяців січень…грудень (1 = звичайний місяць). Порожній масив, якщо сезонності немає"),
  priceGrowthPerYear: z.number().describe("Індексація ціни на рік, частка (0.05 = 5%). 0 якщо не планується"),
});
export type Product = z.infer<typeof ProductSchema>;

export const MonthlyCostSchema = z.object({
  row: MonthlyCostRow.describe("Рядок вкладки «Прибутки та збитки»"),
  description: z.string().describe("Що це за витрата"),
  amount: z.number().describe("Сума на місяць, грн"),
  startMonth: z.number().describe("З якого місяця проєкту"),
  endMonth: z.number().describe("До якого місяця включно; 0 = до кінця строку"),
  growthPerYear: z.number().describe("Зростання на рік, частка (0.05 = 5%)"),
});
export type MonthlyCost = z.infer<typeof MonthlyCostSchema>;

export const InvestmentSchema = z.object({
  name: z.string().describe("Стаття витрат: назва, модель або характеристики"),
  category: z.enum(SPEND_CATEGORY_IDS).describe("Категорія за п. 7 Порядку"),
  amount: z.number().describe("Сума, грн"),
  month: z.number().describe("Місяць проєкту, коли буде витрата (для гранту 1–3)"),
  funding: z.enum(["grant", "own"]).describe("За рахунок гранту чи власних/залучених коштів"),
  justification: z.string().describe("Обґрунтування: навіщо потрібна, що змінить, джерело ціни"),
});
export type Investment = z.infer<typeof InvestmentSchema>;

export const StaffSchema = z.object({
  title: z.string().describe("Посада"),
  count: z.number().describe("Кількість працівників"),
  salary: z.number().describe("Зарплата одного працівника на місяць до оподаткування, грн"),
  startMonth: z.number().describe("З якого місяця проєкту працює (1 для діючих працівників)"),
  isNew: z.boolean().describe("true = нове робоче місце, створене в межах проєкту"),
  employment: z.enum(["постійна", "сезонна"]).describe("Тривалість зайнятості"),
  reason: z.string().describe("Чому потрібна посада"),
});
export type Staff = z.infer<typeof StaffSchema>;

export const AssumptionsSchema = z.object({
  products: z.array(ProductSchema),
  otherIncomeMonthly: z.number().describe("Додаткові доходи на місяць, не включені в продукти, грн. 0 якщо немає"),
  monthlyCosts: z.array(MonthlyCostSchema).describe("Регулярні витрати, без інвестицій, зарплат і податків"),
  investments: z.array(InvestmentSchema).describe("Інвестиційний план: за рахунок гранту (до 7 позицій) і власних коштів (до 4)"),
  staff: z.array(StaffSchema).describe("Найняті працівники: діючі та нові. Без самого заявника"),
  ownerSalary: z.number().describe("Для ФОП: сума на власні потреби заявника на місяць, грн. 0 для юрособи"),
  openingCash: z.number().describe("Власні кошти на рахунку на початок проєкту, грн"),
  esvExempt: z.boolean().describe("true, лише якщо заявник звільнений від сплати ЄСВ за себе (наприклад, пенсіонер)"),
  notes: z.string().describe("Короткі пояснення до розрахунків для поля «Ваші нотатки» вкладки «Прибутки та збитки»"),
});
export type Assumptions = z.infer<typeof AssumptionsSchema>;

export interface PlanTexts {
  [fieldId: string]: string;
}

/** Monthly numbers read from an uploaded plan ("Перевірити мій"): input rows of «Прибутки та збитки», as the applicant wrote them. */
export interface ImportedPnl {
  rows: Record<number, number[]>;
  descriptions: Record<number, string>;
}

export interface ReviewIssue {
  /** Field id, "investments", "staff", "pnl" or "general". */
  target: string;
  severity: "error" | "warning" | "tip";
  problem: string;
  fix: string;
}

/** Result of checking an uploaded plan. */
export interface Review {
  summary: string;
  issues: ReviewIssue[];
  createdAt: string;
  /** Draft version the check was made for. */
  version?: number;
}

export interface Draft {
  assumptions: Assumptions;
  texts: PlanTexts;
  version: number;
  updatedAt: string;
  /** Interview preparation for the PDF summary, made for this version. */
  /** Present while the numbers still come from an uploaded file; dropped once the AI rebuilds the calculation. */
  imported?: ImportedPnl;
  /** Check of an uploaded plan, shown at the top of the plan page. */
  review?: Review;
  /** Cells of «Прибутки та збитки» changed by hand: key "row:month" (month from 1). */
  cellEdits?: Record<string, number>;
  /** Numbers changed by hand since the financial texts were written. */
  textsStale?: boolean;
  prep?: { version: number; summary: string; strengths: string[]; weakPoints: string[]; questions: { question: string; answer: string }[] };
}

/** Cleans AI output: whole months and counts, no negative amounts, 12 seasonality values or none. */
export function normalizeAssumptions(a: Assumptions, term: number): Assumptions {
  const month = (m: number, min = 1) => Math.min(term, Math.max(min, Math.round(m || min)));
  const pos = (n: number) => Math.max(0, Number.isFinite(n) ? n : 0);
  return {
    ...a,
    products: a.products.map((p) => ({
      ...p,
      price: pos(p.price),
      unitCost: pos(p.unitCost),
      unitsFirstMonth: pos(p.unitsFirstMonth),
      unitsTarget: pos(p.unitsTarget),
      salesStartMonth: month(p.salesStartMonth),
      rampMonths: Math.max(1, Math.round(p.rampMonths || 1)),
      seasonality: p.seasonality?.length === 12 ? p.seasonality.map((x) => pos(x)) : [],
    })),
    otherIncomeMonthly: pos(a.otherIncomeMonthly),
    monthlyCosts: a.monthlyCosts.map((c) => ({ ...c, amount: pos(c.amount), startMonth: month(c.startMonth), endMonth: c.endMonth > 0 ? month(c.endMonth) : 0 })),
    investments: a.investments.map((x) => ({ ...x, amount: pos(x.amount), month: month(x.month) })),
    staff: a.staff.map((s) => ({ ...s, count: Math.max(1, Math.round(s.count || 1)), salary: pos(s.salary), startMonth: month(s.startMonth) })),
    ownerSalary: pos(a.ownerSalary),
    openingCash: pos(a.openingCash),
  };
}
