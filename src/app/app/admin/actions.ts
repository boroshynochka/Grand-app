"use server";

import { lt } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { isAdmin, requireUser } from "@/lib/auth";
import { db, schema } from "@/lib/db";
import { saveAiRules } from "@/lib/ai/rules";

export async function saveAiRulesAction(form: FormData) {
  const user = await requireUser();
  if (!isAdmin(user)) return;
  await saveAiRules(String(form.get("rules") ?? ""));
  revalidatePath("/app/admin");
}

export async function cleanupInactiveAction() {
  const user = await requireUser();
  if (!isAdmin(user)) return;
  const d = await db();
  await d.delete(schema.projects).where(lt(schema.projects.updatedAt, new Date(Date.now() - 90 * 86400_000)));
  revalidatePath("/app/admin");
}
