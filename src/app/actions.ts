"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { createUser, currentUser, endSession, safeNext, startSession, verifyUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { AiError } from "@/lib/ai/client";
import { BONUSES, GRANT_LIMITS, maxGrant, type Bonuses } from "@/lib/rules";
import { AI_FIELD_IDS } from "@/lib/template/fields";
import { MAX_FILE_BYTES, MAX_FILES, extractText, normalizeMime, ACCEPTED } from "@/lib/files";
import { applyComments, canAddProject, createProject, deleteProject, editCell, getProject, importPlan, PROJECT_LIMIT_MESSAGE, selectProject, limitsFor, recheckPlan, runDraft, runInterview, updateProject, UserError } from "@/lib/service";
import { DEMOS } from "@/lib/demo";
import type { ProjectSetup } from "@/lib/plan/types";

export interface ActionState {
  error?: string;
  ok?: string;
}

function friendly(e: unknown): ActionState {
  if (e instanceof UserError) return { error: e.message };
  if (e instanceof AiError) {
    console.error("AI error:", e.message);
    return { error: e.userMessage };
  }
  console.error(e);
  return { error: "Щось пішло не так. Спробуйте ще раз." };
}

async function userOrRedirect() {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

async function projectOrRedirect() {
  const u = await userOrRedirect();
  const p = await getProject(u.id);
  if (!p) redirect("/app/new");
  return p;
}

// ---------- Accounts ----------

const Credentials = z.object({
  email: z.string().trim().toLowerCase().email("Перевірте адресу електронної пошти"),
  password: z.string().min(8, "Пароль має містити щонайменше 8 символів").max(200),
});

export async function registerAction(_: ActionState, form: FormData): Promise<ActionState> {
  if (form.get("consent") !== "on") return { error: "Потрібна згода з умовами та політикою конфіденційності." };
  const parsed = Credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    const u = await createUser(parsed.data.email, parsed.data.password);
    await startSession(u.id);
  } catch (e) {
    if (String(e).includes("unique") || String((e as { cause?: unknown }).cause ?? "").includes("unique")) {
      return { error: "Обліковий запис із цією адресою вже існує. Увійдіть." };
    }
    return friendly(e);
  }
  redirect(safeNext(form.get("next")));
}

export async function loginAction(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = Credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Неправильна пошта або пароль." };
  const u = await verifyUser(parsed.data.email, parsed.data.password);
  if (!u) return { error: "Неправильна пошта або пароль." };
  await startSession(u.id);
  redirect(safeNext(form.get("next")));
}

export async function logoutAction() {
  await endSession();
  redirect("/");
}

export async function deleteAccountAction(form: FormData) {
  const u = await userOrRedirect();
  if (form.get("confirm") !== "ВИДАЛИТИ") redirect("/app/settings?error=confirm");
  const d = await db();
  await d.delete(schema.users).where(eq(schema.users.id, u.id));
  await endSession();
  redirect("/?deleted=1");
}

export async function deleteProjectAction(form: FormData) {
  const u = await userOrRedirect();
  const id = String(form.get("projectId") ?? "");
  if (form.get("confirm") !== "ВИДАЛИТИ") redirect(`/app/projects?error=confirm&id=${encodeURIComponent(id)}`);
  await deleteProject(u.id, id);
  redirect((await getProject(u.id)) ? "/app/projects?deleted=1" : "/app/new");
}

export async function selectProjectAction(form: FormData) {
  const u = await userOrRedirect();
  const id = String(form.get("projectId") ?? "");
  if (!(await selectProject(u.id, id))) redirect("/app/projects");
  const p = await getProject(u.id);
  redirect(p?.draft ? "/app/project/plan" : "/app/project");
}

// ---------- Project setup ----------

export async function createProjectAction(_: ActionState, form: FormData): Promise<ActionState> {
  const u = await userOrRedirect();
  const room = await canAddProject(u);
  if (!room.ok) return { error: PROJECT_LIMIT_MESSAGE(room.limit) };

  const demoId = String(form.get("demoId") ?? "");
  if (demoId) {
    const demo = DEMOS.find((d) => d.id === demoId);
    if (!demo) return { error: "Демо не знайдено." };
    await createProject(u.id, demo.title, demo.setup, demo.id);
    redirect("/app/project");
  }

  const type = form.get("type") === "scale" ? "scale" : "start";
  const term = Number(form.get("term"));
  if (![24, 36, 60].includes(term)) return { error: "Оберіть строк проєкту." };
  const legalForm = form.get("legalForm") === "company" ? "company" : "fop";
  const taxSystem = String(form.get("taxSystem"));
  if (!["group1", "group2", "group3", "general"].includes(taxSystem)) return { error: "Оберіть систему оподаткування." };
  if (legalForm === "company" && (taxSystem === "group1" || taxSystem === "group2")) return { error: "1 і 2 групи єдиного податку доступні лише для ФОП." };
  const vatPayer = form.get("vatPayer") === "on";
  const bonuses = Object.fromEntries(BONUSES.map((b) => [b.id, b.id === "vat" ? vatPayer : form.get(`bonus_${b.id}`) === "on"])) as Bonuses;
  const requestedGrant = Math.round(Number(String(form.get("requestedGrant") ?? "").replace(/\s/g, "")));
  const lim = GRANT_LIMITS[type];
  const max = maxGrant(type, bonuses);
  if (!Number.isFinite(requestedGrant) || requestedGrant < lim.min || requestedGrant > max) {
    return { error: `Сума гранту має бути від ${lim.min.toLocaleString("uk-UA")} до ${max.toLocaleString("uk-UA")} грн.` };
  }
  const startMonth = String(form.get("startMonth") ?? "");
  if (!/^\d{4}-\d{2}$/.test(startMonth)) return { error: "Оберіть місяць початку проєкту." };
  const title = String(form.get("title") ?? "").trim().slice(0, 120);
  if (!title) return { error: "Вкажіть робочу назву проєкту." };

  const setup: ProjectSetup = { type, term: term as ProjectSetup["term"], legalForm, taxSystem: taxSystem as ProjectSetup["taxSystem"], vatPayer, bonuses, requestedGrant, startMonth };
  await createProject(u.id, title, setup);
  redirect("/app/project");
}

// ---------- Answers and files ----------

export async function saveAnswersAction(_: ActionState, form: FormData): Promise<ActionState> {
  const p = await projectOrRedirect();
  const answers = { ...p.answers };
  for (const [k, v] of form.entries()) {
    if (k.startsWith("q:") && typeof v === "string") answers[k.slice(2)] = v.slice(0, 8000);
  }
  await updateProject(p.id, { answers });
  revalidatePath("/app/project");
  return { ok: "Збережено" };
}

export async function uploadFilesAction(_: ActionState, form: FormData): Promise<ActionState> {
  const p = await projectOrRedirect();
  const d = await db();
  const existing = await d.select({ id: schema.files.id }).from(schema.files).where(eq(schema.files.projectId, p.id));
  const files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
  if (!files.length) return { error: "Оберіть файл." };
  if (existing.length + files.length > MAX_FILES) return { error: `Можна завантажити не більше ${MAX_FILES} файлів.` };
  for (const f of files) {
    const mime = normalizeMime(f.name, f.type);
    if (!ACCEPTED[mime]) return { error: `Формат файлу «${f.name}» не підтримується. Підходять PDF, фото, Excel, Word, текст.` };
    if (f.size > MAX_FILE_BYTES) return { error: `Файл «${f.name}» більший за 4 МБ.` };
  }
  try {
    for (const f of files) {
      const mime = normalizeMime(f.name, f.type);
      const buf = Buffer.from(await f.arrayBuffer());
      const text = await extractText(mime, buf).catch(() => null);
      await d.insert(schema.files).values({ projectId: p.id, name: f.name.slice(0, 200), mime, size: f.size, dataBase64: buf.toString("base64"), extractedText: text });
    }
  } catch (e) {
    return friendly(e);
  }
  revalidatePath("/app/project");
  return { ok: files.length === 1 ? "Файл додано" : `Додано файлів: ${files.length}` };
}

export async function deleteFileAction(form: FormData) {
  const p = await projectOrRedirect();
  const id = String(form.get("id"));
  const d = await db();
  await d.delete(schema.files).where(and(eq(schema.files.id, id), eq(schema.files.projectId, p.id)));
  revalidatePath("/app/project");
}

// ---------- AI steps ----------

export async function interviewAction(_: ActionState, form: FormData): Promise<ActionState> {
  await saveAnswersAction({}, form);
  const p = await projectOrRedirect();
  try {
    await runInterview(p, limitsFor(await userOrRedirect()));
  } catch (e) {
    return friendly(e);
  }
  revalidatePath("/app/project");
  return { ok: "Готово" };
}

export async function draftAction(_: ActionState, form: FormData): Promise<ActionState> {
  await saveAnswersAction({}, form);
  const p = await projectOrRedirect();
  try {
    await runDraft(p, limitsFor(await userOrRedirect()));
  } catch (e) {
    return friendly(e);
  }
  redirect("/app/project/plan");
}

// ---------- Review: comments and edits ----------

export async function addCommentAction(_: ActionState, form: FormData): Promise<ActionState> {
  const p = await projectOrRedirect();
  let target = String(form.get("target") ?? "");
  let text = String(form.get("text") ?? "").trim().slice(0, 2000);
  // A comment on an item of the plan check: the AI gets the item itself plus the applicant's words.
  const issueKey = String(form.get("issue") ?? "");
  let issue: string | null = null;
  if (issueKey) {
    const review = p.draft?.review;
    const [stamp, idx] = issueKey.split("#");
    const item = review && review.createdAt === stamp ? review.issues[Number(idx)] : undefined;
    if (!item) return { error: "Це зауваження вже неактуальне. Оновіть сторінку." };
    target = item.target;
    text = `Зауваження перевірки: ${item.problem} Що зробити: ${item.fix}${text ? ` Коментар заявника: ${text}` : ""}`;
    issue = issueKey;
  }
  if (!text) return { error: "Напишіть коментар." };
  if (!/^(investments|staff|pnl(:\d+(:\d+)?)?|[a-zA-Z]+)$/.test(target)) return { error: "Невідоме поле." };
  const d = await db();
  if (issue) await d.delete(schema.comments).where(and(eq(schema.comments.projectId, p.id), eq(schema.comments.issue, issue), eq(schema.comments.status, "open")));
  await d.insert(schema.comments).values({ projectId: p.id, target, text, issue });
  revalidatePath("/app/project/plan");
  return { ok: issue ? "Додано до виправлень з ШІ" : "Коментар додано" };
}

export async function recheckAction(): Promise<ActionState> {
  const p = await projectOrRedirect();
  try {
    await recheckPlan(p);
  } catch (e) {
    return friendly(e);
  }
  revalidatePath("/app/project/plan");
  return { ok: "Перевірку оновлено" };
}

/** Change one cell of «Прибутки та збитки». An empty value puts back the calculated number. */
export async function editCellAction(row: number, month: number, raw: string): Promise<ActionState> {
  const p = await projectOrRedirect();
  const clean = raw.replace(/\s/g, "").replace(",", ".");
  const value = clean === "" ? null : Number(clean);
  if (value !== null && (!Number.isFinite(value) || Math.abs(value) > 1e10)) return { error: "Введіть число." };
  try {
    await editCell(p, Number(row), Number(month), value);
  } catch (e) {
    return friendly(e);
  }
  revalidatePath("/app/project/plan");
  return { ok: "Збережено" };
}

export async function deleteCommentAction(form: FormData) {
  const p = await projectOrRedirect();
  const d = await db();
  await d.delete(schema.comments).where(and(eq(schema.comments.id, String(form.get("id"))), eq(schema.comments.projectId, p.id), eq(schema.comments.status, "open")));
  revalidatePath("/app/project/plan");
}

export async function applyCommentsAction(): Promise<ActionState> {
  const p = await projectOrRedirect();
  try {
    await applyComments(p, limitsFor(await userOrRedirect()));
  } catch (e) {
    return friendly(e);
  }
  revalidatePath("/app/project/plan");
  return { ok: "План оновлено за коментарями" };
}

export async function editTextAction(_: ActionState, form: FormData): Promise<ActionState> {
  const p = await projectOrRedirect();
  if (!p.draft) return { error: "Немає чернетки." };
  const id = String(form.get("field"));
  if (!(AI_FIELD_IDS as readonly string[]).includes(id)) return { error: "Невідоме поле." };
  const text = String(form.get("text") ?? "").slice(0, 8000).trim();
  await updateProject(p.id, { draft: { ...p.draft, texts: { ...p.draft.texts, [id]: text }, updatedAt: new Date().toISOString() } });
  revalidatePath("/app/project/plan");
  return { ok: "Збережено" };
}

// ---------- "Перевірити мій": upload an existing plan ----------

export async function importPlanAction(_: ActionState, form: FormData): Promise<ActionState> {
  const u = await userOrRedirect();
  const f = form.get("file");
  if (!(f instanceof File) || f.size === 0) return { error: "Оберіть файл бізнес-плану (.xlsx)." };
  if (!/\.xlsx$/i.test(f.name)) return { error: "Потрібен файл Excel у форматі .xlsx (офіційний шаблон бізнес-плану)." };
  if (f.size > MAX_FILE_BYTES) return { error: "Файл більший за 4 МБ." };
  try {
    await importPlan(u, await f.arrayBuffer());
  } catch (e) {
    return friendly(e);
  }
  redirect("/app/project/plan");
}
