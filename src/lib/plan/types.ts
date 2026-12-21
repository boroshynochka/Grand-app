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
  salesStartMonth: z.number().int().describe("Номер місяця проєкту, з якого починаються продажі (1 = перший місяць)"),
  rampMonths: z.number().int().describe("За скільки місяців обсяг зростає від першого до планового"),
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
  startMonth: z.number().int().describe("З якого місяця проєкту"),
  endMonth: z.number().int().describe("До якого місяця включно; 0 = до кінця строку"),
  growthPerYear: z.number().describe("Зростання на рік, частка (0.05 = 5%)"),
});
export type MonthlyCost = z.infer<typeof MonthlyCostSchema>;

export const InvestmentSchema = z.object({
  name: z.string().describe("Стаття витрат: назва, модель або характеристики"),
  category: z.enum(SPEND_CATEGORY_IDS).describe("Категорія за п. 7 Порядку"),
  amount: z.number().describe("Сума, грн"),
  month: z.number().int().describe("Місяць проєкту, коли буде витрата (для гранту 1–3)"),
  funding: z.enum(["grant", "own"]).describe("За рахунок гранту чи власних/залучених коштів"),
  justification: z.string().describe("Обґрунтування: навіщо потрібна, що змінить, джерело ціни"),
});
export type Investment = z.infer<typeof InvestmentSchema>;

export const StaffSchema = z.object({
  title: z.string().describe("Посада"),
  count: z.number().int().describe("Кількість працівників"),
  salary: z.number().describe("Зарплата одного працівника на місяць до оподаткування, грн"),
  startMonth: z.number().int().describe("З якого місяця проєкту працює (1 для діючих працівників)"),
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

export interface Draft {
  assumptions: Assumptions;
  texts: PlanTexts;
  version: number;
  updatedAt: string;
}
