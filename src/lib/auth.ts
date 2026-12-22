import "server-only";
import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt } from "drizzle-orm";
import { db, schema } from "./db";

const COOKIE = "gp_session";
const DAYS = 30;

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createUser(email: string, password: string) {
  const d = await db();
  const passwordHash = await bcrypt.hash(password, 10);
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const [u] = await d
    .insert(schema.users)
    .values({ email, passwordHash, consentAt: new Date(), isAdmin: admins.includes(email) })
    .returning();
  return u;
}

export async function verifyUser(email: string, password: string) {
  const d = await db();
  const [u] = await d.select().from(schema.users).where(eq(schema.users.email, email));
  if (!u) return null;
  return (await bcrypt.compare(password, u.passwordHash)) ? u : null;
}

export async function startSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + DAYS * 86400_000);
  const d = await db();
  await d.insert(schema.sessions).values({ id: hash(token), userId, expiresAt });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    const d = await db();
    await d.delete(schema.sessions).where(eq(schema.sessions.id, hash(token)));
  }
  jar.delete(COOKIE);
}

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const d = await db();
  const rows = await d
    .select({ user: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(eq(schema.sessions.id, hash(token)), gt(schema.sessions.expiresAt, new Date())));
  return rows[0]?.user ?? null;
}

export async function requireUser() {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}

export function isAdmin(u: { email: string; isAdmin: boolean }) {
  const admins = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return u.isAdmin || admins.includes(u.email.toLowerCase());
}

/** Where to go after login or registration. Only known in-app pages, never an outside address. */
export function safeNext(v: unknown): string {
  return v === "/app/check" ? "/app/check" : "/app";
}
