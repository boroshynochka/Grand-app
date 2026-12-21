// Program rules for the grant "Започаткування та масштабування власної справи"
// (Постанова КМУ № 738 зі змінами постанови № 616 від 15.05.2026, діє з 01.09.2026).
// Source: the official business plan template's own notes (Памятка, Довідники) and
// https://zakon.rada.gov.ua/laws/show/616-2026-%D0%BF
// Tax constants: Державний бюджет 2027 (мінімальна зарплата 9 546 грн, прожитковий мінімум 3 691 грн).
// Update this file when the program or tax rules change.

export type ProjectType = "start" | "scale";
export type Term = 24 | 36 | 60;

export const PROJECT_TYPE_LABEL: Record<ProjectType, string> = {
  start: "Започаткування власної справи",
  scale: "Масштабування власної справи",
};

export const TERM_LABEL: Record<Term, string> = {
  24: "24 місяці",
  36: "36 місяців",
  60: "60 місяців",
};

export const GRANT_LIMITS: Record<ProjectType, { min: number; base: number; cap: number }> = {
  start: { min: 100_000, base: 300_000, cap: 500_000 },
  scale: { min: 500_000, base: 1_500_000, cap: 2_500_000 },
};

/** Bonus conditions in the order of the template matrix (rows 29–37, column C). */
export const BONUSES = [
  { id: "vat", cell: "C29", pct: 0.2, label: "Зареєстрований платник ПДВ на дату подання заяви" },
  { id: "age", cell: "C30", pct: 0.05, label: "Вік отримувача від 18 до 25 років включно" },
  { id: "veteran", cell: "C31", pct: 0.2, label: "Ветеранське підприємництво" },
  { id: "patent", cell: "C32", pct: 0.2, label: "Чинний патент України на винахід або корисну модель, пов’язаний із проєктом" },
  { id: "idp", cell: "C33", pct: 0.2, label: "ВПО з досвідом підприємницької діяльності понад 6 місяців або релоковане підприємство" },
  { id: "jobs2", cell: "C34", pct: 0.2, label: "Зобов’язання створити 2 нових робочих місця" },
  { id: "frontline", cell: "C35", pct: 0.3, label: "Реєстрація та діяльність на прифронтовій території, визначеній Порядком (або Славутицька громада)" },
  { id: "warDamage", cell: "C36", pct: 0.3, label: "Оновлення основних засобів, знищених або пошкоджених внаслідок збройної агресії РФ" },
  { id: "priority", cell: "C37", pct: 0.5, label: "Проєкт у пріоритетному секторі економіки (визначає Державний центр зайнятості)" },
] as const;

export type BonusId = (typeof BONUSES)[number]["id"];
export type Bonuses = Record<BonusId, boolean>;

export function maxGrant(type: ProjectType, bonuses: Bonuses): number {
  const l = GRANT_LIMITS[type];
  const pct = BONUSES.reduce((s, b) => s + (bonuses[b.id] ? b.pct : 0), 0);
  return Math.min(l.base * (1 + pct), l.cap);
}

/** Spending categories (Довідник витрат, п. 7 Порядку) with the max share of the grant. */
export const SPEND_CATEGORIES = [
  { id: "equipment", label: "Обладнання, меблі, інструменти, інші основні засоби", cap: 1, pnlRow: 41, depreciable: true },
  { id: "transport", label: "Транспортні засоби для комерційних або виробничих цілей", cap: 1, pnlRow: 41, depreciable: true },
  { id: "workplace", label: "Облаштування робочих місць (меблі, спецодяг, ЗІЗ)", cap: 1, pnlRow: 41, depreciable: true },
  { id: "repair", label: "Ремонт приміщень або обладнання (матеріали й послуги)", cap: 0.5, pnlRow: 42, depreciable: false },
  { id: "materials", label: "Сировина, матеріали, товари, тварини, насадження, посівний матеріал", cap: 0.5, pnlRow: 33, depreciable: false },
  { id: "leasing", label: "Фінансовий лізинг обладнання", cap: 0.5, pnlRow: 36, depreciable: false },
  { id: "rent", label: "Оренда нежитлового приміщення або земельної ділянки", cap: 0.25, pnlRow: 34, depreciable: false },
  { id: "equipmentRent", label: "Оренда обладнання", cap: 0.1, pnlRow: 35, depreciable: false },
  { id: "software", label: "Ліцензійне програмне забезпечення", cap: 0.25, pnlRow: 44, depreciable: false },
  { id: "web", label: "Веб-сайт, інтернет-магазин, цифрові інструменти автоматизації", cap: 0.1, pnlRow: 44, depreciable: false },
  { id: "digitalServices", label: "Налаштування, інтеграція та супровід цифрових рішень", cap: 0.2, pnlRow: 44, depreciable: false },
  { id: "marketing", label: "Маркетинг і реклама", cap: 0.1, pnlRow: 39, depreciable: false },
  { id: "branding", label: "Айдентика, пакування, промоматеріали, фото- та відеоконтент", cap: 0.5, pnlRow: 39, depreciable: false },
  { id: "royalty", label: "Роялті", cap: 0.2, pnlRow: 44, depreciable: false },
  { id: "copyright", label: "Створення на замовлення об’єктів авторського права", cap: 0.2, pnlRow: 44, depreciable: false },
  { id: "editing", label: "Редагування, коректура, макетування (креативні індустрії)", cap: 0.5, pnlRow: 44, depreciable: false },
  { id: "ip", label: "Оформлення прав інтелектуальної власності", cap: 0.2, pnlRow: 44, depreciable: false },
] as const;

export type SpendCategory = (typeof SPEND_CATEGORIES)[number]["id"];
export const SPEND_CATEGORY_IDS = SPEND_CATEGORIES.map((c) => c.id) as [SpendCategory, ...SpendCategory[]];
export function spendCategory(id: SpendCategory) {
  return SPEND_CATEGORIES.find((c) => c.id === id)!;
}
/** Groups of categories whose caps are combined ("сумарно"). */
export const COMBINED_CAPS: { ids: SpendCategory[]; cap: number; label: string }[] = [
  { ids: ["royalty", "copyright", "ip"], cap: 0.2, label: "Роялті, авторські об’єкти та права ІВ разом" },
];

/** Grant money must be spent within this many months after it arrives (month 1). */
export const GRANT_SPEND_MONTHS = 3;
/** New jobs required for the grant must be created within 3 months. */
export const JOBS_DEADLINE_MONTH = 3;

// ---- Taxes ----
export type TaxSystem = "group1" | "group2" | "group3" | "general";
export type LegalForm = "fop" | "company";

export const TAX_SYSTEM_LABEL: Record<TaxSystem, string> = {
  general: "Загальна система",
  group1: "Спрощена система — 1 група (ФОП)",
  group2: "Спрощена система — 2 група (ФОП)",
  group3: "Спрощена система — 3 група",
};

export const TAX = {
  year: 2027,
  minWage: 9546,
  livingMinimum: 3691,
  fopEsv: 2100.12, // 22% мінімальної зарплати
  group1SingleTax: 369.1,
  group2SingleTax: 1909.2,
  group12MilitaryLevy: 954.6,
  group3Rate: 0.05,
  group3RateVat: 0.03,
  group3MilitaryLevyRate: 0.01,
  incomeTaxRate: 0.18, // ПДФО
  militaryLevyRate: 0.05, // ВЗ із зарплати та для загальної системи
  esvRate: 0.22,
  profitTaxRate: 0.18,
  annualIncomeLimit: { group1: 1_594_182, group2: 7_961_364, group3: 11_140_182 } as Record<string, number>,
};

export const DEPRECIATION_MONTHS = 60;
