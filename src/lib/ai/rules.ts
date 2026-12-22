import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "../db";

const KEY = "ai_rules";
export const AI_RULES_MAX = 20000;

/** Extra rules the admin keeps on the admin page, such as common rejection reasons. */
export async function getAiRules(): Promise<{ text: string; updatedAt: Date | null }> {
  const d = await db();
  const [row] = await d.select().from(schema.settings).where(eq(schema.settings.key, KEY));
  return { text: row?.value ?? "", updatedAt: row?.updatedAt ?? null };
}

export async function saveAiRules(text: string) {
  const d = await db();
  const value = text.slice(0, AI_RULES_MAX);
  await d
    .insert(schema.settings)
    .values({ key: KEY, value, updatedAt: new Date() })
    .onConflictDoUpdate({ target: schema.settings.key, set: { value, updatedAt: new Date() } });
}

export function aiRulesBlock(text: string): string {
  return `## Додаткові правила від команди застосунку
Це досвід команди: типові причини відмов і на що звертати увагу. Обов’язково враховуй їх, коли ставиш питання, пишеш, перевіряєш і доопрацьовуєш план. Під час перевірки повідомляй про кожне порушення цих правил.

${text.trim()}`;
}
