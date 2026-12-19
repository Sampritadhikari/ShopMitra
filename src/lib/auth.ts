import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { hashSecret, hashPassword, verifyPassword } from "./security";

export const SESSION_COOKIE = "shopmitra_session";
export const GUEST_CART_COOKIE = "shopmitra_guest";

export { hashPassword, verifyPassword };

export interface AuthUser {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  role: "customer" | "admin" | "delivery";
  mitra_coins: number;
  is_crown_member: number;
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (!rawToken || rawToken.length < 32) return null;

  const tokenDigest = hashSecret(rawToken);
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.name, u.phone, u.email, u.role, u.mitra_coins, u.is_crown_member
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ? AND datetime(s.expires_at) > datetime('now')`
    )
    .get(tokenDigest) as AuthUser | undefined;

  return row ? { ...row } : null;
}

export function createUserSession(userId: number): { token: string; expiresAt: string } {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenDigest = hashSecret(rawToken);
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000)
    .toISOString()
    .replace("T", " ")
    .slice(0, 19);

  // Prune expired sessions for hygiene
  db.prepare("DELETE FROM sessions WHERE datetime(expires_at) <= datetime('now')").run();
  db.prepare(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)`).run(
    tokenDigest,
    userId,
    expiresAt
  );
  return { token: rawToken, expiresAt };
}

export function revokeSessionToken(rawToken: string): void {
  const db = getDb();
  db.prepare("DELETE FROM sessions WHERE token = ?").run(hashSecret(rawToken));
}

export async function getOrCreateGuestKey(): Promise<string> {
  const cookieStore = await cookies();
  const existing = cookieStore.get(GUEST_CART_COOKIE)?.value;
  if (existing) return existing;
  return `guest_${crypto.randomUUID()}`;
}
