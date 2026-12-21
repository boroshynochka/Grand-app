import { describe, expect, it } from "vitest";
import { DEMOS } from "../src/lib/demo";
import { buildPnl } from "../src/lib/plan/pnl";
import { computeMetrics, annualIrr } from "../src/lib/plan/metrics";
import { runChecks } from "../src/lib/plan/checks";
import { financialFacts } from "../src/lib/plan/financialTexts";
import { maxGrant } from "../src/lib/rules";

describe("demo businesses", () => {
  for (const d of DEMOS) {
    it(`${d.id}: complete plan with no failed checks`, () => {
      const pnl = buildPnl(d.setup, d.assumptions);
      const m = computeMetrics(d.setup, d.assumptions, pnl);
      const texts = { ...d.texts, ...financialFacts(d.setup, d.assumptions, pnl, m) };
      const errors = runChecks(d.setup, d.assumptions, texts, pnl, m).filter((c) => c.level === "error");
      expect(errors).toEqual([]);
    });
  }
});

describe("checks", () => {
  const d = DEMOS[0];
  it("flags a grant total that differs from the investment plan", () => {
    const a = { ...d.assumptions, investments: d.assumptions.investments.slice(1) };
    const pnl = buildPnl(d.setup, a);
    const ids = runChecks(d.setup, a, d.texts, pnl, computeMetrics(d.setup, a, pnl)).filter((c) => c.level === "error").map((c) => c.id);
    expect(ids).toContain("grant-total");
  });
  it("flags marketing over 10% and late grant spending", () => {
    const a = {
      ...d.assumptions,
      investments: [
        { name: "Реклама", category: "marketing" as const, amount: 100_000, month: 5, funding: "grant" as const, justification: "" },
        { name: "Піч", category: "equipment" as const, amount: 200_000, month: 1, funding: "grant" as const, justification: "" },
      ],
    };
    const pnl = buildPnl(d.setup, a);
    const ids = runChecks(d.setup, a, d.texts, pnl, computeMetrics(d.setup, a, pnl)).map((c) => `${c.level}:${c.id}`);
    expect(ids).toContain("error:cap-marketing");
    expect(ids).toContain("error:grant-timing");
  });
  it("flags negative cash", () => {
    const a = { ...d.assumptions, openingCash: 0, products: d.assumptions.products.map((p) => ({ ...p, salesStartMonth: 6 })) };
    const pnl = buildPnl(d.setup, a);
    const m = computeMetrics(d.setup, a, pnl);
    expect(m.minCash).toBeLessThan(0);
    expect(runChecks(d.setup, a, d.texts, pnl, m).find((c) => c.id === "cash")?.level).toBe("error");
  });
});

describe("rules", () => {
  it("caps the grant with bonuses", () => {
    const none = { vat: false, age: false, veteran: false, patent: false, idp: false, jobs2: false, frontline: false, warDamage: false, priority: false };
    expect(maxGrant("start", none)).toBe(300_000);
    expect(maxGrant("start", { ...none, age: true })).toBe(315_000);
    expect(maxGrant("start", { ...none, priority: true, frontline: true })).toBe(500_000);
    expect(maxGrant("scale", { ...none, jobs2: true })).toBe(1_800_000);
  });
  it("computes IRR", () => {
    const irr = annualIrr([-1000, ...Array(12).fill(100)])!;
    expect(irr).toBeGreaterThan(0.3);
    expect(irr).toBeLessThan(0.45);
  });
});
