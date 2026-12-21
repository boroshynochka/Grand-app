// Demo mode used when no ANTHROPIC_API_KEY is set: no AI calls, no cost.
// It fills the plan from a made-up demo business so every screen can be tried locally.

import "server-only";
import { DEMOS, demoById } from "../demo";
import { QUESTION_BLOCKS, visibleQuestions } from "../questions";
import { buildPnl } from "../plan/pnl";
import { computeMetrics } from "../plan/metrics";
import { financialFacts } from "../plan/financialTexts";
import type { Draft } from "../plan/types";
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

export function mockRevise(p: Project, comments: Comment[]): RevisionResult {
  const d = p.draft!;
  return {
    draft: { ...d, version: d.version + 1, updatedAt: new Date().toISOString() },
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
