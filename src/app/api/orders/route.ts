import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser, verifyAddressProofToken } from "@/lib/auth";
import { dispatchOrderNotifications } from "@/lib/notifications";
import { computeAuthoritativeShopTotals, verifyPaymentVerificationProof } from "@/lib/payment";
import {
  assertSameOrigin,
  checkRateLimit,
  getClientIp,
  logSecurityAudit,
  sanitizeText,
} from "@/lib/security";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Login required" }, { status: 401 });
  }
  const db = getDb();
  const scope = req.nextUrl.searchParams.get("scope") || "mine";

  let orders: Array<Record<string, unknown>> = [];
  if (scope === "admin" && user.role === "admin") {
    orders = db
      .prepare(
        `SELECT o.*, u.name as customer_name, u.phone as customer_phone, u.email as customer_email
         FROM orders o JOIN users u ON u.id = o.user_id
         ORDER BY o.id DESC LIMIT 100`
      )
      .all() as Array<Record<string, unknown>>;
  } else if (scope === "delivery" && (user.role === "delivery" || user.role === "admin")) {
    orders = db
      .prepare(
        `SELECT o.*, u.name as customer_name, u.phone as customer_phone
         FROM orders o JOIN users u ON u.id = o.user_id
         WHERE (o.assigned_agent_id = ? OR ? = 'admin' OR o.delivery_status IN ('PACKED','PICKED_UP','IN_TRANSIT','NEAREST_HUB','OUT_FOR_DELIVERY','RETURN_REQUESTED'))
         ORDER BY o.id DESC LIMIT 100`
      )
      .all(user.id, user.role) as Array<Record<string, unknown>>;
  } else {
    orders = db
      .prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 50")
      .all(user.id) as Array<Record<string, unknown>>;
  }

  const getItems = db.prepare("SELECT * FROM order_items WHERE order_id = ?");
  const getEvents = db.prepare("SELECT * FROM delivery_events WHERE order_id = ? ORDER BY id ASC");

  const enriched = orders.map((o) => {
    const base = {
      ...o,
      shipping_address: JSON.parse(String(o.shipping_address_json || "{}")),
      items: getItems.all(Number(o.id)),
      events: getEvents.all(Number(o.id)),
    };
    // Security: Never leak Customer's secret Open-Box Delivery OTP to delivery executives!
    if (scope === "delivery" && user.role !== "admin") {
      return { ...base, obd_otp: "" };
    }
    return base;
  });

  return NextResponse.json({ orders: enriched });
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in to place an order" }, { status: 401 });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`create_order:${user.id}:${ip}`, 15, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Order rate limit reached. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const body = await req.json();
  const db = getDb();

  const addressId = body.addressId ? Number(body.addressId) : null;
  let shippingAddress: Record<string, unknown> | null = null;
  if (addressId) {
    shippingAddress = db
      .prepare("SELECT * FROM addresses WHERE id = ? AND user_id = ?")
      .get(addressId, user.id) as Record<string, unknown> | null;
  }
  if (!shippingAddress && addressId && body.addressProof) {
    const verifiedAddr = verifyAddressProofToken(sanitizeText(body.addressProof, 2048), user.id, addressId);
    if (verifiedAddr) {
      shippingAddress = verifiedAddr;
    }
  }
  if (!shippingAddress && body.addressSnapshot && typeof body.addressSnapshot === "object") {
    const snap = body.addressSnapshot as Record<string, unknown>;
    const fullName = sanitizeText(snap.full_name, 80);
    const phone = sanitizeText(snap.phone, 15).replace(/\D/g, "");
    const pincode = sanitizeText(snap.pincode, 10).replace(/\D/g, "");
    const locality = sanitizeText(snap.locality, 80);
    const addressLine = sanitizeText(snap.address_line, 240);
    const city = sanitizeText(snap.city, 60);
    const state = sanitizeText(snap.state, 60);
    const landmark = sanitizeText(snap.landmark, 120);
    const addressType = snap.address_type === "Work" ? "Work" : "Home";

    if (fullName && /^\d{10}$/.test(phone) && /^\d{6}$/.test(pincode) && addressLine && city && state) {
      shippingAddress = {
        id: addressId || 0,
        user_id: user.id,
        full_name: fullName,
        phone,
        pincode,
        locality: locality || city,
        address_line: addressLine,
        city,
        state,
        landmark,
        address_type: addressType,
        is_default: 1,
      };
    }
  }
  if (!shippingAddress) {
    return NextResponse.json({ error: "Please select a valid saved delivery address" }, { status: 400 });
  }

  const totals = computeAuthoritativeShopTotals(db, user, {
    buyNowItem: body.buyNowItem || null,
    couponCode: body.couponCode,
    useCoins: Boolean(body.useCoins),
  });
  if (totals.error) {
    return NextResponse.json({ error: totals.error }, { status: totals.status || 400 });
  }

  const {
    lineItems,
    subtotal,
    deliveryFee,
    platformFee,
    discountTotal,
    appliedCoupon,
    coinsUsed,
    totalAmount,
  } = totals;

  const paymentMethod = sanitizeText(body.paymentMethod || "UPI", 20).toUpperCase();
  const allowedMethods = ["UPI", "CARD", "NETBANKING", "EMI", "WALLET", "COD"];
  if (!allowedMethods.includes(paymentMethod)) {
    return NextResponse.json({ error: "Unsupported payment method" }, { status: 400 });
  }

  const isCod = paymentMethod === "COD";
  const gatewayOrderId = sanitizeText(body.gatewayOrderId, 80);
  const gatewayPaymentId = sanitizeText(body.gatewayPaymentId, 80);
  const verificationProof = sanitizeText(body.verificationProof, 1024);
  if (!isCod && (!gatewayOrderId || !gatewayPaymentId)) {
    return NextResponse.json(
      { error: "Online payment requires gateway verification before placing order." },
      { status: 402 }
    );
  }

  const paymentStatus = isCod ? "COD_PENDING" : "PAID";
  const paymentRef = isCod ? `COD-${crypto.randomInt(100000, 1000000)}` : gatewayPaymentId;

  const isOpenBox = lineItems.some((it) => it.is_open_box_eligible === 1) ? 1 : 0;
  const obdOtp = isOpenBox ? String(crypto.randomInt(1000, 10000)) : "";
  const maxDays = Math.max(...lineItems.map((it) => it.delivery_days || 2));
  const estDate = new Date(Date.now() + maxDays * 24 * 60 * 60 * 1000).toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

  const orderNumber = `SM${Date.now().toString().slice(-8)}${crypto.randomInt(10, 99)}`;
  const awbNumber = `MKPC${crypto.randomInt(10000000, 100000000)}`;

  db.exec("BEGIN IMMEDIATE;");
  try {
    let verifiedTxId: number | null = null;
    if (!isCod) {
      const tx = db
        .prepare(
          "SELECT id, amount_inr, status, order_number, gateway_payment_id FROM payment_transactions WHERE gateway_order_id = ? AND user_id = ?"
        )
        .get(gatewayOrderId, user.id) as
        | { id: number; amount_inr: number; status: string; order_number: string; gateway_payment_id: string }
        | undefined;

      if (tx) {
        if (tx.status !== "CAPTURED" || tx.gateway_payment_id !== gatewayPaymentId || tx.order_number) {
          db.exec("ROLLBACK;");
          return NextResponse.json(
            { error: "Payment transaction not captured or already redeemed." },
            { status: 402 }
          );
        }
        if (tx.amount_inr !== totalAmount) {
          db.exec("ROLLBACK;");
          return NextResponse.json(
            { error: `Payment amount mismatch (paid ₹${tx.amount_inr}, order ₹${totalAmount}).` },
            { status: 400 }
          );
        }
        verifiedTxId = tx.id;
      } else {
        const proofMeta = verifyPaymentVerificationProof(
          verificationProof,
          gatewayOrderId,
          gatewayPaymentId,
          user.id,
          totalAmount
        );
        if (!proofMeta) {
          db.exec("ROLLBACK;");
          return NextResponse.json(
            { error: "Payment transaction not captured or already redeemed." },
            { status: 402 }
          );
        }
        const insTx = db
          .prepare(
            `INSERT INTO payment_transactions (gateway_order_id, gateway_payment_id, provider, user_id, amount_inr, currency, method, status, order_number, metadata_json)
             VALUES (?, ?, ?, ?, ?, 'INR', ?, 'CAPTURED', '', ?)`
          )
          .run(gatewayOrderId, gatewayPaymentId, proofMeta.provider, user.id, totalAmount, proofMeta.method, JSON.stringify({ crossLambda: true }));
        verifiedTxId = Number(insTx.lastInsertRowid);
      }
    }

    const orderRes = db
      .prepare(
        `INSERT INTO orders (
          order_number, awb_number, user_id, shipping_address_json,
          subtotal, discount_total, coupon_code, delivery_fee, platform_fee, coins_used, total_amount,
          payment_method, payment_status, payment_ref, delivery_status,
          is_open_box, obd_otp, obd_verified, current_hub, estimated_delivery
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ORDER_PLACED', ?, ?, 0, 'Awaiting Seller Confirmation', ?)`
      )
      .run(
        orderNumber,
        awbNumber,
        user.id,
        JSON.stringify(shippingAddress),
        subtotal,
        discountTotal,
        appliedCoupon,
        deliveryFee,
        platformFee,
        coinsUsed,
        totalAmount,
        paymentMethod,
        paymentStatus,
        paymentRef,
        isOpenBox,
        obdOtp,
        `By ${estDate}`
      );

    const orderId = Number(orderRes.lastInsertRowid);
    const insItem = db.prepare(
      `INSERT INTO order_items (order_id, product_id, product_slug, title, brand, image, variant, quantity, unit_price, mrp, seller_name)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const decStock = db.prepare("UPDATE products SET stock = MAX(0, stock - ?) WHERE id = ?");

    for (const it of lineItems) {
      insItem.run(orderId, it.product_id, it.slug, it.title, it.brand, it.image, it.variant, it.quantity, it.price, it.mrp, it.seller_name);
      decStock.run(it.quantity, it.product_id);
    }

    const earnedCoins = Math.min(200, Math.max(10, Math.floor(totalAmount * 0.01)));
    db.prepare("UPDATE users SET mitra_coins = MAX(0, mitra_coins - ? + ?) WHERE id = ?").run(
      coinsUsed,
      earnedCoins,
      user.id
    );

    db.prepare(
      "INSERT INTO delivery_events (order_id, status, title, description, hub_location, actor_name) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(
      orderId,
      "ORDER_PLACED",
      isCod ? "Order Placed (Cash on Delivery)" : `Order Confirmed & Paid via ${paymentMethod}`,
      `Order ${orderNumber} placed (${lineItems.length} item${lineItems.length > 1 ? "s" : ""}). ${
        isOpenBox ? "Open-Box Delivery verification enabled." : "MitraAssured tamper-proof packing queued."
      }`,
      "ShopMitra Cloud",
      "Checkout Gateway"
    );

    if (verifiedTxId !== null) {
      db.prepare(
        "UPDATE payment_transactions SET order_number = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(orderNumber, verifiedTxId);
    }

    if (!body.buyNowItem) {
      db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(user.id);
    }

    db.exec("COMMIT;");
    logSecurityAudit("ORDER_PLACED", user.id, orderNumber, ip, `Method=${paymentMethod} Total=${totalAmount}`);

    const addrObj = shippingAddress as Record<string, string>;
    let notifications: Awaited<ReturnType<typeof dispatchOrderNotifications>> = [];
    try {
      notifications = await dispatchOrderNotifications({
        userId: user.id,
        customerName: user.name || addrObj.full_name || "Shopper",
        email: sanitizeText(body.notifyEmail, 120) || user.email,
        phone: user.phone || addrObj.phone,
        orderId,
        orderNumber,
        awbNumber,
        eventTitle: isCod ? "Order Confirmed (Cash on Delivery)" : "Order Confirmed & Paid",
        totalAmount,
        paymentMethod,
        paymentStatus,
        paymentRef,
        estimatedDelivery: `By ${estDate}`,
        deliveryAddressSummary: `${addrObj.address_line || ""}, ${addrObj.locality || ""}, ${addrObj.city || ""}, ${addrObj.state || ""} - ${addrObj.pincode || ""}`,
        isOpenBox: isOpenBox === 1,
        obdOtp,
        items: lineItems.map((it) => ({
          title: it.title,
          variant: it.variant,
          quantity: it.quantity,
          unit_price: it.price,
        })),
        baseUrl: req.nextUrl.origin,
      });
    } catch (notifyErr) {
      console.error("Order notification dispatch error:", notifyErr);
    }

    const created = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as Record<string, unknown>;
    return NextResponse.json(
      {
        ok: true,
        earnedCoins,
        notifications,
        order: {
          ...created,
          shipping_address: shippingAddress,
          items: db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(orderId),
          events: db.prepare("SELECT * FROM delivery_events WHERE order_id = ? ORDER BY id ASC").all(orderId),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    db.exec("ROLLBACK;");
    console.error("Order placement failed:", err);
    return NextResponse.json({ error: "Failed to place order" }, { status: 500 });
  }
}
