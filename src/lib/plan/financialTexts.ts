// Plain-language texts for the financial fields, written from computed numbers.
// Used as the starting point the AI polishes, and as a fallback when AI is off.

import type { Metrics } from "./metrics";
import { fmt, type Pnl } from "./pnl";
import type { Assumptions, ProjectSetup } from "./types";
import { monthName } from "./dates";

const pct = (x: number | null) => (x === null ? "—" : `${fmt(x * 100, 1)}%`);

export function financialFacts(setup: ProjectSetup, a: Assumptions, pnl: Pnl, m: Metrics): Record<string, string> {
  const own = m.ownInvestment;
  const grantItems = a.investments.filter((x) => x.funding === "grant");
  const ownItems = a.investments.filter((x) => x.funding === "own");
  const years = m.revenueByYear.map((v, i) => `${i + 1}-й рік — ${fmt(v)} грн`).join("; ");
  const profitYears = m.profitByYear.map((v, i) => `${i + 1}-й рік — ${fmt(v)} грн`).join("; ");
  const products = a.products
    .map((p) => `${p.name}: до ${fmt(p.unitsTarget)} ${p.unit} на місяць за ${fmt(p.price)} грн`)
    .join("; ");
  const inflow = pnl.rows[27].slice(0, m.term).reduce((s, x) => s + x, 0);
  const outflow = pnl.rows[72].slice(0, m.term).reduce((s, x) => s + x, 0);

  return {
    budget:
      `Загальний бюджет проєкту — ${fmt(m.totalInvestment)} грн, з них грант — ${fmt(m.grant)} грн` +
      (own > 0 ? `, власні кошти — ${fmt(own)} грн.` : ".") +
      `\nЗа рахунок гранту: ${grantItems.map((x) => `${x.name} — ${fmt(x.amount)} грн`).join("; ")}.` +
      (ownItems.length ? `\nЗа рахунок власних коштів: ${ownItems.map((x) => `${x.name} — ${fmt(x.amount)} грн`).join("; ")}.` : ""),
    salesForecast: `${products}.\nДохід від продажів за ${m.term} місяців — ${fmt(m.totalRevenue)} грн: ${years}.`,
    profitability: `Рентабельність діяльності (прибуток до витрат) за строк проєкту — ${pct(m.profitability)}.`,
    profit: `Прибуток від операційної діяльності за ${m.term} місяців (доходи мінус витрати без інвестицій) — ${fmt(m.operatingProfit)} грн: ${profitYears}.`,
    cashflow: `Надходження за ${m.term} місяців, разом із грантом${own > 0 ? " і власними коштами" : ""}, — ${fmt(inflow)} грн, витрати — ${fmt(outflow)} грн. Залишок коштів на кінець проєкту — ${fmt(m.endCash)} грн. Найменший залишок — ${fmt(m.minCash)} грн у ${m.minCashMonth}-му місяці, від’ємного залишку немає.`,
    payback:
      m.paybackMonth !== null
        ? `Інвестиції ${fmt(m.totalInvestment)} грн окупаються за ${m.paybackMonth} місяців (${monthName(setup.startMonth, m.paybackMonth)}).`
        : `Інвестиції ${fmt(m.totalInvestment)} грн не окупаються повністю за строк проєкту.`,
    roi: `ROI = прибуток за строк проєкту / інвестиції = ${fmt(m.operatingProfit)} / ${fmt(m.totalInvestment)} = ${pct(m.roi)}.`,
    irr: m.irr !== null ? `Внутрішня норма прибутковості (IRR) за прогнозними щомісячними грошовими потоками — ${pct(m.irr)} річних.` : "IRR не визначається: грошові потоки не змінюють знак.",
    breakEven:
      m.breakEvenMonth !== null
        ? `${m.breakEvenMonth}-й місяць проєкту (${monthName(setup.startMonth, m.breakEvenMonth)}). З цього місяця доходи покривають поточні витрати.`
        : "Точка беззбитковості не досягається у строк проєкту.",
    taxesForecast: `Разом за ${m.term} місяців — ${fmt(m.totalTaxes)} грн податків, зборів і ЄСВ, що ${m.grantObligationLeft > 0 ? `не повністю покриває грант (залишок ${fmt(m.grantObligationLeft)} грн)` : `повністю покриває суму гранту ${fmt(m.grant)} грн`}.`,
  };
}
