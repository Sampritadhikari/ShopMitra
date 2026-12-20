import crypto from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { hashSecret, hashPassword, timingSafeEqualStr, verifyPassword } from "./security";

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

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.PAYMENT_HMAC_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    "shopmitra-prod-session-hmac-2026-v1"
  );
}

interface SignedSessionPayload {
  id: number;
  name: string;
  phone: string | null;
  email: string | null;
  role: "customer" | "admin" | "delivery";
  mitra_coins: number;
  is_crown_member: number;
  jti: string;
  exp: number;
}

function signPayload(data: object): string {
  const b64 = Buffer.from(JSON.stringify(data), "utf-8").toString("base64url");
  const sig = crypto.createHmac("sha256", getSessionSecret()).update(b64).digest("hex");
  return `${b64}.${sig}`;
}

function verifySignedPayload<T>(token: string): T | null {
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;
  const b64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!b64 || !sig) return null;
  const expectedSig = crypto.createHmac("sha256", getSessionSecret()).update(b64).digest("hex");
  if (!timingSafeEqualStr(expectedSig, sig)) return null;
  try {
    return JSON.parse(Buffer.from(b64, "base64url").toString("utf-8")) as T;
  } catch {
    return null;
  }
}

export function createOtpChallengeToken(identifier: string, otp: string): string {
  const salt = crypto.randomBytes(8).toString("hex");
  const otpHash = hashSecret(`${identifier}|${salt}|${otp}`);
  return signPayload({
    identifier,
    salt,
    otpHash,
    exp: Date.now() + 10 * 60 * 1000,
  });
}

export function verifyOtpChallengeToken(token: string, identifier: string, otp: string): boolean {
  if (!token) return false;
  const payload = verifySignedPayload<{
    identifier: string;
    salt: string;
    otpHash: string;
    exp: number;
  }>(token);
  if (!payload || payload.exp < Date.now() || payload.identifier !== identifier) {
    return false;
  }
  const candidateHash = hashSecret(`${identifier}|${payload.salt}|${otp}`);
  return timingSafeEqualStr(candidateHash, payload.otpHash);
}

export function createAddressProofToken(userId: number, addressId: number, addr: Record<string, unknown>): string {
  return signPayload({
    t: "addr",
    userId,
    addressId,
    addr,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
}

export function verifyAddressProofToken(
  token: string,
  userId: number,
  addressId: number
): Record<string, unknown> | null {
  const payload = verifySignedPayload<{
    t: string;
    userId: number;
    addressId: number;
    addr: Record<string, unknown>;
    exp: number;
  }>(token);
  if (
    !payload ||
    payload.t !== "addr" ||
    payload.exp < Date.now() ||
    payload.userId !== userId ||
    payload.addressId !== addressId
  ) {
    return null;
  }
  return payload.addr;
}

export async function getSessionUser(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const rawToken = cookieStore.get(SESSION_COOKIE)?.value;
  if (!rawToken || rawToken.length < 32) return null;

  const db = getDb();

  // 1. Stateless HMAC-signed session token (survives across Vercel serverless instances)
  if (rawToken.includes(".")) {
    const payload = verifySignedPayload<SignedSessionPayload>(rawToken);
    if (!payload || !payload.id || payload.exp < Date.now()) {
      return null;
    }

    let dbUser = db
      .prepare("SELECT id, name, phone, email, role, mitra_coins, is_crown_member FROM users WHERE id = ?")
      .get(payload.id) as AuthUser | undefined;

    if (!dbUser) {
      // Ensure OTP-created user exists in this serverless container's SQLite for FK consistency
      try {
        db.prepare(
          `INSERT OR IGNORE INTO users (id, name, phone, email, password_hash, role, mitra_coins, is_crown_member)
           VALUES (?, ?, ?, ?, '', ?, ?, ?)`
        ).run(
          payload.id,
          payload.name,
          payload.phone,
          payload.email,
          payload.role || "customer",
          payload.mitra_coins ?? 250,
          payload.is_crown_member ?? 1
        );
        dbUser = db
          .prepare("SELECT id, name, phone, email, role, mitra_coins, is_crown_member FROM users WHERE id = ?")
          .get(payload.id) as AuthUser | undefined;
      } catch {
        /* ignore conflict */
      }
    }

    if (dbUser) {
      return { ...dbUser };
    }
    return {
      id: payload.id,
      name: payload.name,
      phone: payload.phone,
      email: payload.email,
      role: payload.role,
      mitra_coins: payload.mitra_coins,
      is_crown_member: payload.is_crown_member,
    };
  }

  // 2. Fallback: legacy opaque DB session token
  const tokenDigest = hashSecret(rawToken);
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

export function createUserSession(
  userOrId: AuthUser | number
): { token: string; expiresAt: string } {
  const db = getDb();
  let userObj: AuthUser | undefined;

  if (typeof userOrId === "number") {
    const row = db
      .prepare("SELECT id, name, phone, email, role, mitra_coins, is_crown_member FROM users WHERE id = ?")
      .get(userOrId) as AuthUser | undefined;
    userObj = row ? { ...row } : undefined;
  } else {
    userObj = userOrId;
  }

  const expiresMs = Date.now() + 14 * 24 * 60 * 60 * 1000;
  const expiresAt = new Date(expiresMs).toISOString().replace("T", " ").slice(0, 19);
  const jti = crypto.randomBytes(16).toString("hex");

  const token = userObj
    ? signPayload({
        id: userObj.id,
        name: userObj.name,
        phone: userObj.phone,
        email: userObj.email,
        role: userObj.role,
        mitra_coins: userObj.mitra_coins,
        is_crown_member: userObj.is_crown_member,
        jti,
        exp: expiresMs,
      })
    : crypto.randomBytes(32).toString("hex");

  try {
    db.prepare("DELETE FROM sessions WHERE datetime(expires_at) <= datetime('now')").run();
    db.prepare(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)`).run(
      hashSecret(token),
      typeof userOrId === "number" ? userOrId : userOrId.id,
      expiresAt
    );
  } catch {
    /* non-blocking on readonly/transient DB */
  }
  return { token, expiresAt };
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
