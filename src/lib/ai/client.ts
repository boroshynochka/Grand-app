import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { ParsedBetaMessage } from "@anthropic-ai/sdk/lib/beta-parser";
import type { z } from "zod";
import { gte, sql } from "drizzle-orm";
import { db, schema } from "../db";
import { aiRulesBlock, getAiRules } from "./rules";

export const MODELS = {
  writer: process.env.AI_MODEL_WRITER ?? "claude-sonnet-5-6",
  small: process.env.AI_MODEL_SMALL ?? "claude-haiku-5-5",
};

/** USD per million tokens: input, output, cache read, cache write (5 min). */
const PRICES: Record<string, [number, number, number, number]> = {
  "claude-opus-5-5": [4, 20, 0.2, 5],
  "claude-haiku-5-5": [0.1, 0.5, 0.01, 0.125],
  "claude-opus-4-8": [5, 25, 0.5, 6.25],
  "claude-sonnet-5-5": [2, 10, 0.1, 2.5],
  "claude-sonnet-5-6": [2, 10, 0.1, 2.5],
  "claude-opus-5-6": [4, 20, 0.2, 5],
};

export class AiError extends Error {
  constructor(public userMessage: string, detail?: string) {
    super(detail ?? userMessage);
  }
}

export function aiEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export function monthlyCapUsd() {
  return Number(process.env.AI_MONTHLY_CAP_USD ?? "50");
}

export async function spentThisMonthUsd(): Promise<number> {
  const d = await db();
  const start = new Date();
  start.setUTCDate(1);
  start.setUTCHours(0, 0, 0, 0);
  const [row] = await d
    .select({ total: sql<number>`coalesce(sum(${schema.aiUsage.costUsd}), 0)` })
    .from(schema.aiUsage)
    .where(gte(schema.aiUsage.createdAt, start));
  return Number(row?.total ?? 0);
}

let client: Anthropic | null = null;
function anthropic() {
  if (!client) client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2, timeout: 10 * 60 * 1000 });
  return client;
}

export type ContentBlock = Anthropic.Beta.BetaContentBlockParam;

export interface CallOptions<S extends z.ZodType> {
  step: string;
  schema: S;
  system: string;
  content: ContentBlock[];
  effort?: "low" | "medium" | "high";
  maxTokens?: number;
  model?: string;
  userId: string;
  projectId: string;
}

/** One structured call to Claude, with the monthly spending cap and usage logging. */
export async function callStructured<S extends z.ZodType>(o: CallOptions<S>): Promise<z.infer<S>> {
  const spent = await spentThisMonthUsd();
  if (spent >= monthlyCapUsd()) {
    throw new AiError("Ліміт безкоштовного використання ШІ на цей місяць вичерпано. Спробуйте на початку наступного місяця.", `cap reached: ${spent}`);
  }
  const model = o.model ?? MODELS.writer;
  const rules = (await getAiRules()).text.trim();
  const system: Anthropic.Beta.BetaTextBlockParam[] = [{ type: "text", text: o.system, cache_control: { type: "ephemeral" } }];
  if (rules) system.push({ type: "text", text: aiRulesBlock(rules), cache_control: { type: "ephemeral" } });
  let final: ParsedBetaMessage<z.infer<S>>;
  try {
    const stream = anthropic().beta.messages.stream({
      model,
      max_tokens: o.maxTokens ?? 32000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: { effort: o.effort ?? "medium", format: betaZodOutputFormat(o.schema) },
      system,
      messages: [{ role: "user", content: o.content }],
    });
    final = await stream.finalMessage();
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw new AiError("Сервіс ШІ зараз перевантажений. Спробуйте за кілька хвилин.", String(e));
    if (e instanceof Anthropic.APIConnectionError) throw new AiError("Немає з’єднання із сервісом ШІ. Спробуйте ще раз.", String(e));
    if (e instanceof Anthropic.APIError) throw new AiError("Сервіс ШІ повернув помилку. Спробуйте ще раз.", String(e));
    throw e;
  }

  await logUsage(o, final.model ?? model, final.usage);

  if (final.stop_reason === "refusal") throw new AiError("ШІ не зміг опрацювати цей запит. Перевірте відповіді та спробуйте ще раз.", "refusal");
  if (final.stop_reason === "max_tokens") throw new AiError("Відповідь ШІ вийшла задовгою. Спробуйте ще раз.", "max_tokens");
  const parsed = final.parsed_output;
  if (!parsed) throw new AiError("ШІ повернув відповідь у неправильному форматі. Спробуйте ще раз.", "parse failed");
  return parsed as z.infer<S>;
}

async function logUsage(o: CallOptions<z.ZodType>, model: string, u: Anthropic.Beta.BetaUsage) {
  const p = PRICES[model] ?? PRICES["claude-opus-5-5"];
  const input = u.input_tokens ?? 0;
  const output = u.output_tokens ?? 0;
  const cacheRead = u.cache_read_input_tokens ?? 0;
  const cacheWrite = u.cache_creation_input_tokens ?? 0;
  const cost = (input * p[0] + output * p[1] + cacheRead * p[2] + cacheWrite * p[3]) / 1_000_000;
  const d = await db();
  await d.insert(schema.aiUsage).values({
    userId: o.userId,
    projectId: o.projectId,
    step: o.step,
    model,
    inputTokens: input,
    outputTokens: output,
    cacheReadTokens: cacheRead,
    cacheWriteTokens: cacheWrite,
    costUsd: cost,
  });
}
