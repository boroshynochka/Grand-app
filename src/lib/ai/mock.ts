// Demo mode used when no ANTHROPIC_API_KEY is set: no AI calls, no cost.
// It fills the plan from a made-up demo business so every screen can be tried locally.

import "server-only";
import { DEMOS, demoById } from "../demo";
import { QUESTION_BLOCKS, visibleQuestions } from "../questions";
import { buildPnl, draftPnl } from "../plan/pnl";
import { computeMetrics } from "../plan/metrics";
import { financialFacts } from "../plan/financialTexts";
import type { Draft } from "../plan/types";
import { runChecks } from "../plan/checks";
import { AI_FIELDS } from "../template/fields";
import type { Review } from "../plan/types";
import type { Comment, InterviewRound, Project } from "../db/schema";
import type { Prep, RevisionResult } from "./steps";

export function mockInterview(p: Project): InterviewRound {
  const all = QUESTION_BLOCKS.flatMap((b) => visibleQuestions(b, p.answers));
  const answered = all.filter((q) => p.answers[q.id]?.trim()).length;
  const readiness = Math.round((answered / all.length) * 100);
  const n = p.rounds.length + 1;
  const open = all.filter((q) => !p.answers[q.id]?.trim()).slice(0, 3);
  return {
    readiness,
    comment: "Демо-режим без ШІ: питання підібрано за списком, без аналізу відповідей.",
    missing: open.map((q) => ({ topic: q.text, why: "Немає відповіді" })),
    questions: open.map((q, i) => ({ id: `r${n}.${i + 1}`, text: q.text, hint: q.hint })),
    createdAt: new Date().toISOString(),
  };
}

export function mockDraft(p: Project): Draft {
  const demo = (p.demoId && demoById(p.demoId)) || DEMOS[0];
  const setup = demo.setup;
  const pnl = buildPnl(setup, demo.assumptions);
  const m = computeMetrics(setup, demo.assumptions, pnl);
  return {
    assumptions: demo.assumptions,
    texts: { ...demo.texts, ...financialFacts(setup, demo.assumptions, pnl, m) },
    version: 1,
    updatedAt: new Date().toISOString(),
  };
}

/** Demo mode: financial texts written by the app from the current numbers. */
export function mockFinancialTexts(p: Project) {
  const d = p.draft!;
  const pnl = draftPnl(p.setup, d);
  const m = computeMetrics(p.setup, d.assumptions, pnl);
  return { ...d.texts, ...financialFacts(p.setup, d.assumptions, pnl, m) };
}

export function mockRevise(p: Project, comments: Comment[]): RevisionResult {
  const d = p.draft!;
  return {
    draft: { ...d, texts: d.textsStale ? mockFinancialTexts(p) : d.texts, textsStale: false, version: d.version + 1, updatedAt: new Date().toISOString() },
    replies: Object.fromEntries(comments.map((c) => [c.id, "Демо-режим: ШІ не підключено, текст не змінено. Ви можете відредагувати поле вручну."])),
  };
}

export function mockPrep(): Prep {
  return {
    summary: "Демо-режим: підсумок і питання для співбесіди з’являться, коли буде підключено ШІ.",
    strengths: [],
    weakPoints: [],
    questions: [],
  };
}

/** Fields where a short answer is normal (a month, a number of months, a place). */
const SHORT_OK = new Set(["scheduleStart", "scheduleEnd", "breakEven", "location"]);

/** Demo mode: the check of an uploaded plan is built from the app's own checks and simple text rules, without AI. */
export function mockReview(p: Project): Review {
  const d = p.draft!;
  const pnl = draftPnl(p.setup, d);
  const m = computeMetrics(p.setup, d.assumptions, pnl);
  const checks = runChecks(p.setup, d.assumptions, d.texts, pnl, m);
  const issues: Review["issues"] = [];
  for (const c of checks) {
    if (c.level === "ok" || c.id === "required") continue;
    issues.push({ target: c.target?.startsWith("pnl") ? "pnl" : c.target ?? "general", severity: c.level === "error" ? "error" : "warning", problem: c.title, fix: c.message });
  }
  for (const f of AI_FIELDS) {
    const t = (d.texts[f.id] ?? "").trim();
    if (!t) issues.push({ target: f.id, severity: "error", problem: `Поле «${f.label}» порожнє`, fix: f.hint });
    else if (t.length < 60 && !SHORT_OK.has(f.id)) issues.push({ target: f.id, severity: "tip", problem: `Поле «${f.label}» дуже коротке`, fix: `Додайте конкретики й цифр. ${f.hint}` });
  }
  const errors = issues.filter((i) => i.severity === "error").length;
  return {
    summary: `Демо-режим без ШІ: план перевірено автоматичними правилами застосунку. Знайдено помилок: ${errors}, інших зауважень: ${issues.length - errors}. Коли буде підключено ШІ, перевірка оцінить і зміст текстів.`,
    issues: issues.slice(0, 20),
    createdAt: new Date().toISOString(),
  };
}
