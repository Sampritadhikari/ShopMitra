import crypto from "node:crypto";
import type { NextRequest } from "next/server";
import { getDb } from "./db";

// ---------------------------------------------------------------------------
// 1. Cryptographic Password Hashing (Per-user Random Salt + scrypt)
// ---------------------------------------------------------------------------
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !password) return false;
  if (stored.startsWith("scrypt$")) {
    const parts = stored.split("$");
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  return false;
}

// ---------------------------------------------------------------------------
// 2. Cryptographic Token / OTP Digests & Timing-Safe Equality
// ---------------------------------------------------------------------------
export function hashSecret(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

// ---------------------------------------------------------------------------
// 3. Sliding-Window In-Memory Rate Limiter
// ---------------------------------------------------------------------------
declare global {
  var __shopmitraRateBuckets: Map<string, { count: number; resetAt: number }> | undefined;
}

const rateBuckets =
  globalThis.__shopmitraRateBuckets ?? (globalThis.__shopmitraRateBuckets = new Map());

export function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "127.0.0.1";
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  // Periodic pruning if map grows
  if (rateBuckets.size > 5000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

// ---------------------------------------------------------------------------
// 4. CSRF / Same-Origin Request Guard
// ---------------------------------------------------------------------------
export function assertSameOrigin(req: NextRequest): boolean {
  const fetchSite = req.headers.get("sec-fetch-site");
  if (fetchSite && fetchSite === "cross-site") {
    return false;
  }
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

export function isHttpsRequest(req: NextRequest): boolean {
  const proto = req.headers.get("x-forwarded-proto") || req.nextUrl.protocol;
  return proto.replace(":", "") === "https";
}

// ---------------------------------------------------------------------------
// 5. Input Sanitization & Security Audit Logging
// ---------------------------------------------------------------------------
export function sanitizeText(val: unknown, maxLen = 500): string {
  return String(val ?? "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .slice(0, maxLen);
}

export function logSecurityAudit(
  action: string,
  actorId: number | null,
  target: string,
  ip: string,
  details = ""
): void {
  try {
    const db = getDb();
    db.prepare(
      "INSERT INTO audit_logs (action, actor_id, target, ip, details) VALUES (?, ?, ?, ?, ?)"
    ).run(action, actorId, target.slice(0, 120), ip.slice(0, 64), details.slice(0, 400));
  } catch {
    /* non-blocking audit log */
  }
}
