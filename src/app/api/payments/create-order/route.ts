import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { assertSameOrigin, checkRateLimit, getClientIp, logSecurityAudit, sanitizeText } from "@/lib/security";
import {
  computeAuthoritativeShopTotals,
  createGatewaySessionToken,
  getRazorpayCredentials,
} from "@/lib/payment";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request rejected" }, { status: 403 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in to initialize payment" }, { status: 401 });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`pg:create:${user.id}:${ip}`, 25, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many payment sessions requested. Retry in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const body = await req.json();
  const mode = sanitizeText(body.mode || "shop", 20).toLowerCase();
  const method = sanitizeText(body.method || "UPI", 20).toUpperCase();
  const allowedPrepaid = ["UPI", "CARD", "NETBANKING", "EMI", "WALLET"];
  if (!allowedPrepaid.includes(method)) {
    return NextResponse.json({ error: "Invalid online payment method selected" }, { status: 400 });
  }

  const db = getDb();
  let totalAmount = 0;
  let metadata: Record<string, unknown> = { mode, method };

  if (mode === "travel") {
    const routeId = Number(body.routeId);
    const travellerCount = Math.min(6, Math.max(1, Math.floor(Number(body.travellerCount) || 1)));
    const route = db
      .prepare("SELECT id, code, origin, destination, price_inr, seats_left FROM travel_routes WHERE id = ? AND active = 1")
      .get(routeId) as
      | { id: number; code: string; origin: string; destination: string; price_inr: number; seats_left: number }
      | undefined;

    if (!route) {
      return NextResponse.json({ error: "Flight route not found" }, { status: 404 });
    }
    if (route.seats_left < travellerCount) {
      return NextResponse.json({ error: `Only ${route.seats_left} seats remaining on ${route.code}` }, { status: 409 });
    }
    totalAmount = route.price_inr * travellerCount;
    metadata = { mode: "travel", routeId, code: route.code, travellerCount };
  } else {
    const totals = computeAuthoritativeShopTotals(db, user, {
      buyNowItem: body.buyNowItem || null,
      couponCode: body.couponCode,
      useCoins: Boolean(body.useCoins),
    });
    if (totals.error) {
      return NextResponse.json({ error: totals.error }, { status: totals.status || 400 });
    }
    totalAmount = totals.totalAmount;
    metadata = {
      mode: "shop",
      subtotal: totals.subtotal,
      discountTotal: totals.discountTotal,
      appliedCoupon: totals.appliedCoupon,
      coinsUsed: totals.coinsUsed,
      itemCount: totals.lineItems.length,
    };
  }

  const rp = getRazorpayCredentials();
  const receipt = `sm_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;

  if (rp.enabled) {
    try {
      const basicAuth = Buffer.from(`${rp.keyId}:${rp.keySecret}`).toString("base64");
      const rpRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicAuth}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: totalAmount * 100,
          currency: "INR",
          receipt,
          notes: { userId: String(user.id), mode },
        }),
        signal: AbortSignal.timeout(8000),
      });

      const rpData = (await rpRes.json()) as { id?: string; amount?: number; error?: { description?: string } };
      if (!rpRes.ok || !rpData.id) {
        throw new Error(rpData.error?.description || "Razorpay order creation failed");
      }

      db.prepare(
        `INSERT INTO payment_transactions (gateway_order_id, provider, user_id, amount_inr, currency, method, status, metadata_json)
         VALUES (?, 'razorpay', ?, ?, 'INR', ?, 'CREATED', ?)`
      ).run(rpData.id, user.id, totalAmount, method, JSON.stringify(metadata));

      logSecurityAudit("PAYMENT_ORDER_CREATED", user.id, rpData.id, ip, `provider=razorpay;amount=${totalAmount}`);
      const sessionToken = createGatewaySessionToken(rpData.id, user.id, totalAmount, method, "razorpay", metadata);

      return NextResponse.json({
        ok: true,
        provider: "razorpay",
        keyId: rp.keyId,
        orderId: rpData.id,
        amountInr: totalAmount,
        amountPaise: totalAmount * 100,
        currency: "INR",
        sessionToken,
        merchantName: "ShopMitra Retail Pvt Ltd",
        prefill: {
          name: user.name,
          email: user.email || "customer@shopmitra.in",
          contact: user.phone || "",
        },
      });
    } catch (err) {
      console.error("Razorpay fallback to SecurePay:", err);
      // Graceful fallback to built-in ShopMitra SecurePay gateway if Razorpay API unreachable
    }
  }

  const gatewayOrderId = `order_sm_${crypto.randomBytes(6).toString("hex")}`;
  const sessionToken = createGatewaySessionToken(gatewayOrderId, user.id, totalAmount, method, "shopmitra_pg", metadata);
  const merchantUpiVpa = (process.env.MERCHANT_UPI_VPA || process.env.NEXT_PUBLIC_MERCHANT_UPI_VPA || "shopmitra.pg@icici").trim();
  const merchantPayeeName = (process.env.MERCHANT_UPI_NAME || "ShopMitra Retail").trim();
  const upiUri = `upi://pay?pa=${encodeURIComponent(merchantUpiVpa)}&pn=${encodeURIComponent(
    merchantPayeeName
  )}&tr=${encodeURIComponent(gatewayOrderId)}&tn=${encodeURIComponent(
    mode === "travel" ? "ShopMitra Flight Booking" : "ShopMitra Order"
  )}&am=${totalAmount.toFixed(2)}&cu=INR`;

  db.prepare(
    `INSERT INTO payment_transactions (gateway_order_id, provider, user_id, amount_inr, currency, method, status, metadata_json)
     VALUES (?, 'shopmitra_pg', ?, ?, 'INR', ?, 'CREATED', ?)`
  ).run(gatewayOrderId, user.id, totalAmount, method, JSON.stringify(metadata));

  logSecurityAudit("PAYMENT_ORDER_CREATED", user.id, gatewayOrderId, ip, `provider=shopmitra_pg;amount=${totalAmount}`);

  return NextResponse.json({
    ok: true,
    provider: "shopmitra_pg",
    orderId: gatewayOrderId,
    amountInr: totalAmount,
    amountPaise: totalAmount * 100,
    currency: "INR",
    sessionToken,
    upiUri,
    upiVpa: merchantUpiVpa,
    expiresInSec: 600,
    merchantName: "ShopMitra Retail Pvt Ltd",
  });
}
