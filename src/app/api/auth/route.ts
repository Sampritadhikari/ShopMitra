import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import {
  createUserSession,
  getSessionUser,
  GUEST_CART_COOKIE,
  revokeSessionToken,
  SESSION_COOKIE,
  verifyPassword,
} from "@/lib/auth";
import {
  assertSameOrigin,
  checkRateLimit,
  getClientIp,
  hashSecret,
  isHttpsRequest,
  logSecurityAudit,
  sanitizeText,
  timingSafeEqualStr,
} from "@/lib/security";

function mergeGuestCart(userId: number, guestKey: string | undefined) {
  if (!guestKey) return;
  const db = getDb();
  const guestRows = db
    .prepare("SELECT * FROM cart_items WHERE session_key = ? AND user_id IS NULL")
    .all(guestKey) as Array<{ id: number; product_id: number; variant: string; quantity: number }>;

  for (const row of guestRows) {
    const existing = db
      .prepare("SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ? AND variant = ?")
      .get(userId, row.product_id, row.variant) as { id: number; quantity: number } | undefined;
    if (existing) {
      db.prepare("UPDATE cart_items SET quantity = ? WHERE id = ?").run(
        Math.min(10, existing.quantity + row.quantity),
        existing.id
      );
      db.prepare("DELETE FROM cart_items WHERE id = ?").run(row.id);
    } else {
      db.prepare("UPDATE cart_items SET user_id = ?, session_key = ? WHERE id = ?").run(
        userId,
        `user_${userId}`,
        row.id
      );
    }
  }
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, addresses: [], wishlistIds: [] });
  }
  const db = getDb();
  const addresses = db
    .prepare("SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC")
    .all(user.id);
  const wishlistRows = db
    .prepare("SELECT product_id FROM wishlist WHERE user_id = ?")
    .all(user.id) as { product_id: number }[];
  return NextResponse.json({
    user,
    addresses,
    wishlistIds: wishlistRows.map((w) => w.product_id),
  });
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }

  const ip = getClientIp(req);
  const body = await req.json();
  const action = String(body.action || "");
  const db = getDb();
  const cookieStore = await cookies();
  const guestKey = cookieStore.get(GUEST_CART_COOKIE)?.value;
  const secureCookie = isHttpsRequest(req);

  if (action === "logout") {
    const token = cookieStore.get(SESSION_COOKIE)?.value;
    if (token) {
      revokeSessionToken(token);
    }
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION_COOKIE);
    return res;
  }

  if (action === "send_otp") {
    const identifier = sanitizeText(body.identifier, 120).toLowerCase();
    const cleanPhone = identifier.replace(/^\+91/, "");
    const validPhone = /^\d{10}$/.test(cleanPhone);
    const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);
    if (!validPhone && !validEmail) {
      return NextResponse.json(
        { error: "Enter a valid 10-digit Indian Mobile Number or Email" },
        { status: 400 }
      );
    }

    const rl = checkRateLimit(`send_otp:${ip}:${identifier}`, 6, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many OTP requests. Retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const otpHash = hashSecret(otp);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000)
      .toISOString()
      .replace("T", " ")
      .slice(0, 19);

    // Invalidate older unverified challenges for same identifier
    db.prepare("UPDATE otp_challenges SET verified = 1 WHERE identifier = ? AND verified = 0").run(
      identifier
    );
    db.prepare(
      "INSERT INTO otp_challenges (identifier, otp_code, attempts, expires_at) VALUES (?, ?, 0, ?)"
    ).run(identifier, otpHash, expiresAt);

    const existingUser = db
      .prepare("SELECT id, name FROM users WHERE phone = ? OR email = ?")
      .get(cleanPhone, identifier) as { id: number; name: string } | undefined;

    logSecurityAudit("OTP_REQUESTED", existingUser?.id ?? null, identifier, ip);

    const strictProd = process.env.SHOPMITRA_STRICT_PROD === "1";
    return NextResponse.json({
      ok: true,
      isNewUser: !existingUser,
      ...(strictProd ? {} : { demoOtp: otp }),
      message: `OTP sent to ${identifier}`,
    });
  }

  if (action === "verify_otp") {
    const identifier = sanitizeText(body.identifier, 120).toLowerCase();
    const otp = sanitizeText(body.otp, 10);
    const name = sanitizeText(body.name, 80);

    const rl = checkRateLimit(`verify_otp:${ip}:${identifier}`, 12, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many verification attempts. Try again in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const challenge = db
      .prepare(
        "SELECT * FROM otp_challenges WHERE identifier = ? AND verified = 0 AND datetime(expires_at) > datetime('now') ORDER BY id DESC LIMIT 1"
      )
      .get(identifier) as { id: number; otp_code: string; attempts: number } | undefined;

    if (!challenge) {
      return NextResponse.json({ error: "OTP expired or not found. Request a new OTP." }, { status: 400 });
    }

    if (challenge.attempts >= 5) {
      db.prepare("UPDATE otp_challenges SET verified = 1 WHERE id = ?").run(challenge.id);
      logSecurityAudit("OTP_LOCKOUT", null, identifier, ip, "Max 5 wrong attempts exceeded");
      return NextResponse.json(
        { error: "Maximum OTP attempts exceeded. Please request a fresh OTP." },
        { status: 429 }
      );
    }

    const submittedHash = hashSecret(otp);
    if (!timingSafeEqualStr(submittedHash, challenge.otp_code)) {
      db.prepare("UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?").run(challenge.id);
      return NextResponse.json({ error: "Invalid OTP. Please check and try again." }, { status: 400 });
    }

    db.prepare("UPDATE otp_challenges SET verified = 1 WHERE id = ?").run(challenge.id);

    const cleanPhone = /^\d{10}$/.test(identifier.replace(/^\+91/, ""))
      ? identifier.replace(/^\+91/, "")
      : null;
    const cleanEmail = identifier.includes("@") ? identifier : null;

    let user = db
      .prepare(
        "SELECT id, name, phone, email, role, mitra_coins, is_crown_member FROM users WHERE phone = ? OR email = ?"
      )
      .get(cleanPhone || "__none__", cleanEmail || "__none__") as
      | {
          id: number;
          name: string;
          phone: string | null;
          email: string | null;
          role: string;
          mitra_coins: number;
          is_crown_member: number;
        }
      | undefined;

    if (!user) {
      const displayName =
        name || (cleanEmail ? cleanEmail.split("@")[0] : `Shopper ${cleanPhone?.slice(-4)}`);
      const ins = db
        .prepare(
          "INSERT INTO users (name, phone, email, password_hash, role, mitra_coins, is_crown_member) VALUES (?, ?, ?, '', 'customer', 250, 1)"
        )
        .run(displayName, cleanPhone, cleanEmail);
      user = db
        .prepare(
          "SELECT id, name, phone, email, role, mitra_coins, is_crown_member FROM users WHERE id = ?"
        )
        .get(Number(ins.lastInsertRowid)) as typeof user;
    }

    mergeGuestCart(user!.id, guestKey);
    const { token } = createUserSession(user!.id);
    logSecurityAudit("LOGIN_OTP_SUCCESS", user!.id, identifier, ip);

    const res = NextResponse.json({ ok: true, user });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookie,
      path: "/",
      maxAge: 14 * 24 * 60 * 60,
    });
    return res;
  }

  if (action === "password_login") {
    const identifier = sanitizeText(body.identifier, 120).toLowerCase();
    const password = String(body.password || "");

    const rl = checkRateLimit(`pwd_login:${ip}:${identifier}`, 10, 5 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many login attempts. Retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    const user = db
      .prepare(
        "SELECT id, name, phone, email, password_hash, role, mitra_coins, is_crown_member FROM users WHERE lower(email) = ? OR phone = ?"
      )
      .get(identifier, identifier.replace(/^\+91/, "")) as
      | {
          id: number;
          name: string;
          phone: string | null;
          email: string | null;
          password_hash: string;
          role: string;
          mitra_coins: number;
          is_crown_member: number;
        }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      logSecurityAudit("LOGIN_PASSWORD_FAILED", user?.id ?? null, identifier, ip);
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    mergeGuestCart(user.id, guestKey);
    const { token } = createUserSession(user.id);
    logSecurityAudit("LOGIN_PASSWORD_SUCCESS", user.id, user.role, ip);

    const safeUser = {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role,
      mitra_coins: user.mitra_coins,
      is_crown_member: user.is_crown_member,
    };

    const res = NextResponse.json({ ok: true, user: safeUser });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookie,
      path: "/",
      maxAge: 14 * 24 * 60 * 60,
    });
    return res;
  }

  return NextResponse.json({ error: "Unsupported auth action" }, { status: 400 });
}
