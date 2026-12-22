import { boolean, doublePrecision, integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { Draft, ProjectSetup } from "../plan/types";

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  isAdmin: boolean("is_admin").notNull().default(false),
  /** The project the user works on now (one account can have several). */
  currentProjectId: uuid("current_project_id"),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 of the cookie token
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export interface InterviewRound {
  questions: { id: string; text: string; hint?: string }[];
  missing: { topic: string; why: string }[];
  readiness: number;
  comment: string;
  createdAt: string;
}

export const projects = pgTable("projects", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  setup: jsonb("setup").$type<ProjectSetup>().notNull(),
  answers: jsonb("answers").$type<Record<string, string>>().notNull().default({}),
  rounds: jsonb("rounds").$type<InterviewRound[]>().notNull().default([]),
  draft: jsonb("draft").$type<Draft | null>(),
  draftsMade: integer("drafts_made").notNull().default(0),
  revisionsUsed: integer("revisions_used").notNull().default(0),
  demoId: text("demo_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const files = pgTable("files", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  mime: text("mime").notNull(),
  size: integer("size").notNull(),
  dataBase64: text("data_base64").notNull(),
  extractedText: text("extracted_text"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const comments = pgTable("comments", {
  id: uuid("id").primaryKey().defaultRandom(),
  projectId: uuid("project_id").notNull().references(() => projects.id, { onDelete: "cascade" }),
  /** field id on "Бізнес план", "investments", or "pnl:<row>" / "pnl:<row>:<month>" */
  target: text("target").notNull(),
  text: text("text").notNull(),
  status: text("status").$type<"open" | "done">().notNull().default("open"),
  reply: text("reply"),
  /** Set when the comment was made on an item of the plan check ("Результат перевірки"). */
  issue: text("issue"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const aiUsage = pgTable("ai_usage", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id"),
  projectId: uuid("project_id"),
  step: text("step").notNull(),
  model: text("model").notNull(),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  cacheReadTokens: integer("cache_read_tokens").notNull().default(0),
  cacheWriteTokens: integer("cache_write_tokens").notNull().default(0),
  costUsd: doublePrecision("cost_usd").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type User = typeof users.$inferSelect;
/** Small app-wide settings edited on the admin page, such as the extra rules for the AI. */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Project = typeof projects.$inferSelect;
export type ProjectFile = typeof files.$inferSelect;
export type Comment = typeof comments.$inferSelect;
