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
import type { ProjectSetup } from "./plan/types";

export const LIMITS = {
  interviewRounds: 8,
  drafts: 2,
  revisions: 3,
};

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

export async function runInterview(p: Project) {
  if (p.rounds.length >= LIMITS.interviewRounds) throw new UserError(`Досягнуто ліміту ${LIMITS.interviewRounds} раундів уточнень. Можна переходити до чернетки.`);
  const files = await listFiles(p.id);
  const round = aiEnabled() ? await ai.interviewRound(p, files) : mock.mockInterview(p);
  await updateProject(p.id, { rounds: [...p.rounds, round] });
  return round;
}

export async function runDraft(p: Project) {
  if (p.draftsMade >= LIMITS.drafts) throw new UserError(`Чернетку можна створити не більше ${LIMITS.drafts} разів. Вносьте зміни через коментарі.`);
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

export async function applyComments(p: Project) {
  if (!p.draft) throw new UserError("Спочатку створіть чернетку.");
  if (p.revisionsUsed >= LIMITS.revisions) throw new UserError(`Використано всі ${LIMITS.revisions} раунди доопрацювання з ШІ. Ви можете редагувати тексти вручну.`);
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
  const pnl = buildPnl(p.setup, p.draft.assumptions);
  const metrics = computeMetrics(p.setup, p.draft.assumptions, pnl);
  const checks = runChecks(p.setup, p.draft.assumptions, p.draft.texts, pnl, metrics);
  return { pnl, metrics, checks };
}

export class UserError extends Error {}
