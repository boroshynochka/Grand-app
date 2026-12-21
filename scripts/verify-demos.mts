// Builds each demo plan, runs the checks, writes the Excel file, and prints a summary.
// Usage: npx tsx scripts/verify-demos.ts [outDir]
import { writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { DEMOS } from "../src/lib/demo";
import { buildPnl } from "../src/lib/plan/pnl";
import { computeMetrics } from "../src/lib/plan/metrics";
import { runChecks } from "../src/lib/plan/checks";
import { financialFacts } from "../src/lib/plan/financialTexts";
import { buildWorkbook } from "../src/lib/export/excel";
import { buildSummaryPdf } from "../src/lib/export/pdf";

const outDir = process.argv[2] ?? "out";
await mkdir(outDir, { recursive: true });
const summary: Record<string, unknown> = {};
for (const d of DEMOS) {
  const pnl = buildPnl(d.setup, d.assumptions);
  const m = computeMetrics(d.setup, d.assumptions, pnl);
  const texts = { ...d.texts, ...financialFacts(d.setup, d.assumptions, pnl, m) };
  const checks = runChecks(d.setup, d.assumptions, texts, pnl, m);
  const draft = { assumptions: d.assumptions, texts, version: 1, updatedAt: new Date().toISOString() };
  const buf = await buildWorkbook(d.setup, draft, pnl, m);
  const file = path.join(outDir, `${d.id}.xlsx`);
  await writeFile(file, buf);
  await writeFile(path.join(outDir, `${d.id}.pdf`), await buildSummaryPdf(d.title, d.setup, draft, m, checks, { summary: d.summary, strengths: [], weakPoints: [], questions: [] }));
  const T = d.setup.term;
  summary[d.id] = {
    endCash: pnl.rows[78][T - 1], cumTax: pnl.rows[71][T - 1], obligationLeft: pnl.rows[50][T - 1],
    minCash: m.minCash, minCashMonth: m.minCashMonth, revenue: m.totalRevenue, profit: m.operatingProfit,
    payback: m.paybackMonth, breakEven: m.breakEvenMonth, irr: m.irr, roi: m.roi,
    rows: Object.fromEntries([27, 32, 46, 70, 72, 74, 78].map((r) => [r, pnl.rows[r].slice(0, 60)])),
  };
  console.log(`\n== ${d.title}`);
  for (const c of checks) console.log(`  [${c.level}] ${c.title}: ${c.message}`);
  console.log(`  revenue ${m.totalRevenue.toFixed(0)} profit ${m.operatingProfit.toFixed(0)} taxes ${m.totalTaxes.toFixed(0)} minCash ${m.minCash.toFixed(0)}@${m.minCashMonth} payback ${m.paybackMonth} BE ${m.breakEvenMonth} IRR ${m.irr?.toFixed(3)}`);
}
await writeFile(path.join(outDir, "summary.json"), JSON.stringify(summary));
