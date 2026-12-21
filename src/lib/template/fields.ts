// Map of the text fields on the "Бізнес план" tab of the official template.
// mode "append": the answer goes into the label cell after a line break (as in the template).
// mode "below":  the answer goes into the cell under the label.
// mode "prefix": the cell starts with a fixed word ("Початок:") followed by the answer.
// source "ai": written by the AI; "code": filled by the app from numbers.

export type FieldMode = "append" | "below" | "prefix";

export interface PlanField {
  id: string;
  cell: string;
  mode: FieldMode;
  prefix?: string;
  section: string;
  label: string;
  hint: string;
  source: "ai" | "code";
  /** Financial fields are rewritten from computed numbers after the P&L changes. */
  financial?: boolean;
  required?: boolean;
}

export const SECTIONS = [
  "Опис проекту",
  "Резюме проекту",
  "Показники прибутковості",
  "Ефекти проекту",
  "Кадровий план",
  "Оцінка ризиків",
  "Соціально-економічні результати",
] as const;

export const PLAN_FIELDS: PlanField[] = [
  { id: "idea", cell: "B14", mode: "append", section: "Опис проекту", label: "Бізнес-ідея та мета її реалізації", hint: "У чому ідея, чим відрізняється від інших пропозицій, чому вона потрібна ринку.", source: "ai", required: true },
  { id: "impact", cell: "B15", mode: "append", section: "Опис проекту", label: "Очікуваний вплив проекту", hint: "Вплив на ринок і на громаду: робочі місця, вибір для споживачів, якість.", source: "ai", required: true },
  { id: "permits", cell: "B16", mode: "append", section: "Опис проекту", label: "Наявність дозвільних документів", hint: "Перелік дозволів, ліцензій, реєстрацій і їх статус: отримано / у процесі / не потребується.", source: "ai", required: true },
  { id: "support", cell: "B17", mode: "append", section: "Опис проекту", label: "Потреба у державній підтримці", hint: "Запитувана сума, напрями використання, очікуваний результат.", source: "ai", required: true },
  { id: "goal", cell: "B45", mode: "below", section: "Резюме проекту", label: "Основна мета проекту", hint: "Ключове завдання з урахуванням типу проєкту.", source: "ai", required: true },
  { id: "products", cell: "B47", mode: "below", section: "Резюме проекту", label: "Коротка характеристика продукції або послуг", hint: "Що саме ви продаватимете.", source: "ai", required: true },
  { id: "audience", cell: "B49", mode: "below", section: "Резюме проекту", label: "Визначення цільової аудиторії", hint: "Вік, місце проживання, професія, інтереси клієнтів.", source: "ai", required: true },
  { id: "location", cell: "B51", mode: "below", section: "Резюме проекту", label: "Місцезнаходження реалізації проекту", hint: "Область, громада, населений пункт.", source: "ai", required: true },
  { id: "scheduleStart", cell: "B53", mode: "prefix", prefix: "Початок: ", section: "Резюме проекту", label: "Графік: початок", hint: "Місяць і рік початку.", source: "ai", required: true },
  { id: "scheduleKey", cell: "B54", mode: "prefix", prefix: "Ключові етапи:\n", section: "Резюме проекту", label: "Графік: ключові етапи", hint: "Основні етапи з місяцями.", source: "ai", required: true },
  { id: "scheduleInterim", cell: "B55", mode: "prefix", prefix: "Проміжні етапи:\n", section: "Резюме проекту", label: "Графік: проміжні етапи", hint: "Кроки між основними етапами.", source: "ai", required: true },
  { id: "scheduleEnd", cell: "B56", mode: "prefix", prefix: "Завершення: ", section: "Резюме проекту", label: "Графік: завершення", hint: "Останній місяць строку проєкту.", source: "ai", required: true },
  { id: "budget", cell: "B58", mode: "below", section: "Резюме проекту", label: "Загальний бюджет проекту", hint: "Повна вартість з основними статтями, грант і власні кошти.", source: "ai", required: true, financial: true },
  { id: "pricing", cell: "B60", mode: "below", section: "Резюме проекту", label: "Цінова стратегія продукції", hint: "Як формується ціна, порівняння з конкурентами.", source: "ai", required: true },
  { id: "salesForecast", cell: "B62", mode: "append", section: "Показники прибутковості", label: "Прогнозні обсяги продажів", hint: "Обсяг і сума продажів за період.", source: "ai", required: true, financial: true },
  { id: "profitability", cell: "B63", mode: "append", section: "Показники прибутковості", label: "Рівень рентабельності", hint: "Наскільки прибуткова діяльність відносно витрат.", source: "ai", required: true, financial: true },
  { id: "profit", cell: "B64", mode: "append", section: "Показники прибутковості", label: "Прибуток", hint: "Фінансовий результат після доходів і витрат.", source: "ai", required: true, financial: true },
  { id: "cashflow", cell: "B65", mode: "append", section: "Показники прибутковості", label: "Грошовий потік", hint: "Надходження, витрати та залишок коштів.", source: "ai", required: true, financial: true },
  { id: "payback", cell: "B67", mode: "append", section: "Показники прибутковості", label: "Строк окупності інвестицій", hint: "За який період повернуться вкладені кошти.", source: "ai", required: true, financial: true },
  { id: "roi", cell: "B68", mode: "append", section: "Показники прибутковості", label: "Рентабельність інвестицій", hint: "Прибуток відносно інвестицій.", source: "ai", required: true, financial: true },
  { id: "irr", cell: "B69", mode: "append", section: "Показники прибутковості", label: "Внутрішня норма прибутковості", hint: "IRR за весь строк проєкту.", source: "ai", required: true, financial: true },
  { id: "socialEffects", cell: "B70", mode: "append", section: "Ефекти проекту", label: "Соціальні ефекти", hint: "Користь для людей і громади.", source: "ai", required: true },
  { id: "ecoEffects", cell: "B71", mode: "append", section: "Ефекти проекту", label: "Екологічні ефекти", hint: "Вплив на довкілля і заходи.", source: "ai", required: true },
  { id: "extraEffects", cell: "B72", mode: "append", section: "Ефекти проекту", label: "Додаткові ефекти", hint: "Інші важливі результати.", source: "ai", required: true },
  { id: "breakEven", cell: "B74", mode: "below", section: "Показники прибутковості", label: "Період досягнення точки беззбитковості, місяців", hint: "З якого місяця доходи покривають витрати.", source: "ai", required: true, financial: true },
  { id: "version", cell: "B76", mode: "below", section: "Резюме проекту", label: "Версія бізнес-плану", hint: "", source: "code" },
  { id: "date", cell: "B78", mode: "below", section: "Резюме проекту", label: "Дата підготовки / останнього оновлення", hint: "", source: "code" },
  { id: "newJobs", cell: "B99", mode: "below", section: "Кадровий план", label: "Кількість новостворених робочих місць", hint: "", source: "code" },
  { id: "staffList", cell: "B101", mode: "below", section: "Кадровий план", label: "Перелік посад та розмір заробітної плати", hint: "Посади, кількість, зарплата до оподаткування, тривалість зайнятості, обґрунтування.", source: "ai", required: true },
  { id: "risks", cell: "B104", mode: "below", section: "Оцінка ризиків", label: "Основні ризики реалізації проекту", hint: "Внутрішні та зовнішні ризики.", source: "ai", required: true },
  { id: "riskMitigation", cell: "B106", mode: "below", section: "Оцінка ризиків", label: "Механізми управління ризиками", hint: "Заходи для кожного ризику.", source: "ai", required: true },
  { id: "jobsCreated", cell: "B109", mode: "below", section: "Соціально-економічні результати", label: "Кількість створених робочих місць", hint: "Прямий і непрямий вплив.", source: "ai", required: true },
  { id: "taxesForecast", cell: "B111", mode: "below", section: "Соціально-економічні результати", label: "Прогнозовані суми податкових та інших обов’язкових платежів", hint: "Податки, збори та ЄСВ за весь строк.", source: "ai", required: true, financial: true },
  { id: "regionalImpact", cell: "B113", mode: "below", section: "Соціально-економічні результати", label: "Вплив на розвиток підприємницького середовища в регіоні", hint: "Суміжний бізнес, логістика, зайнятість.", source: "ai", required: true },
];

export const AI_FIELDS = PLAN_FIELDS.filter((f) => f.source === "ai");
export const AI_FIELD_IDS = AI_FIELDS.map((f) => f.id) as [string, ...string[]];
export const FINANCIAL_FIELD_IDS = PLAN_FIELDS.filter((f) => f.financial).map((f) => f.id);

export function fieldById(id: string) {
  return PLAN_FIELDS.find((f) => f.id === id);
}

/** Rows of the investment plan in the template. */
export const GRANT_ROWS = [82, 83, 84, 85, 86, 87, 88];
export const OWN_ROWS = [92, 93, 94, 95];
