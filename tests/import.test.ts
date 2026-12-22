import { describe, expect, it } from "vitest";
import { DEMOS } from "../src/lib/demo";
import { buildPnl } from "../src/lib/plan/pnl";
import { computeMetrics } from "../src/lib/plan/metrics";
import { buildWorkbook } from "../src/lib/export/excel";
import { readPlan } from "../src/lib/import/readPlan";

describe("Перевірити мій: reading an exported plan back", () => {
  for (const d of DEMOS) {
    it(`${d.id}: same settings, texts and totals after export and import`, async () => {
      const pnl = buildPnl(d.setup, d.assumptions);
      const m = computeMetrics(d.setup, d.assumptions, pnl);
      const draft = { assumptions: d.assumptions, texts: d.texts, version: 1, updatedAt: new Date().toISOString() };
      const buf = await buildWorkbook(d.setup, draft, pnl, m);
      const plan = await readPlan(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer);
      expect(plan.setup.type).toBe(d.setup.type);
      expect(plan.setup.term).toBe(d.setup.term);
      expect(plan.setup.taxSystem).toBe(d.setup.taxSystem);
      expect(plan.setup.requestedGrant).toBe(d.setup.requestedGrant);
      expect(plan.texts.idea).toBe(d.texts.idea);
      expect(plan.assumptions.investments.reduce((s, x) => s + x.amount, 0)).toBeCloseTo(d.assumptions.investments.reduce((s, x) => s + x.amount, 0), 0);
      const pnl2 = buildPnl(plan.setup, plan.assumptions, plan.imported);
      const m2 = computeMetrics(plan.setup, plan.assumptions, pnl2);
      expect(m2.totalRevenue).toBeCloseTo(m.totalRevenue, 0);
      expect(m2.totalTaxes).toBeCloseTo(m.totalTaxes, 0);
      expect(pnl2.expectedTaxes).toBeDefined();
    });
  }
});
