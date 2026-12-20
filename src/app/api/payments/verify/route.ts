import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { assertSameOrigin, checkRateLimit, getClientIp, logSecurityAudit, sanitizeText } from "@/lib/security";
import {
  createPaymentVerificationProof,
  isValidCardExpiry,
  isValidUpiVpa,
  luhnCheck,
  parseAndVerifyGatewaySessionToken,
  signShopMitraPayment,
  verifyGatewaySessionToken,
  verifyRazorpaySignature,
} from "@/lib/payment";

interface PaymentTxRow {
  id: number;
  gateway_order_id: string;
  gateway_payment_id: string;
  gateway_signature: string;
  provider: string;
  user_id: number;
  amount_inr: number;
  currency: string;
  method: string;
  status: string;
  order_number: string;
  metadata_json: string;
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request rejected" }, { status: 403 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`pg:verify:${user.id}:${ip}`, 30, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many payment attempts. Please wait." }, { status: 429 });
  }

  const body = await req.json();
  const gatewayOrderId = sanitizeText(body.gatewayOrderId, 80);
  const providedPaymentId = sanitizeText(body.gatewayPaymentId, 80);
  const providedSignature = sanitizeText(body.gatewaySignature, 160);
  const sessionToken = sanitizeText(body.sessionToken, 2048);
  const details = (body.details && typeof body.details === "object" ? body.details : {}) as Record<string, unknown>;

  if (!gatewayOrderId) {
    return NextResponse.json({ error: "gatewayOrderId is required" }, { status: 400 });
  }

  const db = getDb();
  let tx = db
    .prepare("SELECT * FROM payment_transactions WHERE gateway_order_id = ? AND user_id = ?")
    .get(gatewayOrderId, user.id) as PaymentTxRow | undefined;

  if (!tx) {
    const env = parseAndVerifyGatewaySessionToken(gatewayOrderId, user.id, sessionToken);
    if (!env) {
      return NextResponse.json(
        { error: sessionToken ? "Invalid payment gateway session token" : "Payment transaction session not found" },
        { status: sessionToken ? 403 : 404 }
      );
    }
    db.prepare(
      `INSERT OR IGNORE INTO payment_transactions (gateway_order_id, provider, user_id, amount_inr, currency, method, status, metadata_json)
       VALUES (?, ?, ?, ?, 'INR', ?, 'CREATED', ?)`
    ).run(gatewayOrderId, env.provider, user.id, env.amountInr, env.method, JSON.stringify(env.metadata || {}));
    tx = db
      .prepare("SELECT * FROM payment_transactions WHERE gateway_order_id = ? AND user_id = ?")
      .get(gatewayOrderId, user.id) as PaymentTxRow | undefined;
    if (!tx) {
      return NextResponse.json({ error: "Payment transaction session not found" }, { status: 404 });
    }
  }

  if (tx.status === "CAPTURED") {
    return NextResponse.json({
      ok: true,
      verified: true,
      alreadyCaptured: true,
      provider: tx.provider,
      gatewayOrderId: tx.gateway_order_id,
      gatewayPaymentId: tx.gateway_payment_id,
      gatewaySignature: tx.gateway_signature,
      verificationProof: createPaymentVerificationProof(
        tx.gateway_order_id,
        tx.gateway_payment_id,
        user.id,
        tx.amount_inr,
        tx.method,
        tx.provider
      ),
      amountInr: tx.amount_inr,
    });
  }

  const prevMeta = (() => {
    try {
      return JSON.parse(tx.metadata_json || "{}");
    } catch {
      return {};
    }
  })() as Record<string, unknown>;

  if (tx.provider === "razorpay") {
    if (!providedPaymentId || !providedSignature || !verifyRazorpaySignature(gatewayOrderId, providedPaymentId, providedSignature)) {
      db.prepare("UPDATE payment_transactions SET status = 'FAILED', updated_at = datetime('now') WHERE id = ?").run(tx.id);
      logSecurityAudit("PAYMENT_VERIFY_FAILED", user.id, gatewayOrderId, ip, "Razorpay HMAC signature mismatch");
      return NextResponse.json({ error: "Razorpay signature verification failed" }, { status: 400 });
    }

    db.prepare(
      `UPDATE payment_transactions
       SET status = 'CAPTURED', gateway_payment_id = ?, gateway_signature = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(providedPaymentId, providedSignature, tx.id);

    logSecurityAudit("PAYMENT_CAPTURED", user.id, gatewayOrderId, ip, `provider=razorpay;paymentId=${providedPaymentId}`);
    return NextResponse.json({
      ok: true,
      verified: true,
      provider: "razorpay",
      gatewayOrderId,
      gatewayPaymentId: providedPaymentId,
      gatewaySignature: providedSignature,
      verificationProof: createPaymentVerificationProof(
        gatewayOrderId,
        providedPaymentId,
        user.id,
        tx.amount_inr,
        tx.method,
        "razorpay"
      ),
      amountInr: tx.amount_inr,
    });
  }

  // ShopMitra SecurePay Gateway verification
  if (!verifyGatewaySessionToken(gatewayOrderId, user.id, tx.amount_inr, sessionToken)) {
    logSecurityAudit("PAYMENT_TOKEN_INVALID", user.id, gatewayOrderId, ip, "Invalid SecurePay HMAC session token");
    return NextResponse.json({ error: "Invalid payment gateway session token" }, { status: 403 });
  }

  const sanitizedDetails: Record<string, string> = {};
  if (tx.method === "UPI") {
    const upiMode = sanitizeText(details.upiMode || "vpa", 20);
    if (upiMode === "qr") {
      sanitizedDetails.channel = "UPI Intent QR";
      sanitizedDetails.app = sanitizeText(details.upiApp || "BHIM / GPay / PhonePe", 40);
    } else {
      const upiId = sanitizeText(details.upiId, 80);
      if (!isValidUpiVpa(upiId)) {
        return NextResponse.json({ error: "Enter a valid UPI ID (e.g. name@okaxis or mobile@ybl)" }, { status: 400 });
      }
      sanitizedDetails.vpa = upiId;
      sanitizedDetails.channel = "UPI Collect";
    }
  } else if (tx.method === "CARD" || tx.method === "EMI") {
    const cardNum = sanitizeText(details.cardNumber, 25);
    const expiry = sanitizeText(details.expiry, 10);
    const cvv = sanitizeText(details.cvv, 6);
    if (!luhnCheck(cardNum)) {
      return NextResponse.json({ error: "Invalid card number (failed Luhn checksum validation)" }, { status: 400 });
    }
    if (!isValidCardExpiry(expiry)) {
      return NextResponse.json({ error: "Card expiry must be valid MM/YY and not expired" }, { status: 400 });
    }
    if (!/^\d{3,4}$/.test(cvv)) {
      return NextResponse.json({ error: "Enter valid 3 or 4 digit CVV" }, { status: 400 });
    }
    const cleanDigits = cardNum.replace(/\D/g, "");
    sanitizedDetails.last4 = cleanDigits.slice(-4);
    sanitizedDetails.network = cleanDigits.startsWith("4") ? "VISA" : cleanDigits.startsWith("5") ? "MASTERCARD" : "RUPAY";
    if (tx.method === "EMI") {
      sanitizedDetails.tenure = sanitizeText(details.emiTenure || "6 Months No-Cost", 32);
    }
  } else if (tx.method === "NETBANKING") {
    const bankName = sanitizeText(details.bankName, 60);
    if (bankName.length < 3) {
      return NextResponse.json({ error: "Please select a Net Banking bank" }, { status: 400 });
    }
    sanitizedDetails.bank = bankName;
  } else if (tx.method === "WALLET") {
    const walletProvider = sanitizeText(details.walletProvider || "ShopMitra Pay Balance", 60);
    sanitizedDetails.wallet = walletProvider;
  }

  const paymentId = `pay_sm_${crypto.randomBytes(6).toString("hex")}`;
  const signature = signShopMitraPayment(gatewayOrderId, paymentId);
  const mergedMeta = JSON.stringify({ ...prevMeta, ...sanitizedDetails });

  db.prepare(
    `UPDATE payment_transactions
     SET status = 'CAPTURED', gateway_payment_id = ?, gateway_signature = ?, metadata_json = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(paymentId, signature, mergedMeta, tx.id);

  logSecurityAudit("PAYMENT_CAPTURED", user.id, gatewayOrderId, ip, `provider=shopmitra_pg;method=${tx.method};paymentId=${paymentId}`);

  return NextResponse.json({
    ok: true,
    verified: true,
    provider: "shopmitra_pg",
    gatewayOrderId,
    gatewayPaymentId: paymentId,
    gatewaySignature: signature,
    verificationProof: createPaymentVerificationProof(
      gatewayOrderId,
      paymentId,
      user.id,
      tx.amount_inr,
      tx.method,
      "shopmitra_pg"
    ),
    amountInr: tx.amount_inr,
  });
}
