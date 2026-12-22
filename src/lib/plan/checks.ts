// Fixed checks done in code (not by AI), from the template's formulas and the program rules.

import {
  COMBINED_CAPS,
  GRANT_LIMITS,
  GRANT_SPEND_MONTHS,
  JOBS_DEADLINE_MONTH,
  SPEND_CATEGORIES,
  TAX,
  maxGrant,
} from "../rules";
import { AI_FIELDS, GRANT_ROWS, OWN_ROWS } from "../template/fields";
import type { Metrics } from "./metrics";
import { fmt, type Pnl } from "./pnl";
import type { Assumptions, PlanTexts, ProjectSetup } from "./types";

export type CheckLevel = "error" | "warning" | "ok";

export interface Check {
  id: string;
  level: CheckLevel;
  title: string;
  message: string;
  /** Where to look: a field id, "pnl:<row>" or "investments". */
  target?: string;
}

export function runChecks(setup: ProjectSetup, a: Assumptions, texts: PlanTexts, pnl: Pnl, m: Metrics): Check[] {
  const out: Check[] = [];
  const add = (c: Check) => out.push(c);
  const grant = setup.requestedGrant;
  const lim = GRANT_LIMITS[setup.type];
  const max = maxGrant(setup.type, setup.bonuses);

  // 1. Requested amount within the allowed range.
  if (grant < lim.min || grant > max) {
    add({
      id: "grant-range",
      level: "error",
      title: "Сума гранту поза межами Порядку",
      message: `Дозволено від ${fmt(lim.min)} до ${fmt(max)} грн з урахуванням обраних підстав для збільшення. Запитано ${fmt(grant)} грн.`,
      target: "support",
    });
  } else {
    add({ id: "grant-range", level: "ok", title: "Сума гранту в межах Порядку", message: `Максимум для вашого проєкту: ${fmt(max)} грн.` });
  }

  // 2. Investment plan total equals the requested grant.
  const grantItems = a.investments.filter((x) => x.funding === "grant");
  const ownItems = a.investments.filter((x) => x.funding === "own");
  const grantTotal = grantItems.reduce((s, x) => s + x.amount, 0);
  if (Math.abs(grantTotal - grant) > 0.5) {
    add({
      id: "grant-total",
      level: "error",
      title: "Інвестиційний план не дорівнює сумі гранту",
      message: `Позиції за рахунок гранту разом: ${fmt(grantTotal)} грн, запитано: ${fmt(grant)} грн. Суми мають збігатися.`,
      target: "investments",
    });
  } else {
    add({ id: "grant-total", level: "ok", title: "Інвестиційний план дорівнює сумі гранту", message: `${fmt(grantTotal)} грн.` });
  }
  if (grantItems.length > GRANT_ROWS.length || ownItems.length > OWN_ROWS.length) {
    add({
      id: "rows",
      level: "error",
      title: "Забагато позицій в інвестиційному плані",
      message: `У шаблоні є місце для ${GRANT_ROWS.length} позицій гранту і ${OWN_ROWS.length} позицій власних коштів. Об’єднайте схожі позиції.`,
      target: "investments",
    });
  }

  // 3. Grant spent within 3 months.
  const late = grantItems.filter((x) => x.month > GRANT_SPEND_MONTHS || x.month < 1);
  if (late.length) {
    add({
      id: "grant-timing",
      level: "error",
      title: "Грант має бути використаний протягом 3 місяців",
      message: `Заплановано пізніше: ${late.map((x) => `${x.name} (${x.month}-й міс.)`).join(", ")}.`,
      target: "investments",
    });
  } else if (grantItems.length) {
    add({ id: "grant-timing", level: "ok", title: "Грант використовується протягом 3 місяців", message: "Усі витрати гранту в 1–3 місяцях." });
  }

  // 4. Category caps.
  const byCat = new Map<string, number>();
  for (const x of grantItems) byCat.set(x.category, (byCat.get(x.category) ?? 0) + x.amount);
  let capProblems = 0;
  for (const c of SPEND_CATEGORIES) {
    const v = byCat.get(c.id) ?? 0;
    if (c.cap < 1 && v > c.cap * grant + 0.5) {
      capProblems++;
      add({
        id: `cap-${c.id}`,
        level: "error",
        title: `Перевищено ліміт: ${c.label}`,
        message: `Дозволено не більше ${Math.round(c.cap * 100)}% гранту (${fmt(c.cap * grant)} грн), заплановано ${fmt(v)} грн. Перевищення: ${fmt(v - c.cap * grant)} грн.`,
        target: "investments",
      });
    }
  }
  for (const g of COMBINED_CAPS) {
    const v = g.ids.reduce((s, id) => s + (byCat.get(id) ?? 0), 0);
    if (v > g.cap * grant + 0.5) {
      capProblems++;
      add({
        id: `cap-${g.ids.join("-")}`,
        level: "error",
        title: `Перевищено ліміт: ${g.label}`,
        message: `Разом не більше ${Math.round(g.cap * 100)}% гранту (${fmt(g.cap * grant)} грн), заплановано ${fmt(v)} грн.`,
        target: "investments",
      });
    }
  }
  if (!capProblems) add({ id: "caps", level: "ok", title: "Ліміти за напрямами витрат дотримано", message: "Перевірено за п. 7 Порядку." });

  // 5. Jobs.
  const newStaff = a.staff.filter((s) => s.isNew);
  const newJobs = newStaff.reduce((s, x) => s + x.count, 0);
  const onTime = newStaff.filter((s) => s.startMonth <= JOBS_DEADLINE_MONTH).reduce((s, x) => s + x.count, 0);
  const needJobs = Math.max(setup.type === "scale" ? 1 : 0, setup.bonuses.jobs2 ? 2 : 0);
  if (needJobs > 0) {
    if (onTime < needJobs) {
      add({
        id: "jobs",
        level: "error",
        title: "Недостатньо нових робочих місць",
        message: `Потрібно щонайменше ${needJobs} нов${needJobs === 1 ? "е місце" : "их місця"}, створен${needJobs === 1 ? "е" : "і"} протягом ${JOBS_DEADLINE_MONTH} місяців. Заплановано вчасно: ${onTime}. Додайте посади або приберіть підставу «2 нових робочих місця».`,
        target: "staffList",
      });
    } else {
      add({ id: "jobs", level: "ok", title: "Нові робочі місця заплановано", message: `${newJobs} нов. місць, з них ${onTime} у перші ${JOBS_DEADLINE_MONTH} місяці.` });
    }
  }
  if (setup.taxSystem === "group1" && a.staff.length > 0) {
    add({ id: "group1-staff", level: "error", title: "ФОП 1 групи не може мати найманих працівників", message: "Оберіть 2 або 3 групу.", target: "staffList" });
  }
  if (setup.taxSystem === "group2" && a.staff.reduce((s, x) => s + x.count, 0) > 10) {
    add({ id: "group2-staff", level: "error", title: "ФОП 2 групи може мати до 10 працівників", message: "Оберіть 3 групу.", target: "staffList" });
  }

  // 6. Negative cash.
  if (m.minCash < -0.5) {
    add({
      id: "cash",
      level: "error",
      title: "Від’ємний залишок коштів",
      message: `У ${m.minCashMonth}-му місяці залишок ${fmt(m.minCash)} грн. Додайте власні кошти на початок або змініть терміни витрат.`,
      target: "pnl:78",
    });
  } else {
    add({ id: "cash", level: "ok", title: "Залишок коштів не від’ємний", message: `Найменший залишок: ${fmt(m.minCash)} грн у ${m.minCashMonth}-му місяці.` });
  }

  // 7. Grant obligation covered by taxes.
  if (m.grantObligationLeft > 0.5) {
    add({
      id: "obligation",
      level: "error",
      title: "Податки не покривають суму гранту",
      message: `За ${m.term} міс. сплачено ${fmt(m.totalTaxes)} грн податків і ЄСВ, залишок зобов’язання: ${fmt(m.grantObligationLeft)} грн. Його доведеться повернути або збільшити обсяг діяльності.`,
      target: "pnl:50",
    });
  } else {
    add({ id: "obligation", level: "ok", title: "Податки покривають грантове зобов’язання", message: `За строк проєкту: ${fmt(m.totalTaxes)} грн.` });
  }

  // 8. Income limits for the simplified system.
  const limit = TAX.annualIncomeLimit[setup.taxSystem];
  if (limit) {
    const over = m.revenueByYear.findIndex((v) => v > limit);
    if (over >= 0) {
      add({
        id: "income-limit",
        level: "error",
        title: "Перевищено ліміт доходу для групи єдиного податку",
        message: `У ${over + 1}-му році дохід ${fmt(m.revenueByYear[over])} грн, ліміт ${fmt(limit)} грн.`,
        target: "pnl:16",
      });
    }
  }

  // 9. Revenue exists.
  if (m.totalRevenue <= 0) {
    add({ id: "revenue", level: "error", title: "Немає доходу від продажів", message: "Додайте товари або послуги з ціною та обсягами.", target: "pnl:16" });
  }

  // 10. Required text fields.
  const empty = AI_FIELDS.filter((f) => f.required && !(texts[f.id] ?? "").trim());
  if (empty.length) {
    add({
      id: "required",
      level: "error",
      title: "Не заповнені обов’язкові поля",
      message: empty.map((f) => f.label).join(", "),
      target: empty[0].id,
    });
  } else {
    add({ id: "required", level: "ok", title: "Усі поля «Бізнес плану» заповнені", message: "Блок «Загальні відомості» заповнюєте ви самі в Excel." });
  }

  // 11. Payback within the term (warning only).
  if (m.paybackMonth === null) {
    add({ id: "payback", level: "warning", title: "Інвестиції не окупаються за строк проєкту", message: "Комісія може поставити питання щодо доцільності. Перевірте ціни та обсяги.", target: "payback" });
  }
  // 12. Uploaded plan: taxes compared with the 2027 rules.
  if (pnl.expectedTaxes) {
    const theirs = TAX_SUM_ROWS.reduce((t, r) => t + sum(pnl.rows[r], pnl.term), 0);
    const ours = TAX_SUM_ROWS.reduce((t, r) => t + sum(pnl.expectedTaxes![r], pnl.term), 0);
    if (Math.abs(theirs - ours) > Math.max(1000, ours * 0.05)) {
      add({
        id: "tax-calc",
        level: "warning",
        title: "Податки розраховано інакше, ніж за правилами 2027 року",
        message: `У плані податки бізнесу (рядки 60–69) за строк складають ${fmt(theirs)} грн, а за обраною системою оподаткування мають бути близько ${fmt(ours)} грн. Перевірте ставки, ЄСВ і військовий збір.`,
        target: "pnl:60",
      });
    }
  }
  if (setup.vatPayer) {
    add({ id: "vat", level: "warning", title: "Платник ПДВ", message: "Вказуйте доходи і витрати без ПДВ і не дублюйте ПДВ у розрахунках." });
  }
  return out;
}

const TAX_SUM_ROWS = [60, 61, 63, 64, 65, 67, 68, 69];
function sum(values: number[] | undefined, term: number) {
  return (values ?? []).slice(0, term).reduce((a, b) => a + b, 0);
}

export function hasErrors(checks: Check[]) {
  return checks.some((c) => c.level === "error");
}
