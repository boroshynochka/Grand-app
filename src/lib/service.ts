import "server-only";
import { and, asc, eq } from "drizzle-orm";
import { db, schema } from "./db";
import type { Comment, Project, ProjectFile } from "./db/schema";
import { aiEnabled } from "./ai/client";
import * as ai from "./ai/steps";
import * as mock from "./ai/mock";
import { DEMOS, demoById } from "./demo";
import { buildPnl } from "./plan/pnl";
import { computeMetrics } from "./plan/metrics";
import { runChecks } from "./plan/checks";
import type { Draft, ProjectSetup, Review } from "./plan/types";
import { PlanFileError, readPlan } from "./import/readPlan";
import { isAdmin } from "./auth";

export const LIMITS = {
  interviewRounds: 8,
  drafts: 2,
  revisions: 3,
};
export type Limits = typeof LIMITS;

const UNLIMITED: Limits = { interviewRounds: Infinity, drafts: Infinity, revisions: Infinity };

/** Admins and emails listed in UNLIMITED_EMAILS (for testing) have no per-project AI limits. The monthly AI spend cap still applies. */
export function limitsFor(u: { email: string; isAdmin: boolean }): Limits {
  const list = (process.env.UNLIMITED_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return isAdmin(u) || list.includes(u.email.toLowerCase()) ? UNLIMITED : LIMITS;
}

export async function getProject(userId: string): Promise<Project | null> {
  const d = await db();
  const [p] = await d.select().from(schema.projects).where(eq(schema.projects.userId, userId));
  return p ?? null;
}

export async function requireProject(userId: string): Promise<Project> {
  const p = await getProject(userId);
  if (!p) throw new Error("NO_PROJECT");
  return p;
}

export async function createProject(userId: string, title: string, setup: ProjectSetup, demoId?: string) {
  const d = await db();
  const demo = demoId ? demoById(demoId) : undefined;
  const [p] = await d
    .insert(schema.projects)
    .values({ userId, title, setup: demo ? demo.setup : setup, demoId: demo?.id ?? null })
    .onConflictDoNothing({ target: schema.projects.userId })
    .returning();
  return p ?? null;
}

export async function updateProject(id: string, values: Partial<Omit<Project, "id" | "userId">>) {
  const d = await db();
  await d.update(schema.projects).set({ ...values, updatedAt: new Date() }).where(eq(schema.projects.id, id));
}

export async function listFiles(projectId: string): Promise<ProjectFile[]> {
  const d = await db();
  return d.select().from(schema.files).where(eq(schema.files.projectId, projectId)).orderBy(asc(schema.files.createdAt));
}

export async function listComments(projectId: string): Promise<Comment[]> {
  const d = await db();
  return d.select().from(schema.comments).where(eq(schema.comments.projectId, projectId)).orderBy(asc(schema.comments.createdAt));
}

export async function runInterview(p: Project, limits: Limits = LIMITS) {
  if (p.rounds.length >= limits.interviewRounds) throw new UserError(`Досягнуто ліміту ${LIMITS.interviewRounds} раундів уточнень. Можна переходити до чернетки.`);
  const files = await listFiles(p.id);
  const round = aiEnabled() ? await ai.interviewRound(p, files) : mock.mockInterview(p);
  await updateProject(p.id, { rounds: [...p.rounds, round] });
  return round;
}

export async function runDraft(p: Project, limits: Limits = LIMITS) {
  if (p.draftsMade >= limits.drafts) throw new UserError(`Чернетку можна створити не більше ${LIMITS.drafts} разів. Вносьте зміни через коментарі.`);
  const files = await listFiles(p.id);
  if (aiEnabled() && !p.demoId) {
    const draft = await ai.generateDraft(p, files);
    await updateProject(p.id, { draft, draftsMade: p.draftsMade + 1 });
  } else {
    // Demo mode: the plan comes from a made-up demo business.
    const draft = mock.mockDraft(p);
    const demo = (p.demoId && demoById(p.demoId)) || DEMOS[0];
    await updateProject(p.id, { draft, draftsMade: p.draftsMade + 1, setup: demo.setup });
  }
}

export async function applyComments(p: Project, limits: Limits = LIMITS) {
  if (!p.draft) throw new UserError("Спочатку створіть чернетку.");
  if (p.revisionsUsed >= limits.revisions) throw new UserError(`Використано всі ${LIMITS.revisions} раунди доопрацювання з ШІ. Ви можете редагувати тексти вручну.`);
  const open = (await listComments(p.id)).filter((c) => c.status === "open");
  if (!open.length) throw new UserError("Немає нових коментарів.");
  const files = await listFiles(p.id);
  const result = aiEnabled() && !p.demoId ? await ai.reviseDraft(p, files, open) : mock.mockRevise(p, open);
  const d = await db();
  for (const c of open) {
    await d
      .update(schema.comments)
      .set({ status: "done", reply: result.replies[c.id] ?? "Враховано." })
      .where(and(eq(schema.comments.id, c.id), eq(schema.comments.projectId, p.id)));
  }
  await updateProject(p.id, { draft: result.draft, revisionsUsed: p.revisionsUsed + 1 });
}

export async function interviewPrep(p: Project) {
  const draft = p.draft!;
  if (draft.prep && draft.prep.version === draft.version) return draft.prep;
  if (!aiEnabled() || p.demoId) return mock.mockPrep();
  const files = await listFiles(p.id);
  const prep = { ...(await ai.interviewPrep(p, files)), version: draft.version };
  await updateProject(p.id, { draft: { ...draft, prep } });
  return prep;
}

export function evaluate(p: Project) {
  if (!p.draft) return null;
  const pnl = buildPnl(p.setup, p.draft.assumptions, p.draft.imported);
  const metrics = computeMetrics(p.setup, p.draft.assumptions, pnl);
  const checks = runChecks(p.setup, p.draft.assumptions, p.draft.texts, pnl, metrics);
  return { pnl, metrics, checks };
}

export class UserError extends Error {}

/** "Перевірити мій": turn an uploaded plan into this account's project, then check it. */
export async function importPlan(userId: string, file: ArrayBuffer): Promise<Project> {
  if (await getProject(userId)) throw new UserError("У вас уже є проєкт. Один обліковий запис — один проєкт: видаліть поточний у налаштуваннях, щоб перевірити інший план.");
  let plan;
  try {
    plan = await readPlan(file);
  } catch (e) {
    if (e instanceof PlanFileError) throw new UserError(e.message);
    throw e;
  }
  const created = await createProject(userId, "Мій бізнес-план (перевірка)", plan.setup);
  if (!created) throw new UserError("У вас уже є проєкт.");
  const draft: Draft = { assumptions: plan.assumptions, texts: plan.texts, imported: plan.imported, version: 1, updatedAt: new Date().toISOString() };
  let p: Project = { ...created, draft };
  await updateProject(p.id, { draft });
  let review: Review;
  if (aiEnabled()) {
    try {
      review = await ai.reviewPlan(p, []);
    } catch (e) {
      console.error("review failed", e);
      review = { ...mock.mockReview(p), summary: "Не вдалося виконати перевірку ШІ, тому показано лише автоматичні перевірки застосунку. Спробуйте пізніше або коментуйте поля, щоб ШІ доопрацював план." };
    }
  } else {
    review = mock.mockReview(p);
  }
  p = { ...p, draft: { ...draft, review } };
  await updateProject(p.id, { draft: p.draft });
  return p;
}
