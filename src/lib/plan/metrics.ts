import type { Pnl } from "./pnl";
import type { Assumptions, ProjectSetup } from "./types";

export interface Metrics {
  term: number;
  grant: number;
  ownInvestment: number;
  totalInvestment: number;
  totalRevenue: number;
  /** All costs over the term except one-off investments. */
  operatingCosts: number;
  /** Revenue minus operating costs over the term. */
  operatingProfit: number;
  /** Operating profit / operating costs. */
  profitability: number | null;
  /** Operating profit / total investment. */
  roi: number | null;
  /** Annual IRR from monthly flows: -investment at start, then operating profit. */
  irr: number | null;
  /** Month number when cumulative operating profit covers the investment. */
  paybackMonth: number | null;
  /** First month from which operating profit stays non-negative. */
  breakEvenMonth: number | null;
  totalTaxes: number;
  grantObligationLeft: number;
  minCash: number;
  minCashMonth: number;
  endCash: number;
  revenueByYear: number[];
  profitByYear: number[];
  newJobs: number;
  monthlyOperatingProfit: number[];
}

export function computeMetrics(setup: ProjectSetup, a: Assumptions, pnl: Pnl): Metrics {
  const T = pnl.term;
  const income = (i: number) => pnl.rows[16][i] + pnl.rows[17][i] + pnl.rows[18][i] + pnl.rows[19][i];
  const monthlyOp: number[] = [];
  let revenue = 0;
  let opCosts = 0;
  for (let i = 0; i < T; i++) {
    const cost = pnl.rows[72][i] - pnl.investmentByMonth[i];
    revenue += income(i);
    opCosts += cost;
    monthlyOp.push(income(i) - cost);
  }
  const grant = setup.requestedGrant;
  const ownInvestment = a.investments.filter((x) => x.funding === "own").reduce((s, x) => s + x.amount, 0);
  const totalInvestment = a.investments.reduce((s, x) => s + x.amount, 0);
  const operatingProfit = revenue - opCosts;

  let cum = 0;
  let paybackMonth: number | null = null;
  for (let i = 0; i < T; i++) {
    cum += monthlyOp[i];
    if (paybackMonth === null && totalInvestment > 0 && cum >= totalInvestment) paybackMonth = i + 1;
  }
  let breakEvenMonth: number | null = null;
  for (let i = T - 1; i >= 0; i--) {
    if (monthlyOp[i] >= 0) breakEvenMonth = i + 1;
    else break;
  }

  let minCash = Infinity;
  let minCashMonth = 1;
  for (let i = 0; i < T; i++) {
    if (pnl.rows[78][i] < minCash) {
      minCash = pnl.rows[78][i];
      minCashMonth = i + 1;
    }
  }

  const years = Math.ceil(T / 12);
  const revenueByYear = Array.from({ length: years }, (_, y) => sum(range(y * 12, Math.min(T, y * 12 + 12)).map(income)));
  const profitByYear = Array.from({ length: years }, (_, y) => sum(monthlyOp.slice(y * 12, Math.min(T, y * 12 + 12))));

  return {
    term: T,
    grant,
    ownInvestment,
    totalInvestment,
    totalRevenue: revenue,
    operatingCosts: opCosts,
    operatingProfit,
    profitability: opCosts > 0 ? operatingProfit / opCosts : null,
    roi: totalInvestment > 0 ? operatingProfit / totalInvestment : null,
    irr: annualIrr([-totalInvestment, ...monthlyOp]),
    paybackMonth,
    breakEvenMonth,
    totalTaxes: pnl.rows[71][T - 1],
    grantObligationLeft: pnl.rows[50][T - 1],
    minCash,
    minCashMonth,
    endCash: pnl.rows[78][T - 1],
    revenueByYear,
    profitByYear,
    newJobs: a.staff.filter((s) => s.isNew).reduce((s, x) => s + x.count, 0),
    monthlyOperatingProfit: monthlyOp,
  };
}

function range(a: number, b: number) {
  return Array.from({ length: Math.max(0, b - a) }, (_, i) => a + i);
}
function sum(xs: number[]) {
  return xs.reduce((s, x) => s + x, 0);
}

function npv(rate: number, flows: number[]) {
  return flows.reduce((s, cf, t) => s + cf / Math.pow(1 + rate, t), 0);
}

/** Monthly IRR by bisection, returned as an annual rate. Null when there is no sign change. */
export function annualIrr(flows: number[]): number | null {
  if (!flows.some((f) => f < 0) || !flows.some((f) => f > 0)) return null;
  let lo = -0.99;
  let hi = 10;
  let fLo = npv(lo, flows);
  const fHi = npv(hi, flows);
  if (fLo * fHi > 0) return null;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    const fMid = npv(mid, flows);
    if (Math.abs(fMid) < 1e-6) {
      lo = hi = mid;
      break;
    }
    if (fLo * fMid < 0) hi = mid;
    else {
      lo = mid;
      fLo = fMid;
    }
  }
  const monthly = (lo + hi) / 2;
  return Math.pow(1 + monthly, 12) - 1;
}
