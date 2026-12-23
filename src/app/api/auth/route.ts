import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import {
  createAddressProofToken,
  createOtpChallengeToken,
  createUserSession,
  getSessionUser,
  GUEST_CART_COOKIE,
  hashPassword,
  revokeSessionToken,
  SESSION_COOKIE,
  verifyOtpChallengeToken,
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

function normalizeIdentifier(raw: unknown): { identifier: string; cleanPhone: string | null; cleanEmail: string | null } {
  const s = sanitizeText(raw, 120).toLowerCase();
  if (s.includes("@")) {
    return {
      identifier: s,
      cleanPhone: null,
      cleanEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : null,
    };
  }
  let digits = s.replace(/[\s\-()]/g, "");
  if (digits.startsWith("+91")) digits = digits.slice(3);
  else if (digits.startsWith("91") && digits.length === 12) digits = digits.slice(2);
  else if (digits.startsWith("0") && digits.length === 11) digits = digits.slice(1);
  if (/^\d{10}$/.test(digits)) {
    return { identifier: digits, cleanPhone: digits, cleanEmail: null };
  }
  return { identifier: s, cleanPhone: null, cleanEmail: null };
}

function getUserAuthState(userId: number) {
  const db = getDb();
  const addresses = db
    .prepare("SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC")
    .all(userId)
    .map((r) => {
      const plain = { ...(r as Record<string, unknown>) };
      return {
        ...plain,
        address_proof: createAddressProofToken(userId, Number(plain.id), plain),
      };
    });
  const wishlistRows = db
    .prepare("SELECT product_id FROM wishlist WHERE user_id = ?")
    .all(userId) as { product_id: number }[];
  return {
    addresses,
    wishlistIds: wishlistRows.map((w) => w.product_id),
  };
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, addresses: [], wishlistIds: [] });
  }
  const { addresses, wishlistIds } = getUserAuthState(user.id);
  return NextResponse.json({
    user,
    addresses,
    wishlistIds,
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
    const { identifier, cleanPhone, cleanEmail } = normalizeIdentifier(body.identifier);
    if (!cleanPhone && !cleanEmail) {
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

    db.prepare("UPDATE otp_challenges SET verified = 1 WHERE identifier = ? AND verified = 0").run(
      identifier
    );
    db.prepare(
      "INSERT INTO otp_challenges (identifier, otp_code, attempts, expires_at) VALUES (?, ?, 0, ?)"
    ).run(identifier, otpHash, expiresAt);

    const existingUser = db
      .prepare("SELECT id, name FROM users WHERE phone = ? OR email = ?")
      .get(cleanPhone || "__none__", cleanEmail || "__none__") as { id: number; name: string } | undefined;

    logSecurityAudit("OTP_REQUESTED", existingUser?.id ?? null, identifier, ip);

    const otpChallengeToken = createOtpChallengeToken(identifier, otp);
    const strictProd = process.env.SHOPMITRA_STRICT_PROD === "1";
    return NextResponse.json({
      ok: true,
      normalizedIdentifier: identifier,
      otpChallengeToken,
      isNewUser: !existingUser,
      ...(strictProd ? {} : { demoOtp: otp }),
      message: `OTP sent to ${identifier}`,
    });
  }

  if (action === "verify_otp") {
    const { identifier, cleanPhone, cleanEmail } = normalizeIdentifier(body.identifier);
    const otp = sanitizeText(body.otp, 10).replace(/\D/g, "");
    const name = sanitizeText(body.name, 80);
    const otpChallengeToken = sanitizeText(body.otpChallengeToken, 1024);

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

    const tokenVerified = otpChallengeToken ? verifyOtpChallengeToken(otpChallengeToken, identifier, otp) : false;

    if (!challenge && !tokenVerified) {
      if (otpChallengeToken) {
        return NextResponse.json({ error: "Invalid or expired OTP. Please request a fresh OTP." }, { status: 400 });
      }
      return NextResponse.json({ error: "OTP expired or not found. Request a new OTP." }, { status: 400 });
    }

    if (challenge) {
      if (challenge.attempts >= 5) {
        db.prepare("UPDATE otp_challenges SET verified = 1 WHERE id = ?").run(challenge.id);
        logSecurityAudit("OTP_LOCKOUT", null, identifier, ip, "Max 5 wrong attempts exceeded");
        return NextResponse.json(
          { error: "Maximum OTP attempts exceeded. Please request a fresh OTP." },
          { status: 429 }
        );
      }

      const submittedHash = hashSecret(otp);
      if (!timingSafeEqualStr(submittedHash, challenge.otp_code) && !tokenVerified) {
        db.prepare("UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = ?").run(challenge.id);
        return NextResponse.json({ error: "Invalid OTP. Please check and try again." }, { status: 400 });
      }
      db.prepare("UPDATE otp_challenges SET verified = 1 WHERE id = ?").run(challenge.id);
    }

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
          role: "customer" | "admin" | "delivery";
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

    const plainUser = { ...user! };
    mergeGuestCart(plainUser.id, guestKey);
    const { token } = createUserSession(plainUser);
    const { addresses, wishlistIds } = getUserAuthState(plainUser.id);
    logSecurityAudit("LOGIN_OTP_SUCCESS", plainUser.id, identifier, ip);

    const res = NextResponse.json({ ok: true, user: plainUser, addresses, wishlistIds });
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
    const { identifier, cleanPhone } = normalizeIdentifier(body.identifier);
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
      .get(identifier, cleanPhone || identifier) as
      | {
          id: number;
          name: string;
          phone: string | null;
          email: string | null;
          password_hash: string;
          role: "customer" | "admin" | "delivery";
          mitra_coins: number;
          is_crown_member: number;
        }
      | undefined;

    if (!user || !verifyPassword(password, user.password_hash)) {
      logSecurityAudit("LOGIN_PASSWORD_FAILED", user?.id ?? null, identifier, ip);
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const safeUser = {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role,
      mitra_coins: user.mitra_coins,
      is_crown_member: user.is_crown_member,
    };

    mergeGuestCart(safeUser.id, guestKey);
    const { token } = createUserSession(safeUser);
    const { addresses, wishlistIds } = getUserAuthState(safeUser.id);
    logSecurityAudit("LOGIN_PASSWORD_SUCCESS", safeUser.id, safeUser.role, ip);

    const res = NextResponse.json({ ok: true, user: safeUser, addresses, wishlistIds });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: secureCookie,
      path: "/",
      maxAge: 14 * 24 * 60 * 60,
    });
    return res;
  }

  if (action === "signup") {
    const fullName = sanitizeText(body.name, 80);
    const { cleanEmail } = normalizeIdentifier(body.email);
    const { cleanPhone } = normalizeIdentifier(body.phone);
    const password = String(body.password || "");

    const rl = checkRateLimit(`signup:${ip}`, 10, 10 * 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `Too many signup attempts. Retry in ${rl.retryAfterSec}s.` },
        { status: 429 }
      );
    }

    if (fullName.length < 2) {
      return NextResponse.json({ error: "Please enter your full name." }, { status: 400 });
    }
    if (!cleanEmail) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }
    if (!cleanPhone) {
      return NextResponse.json({ error: "Please enter a valid 10-digit Indian mobile number." }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: "Password must be at least 6 characters." }, { status: 400 });
    }

    const existing = db
      .prepare("SELECT id FROM users WHERE lower(email) = ? OR phone = ?")
      .get(cleanEmail, cleanPhone) as { id: number } | undefined;
    if (existing) {
      return NextResponse.json(
        { error: "An account with this email or mobile number already exists. Please sign in." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);
    const ins = db
      .prepare(
        "INSERT INTO users (name, phone, email, password_hash, role, mitra_coins, is_crown_member) VALUES (?, ?, ?, ?, 'customer', 250, 1)"
      )
      .run(fullName, cleanPhone, cleanEmail, passwordHash);

    const safeUser = db
      .prepare("SELECT id, name, phone, email, role, mitra_coins, is_crown_member FROM users WHERE id = ?")
      .get(Number(ins.lastInsertRowid)) as {
      id: number;
      name: string;
      phone: string | null;
      email: string | null;
      role: "customer" | "admin" | "delivery";
      mitra_coins: number;
      is_crown_member: number;
    };

    mergeGuestCart(safeUser.id, guestKey);
    const { token } = createUserSession(safeUser);
    const { addresses, wishlistIds } = getUserAuthState(safeUser.id);
    logSecurityAudit("SIGNUP_SUCCESS", safeUser.id, cleanEmail, ip);

    const res = NextResponse.json({ ok: true, user: safeUser, addresses, wishlistIds }, { status: 201 });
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
