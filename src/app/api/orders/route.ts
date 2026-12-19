import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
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
  if (!shippingAddress) {
    return NextResponse.json({ error: "Please select a valid saved delivery address" }, { status: 400 });
  }

  let lineItems: Array<{
    product_id: number;
    slug: string;
    title: string;
    brand: string;
    image: string;
    variant: string;
    quantity: number;
    price: number;
    mrp: number;
    seller_name: string;
    is_open_box_eligible: number;
    delivery_days: number;
    stock: number;
  }> = [];

  if (body.buyNowItem && body.buyNowItem.productId) {
    const p = db
      .prepare("SELECT * FROM products WHERE id = ? AND active = 1")
      .get(Number(body.buyNowItem.productId)) as ((typeof lineItems)[0] & { id: number }) | undefined;
    if (!p) return NextResponse.json({ error: "Product unavailable" }, { status: 404 });
    const qty = Math.min(5, Math.max(1, Math.round(Number(body.buyNowItem.quantity || 1))));
    if (p.stock < qty) return NextResponse.json({ error: "Insufficient stock" }, { status: 400 });
    lineItems = [
      {
        ...p,
        product_id: p.id,
        variant: sanitizeText(body.buyNowItem.variant || "Standard", 60),
        quantity: qty,
      },
    ];
  } else {
    lineItems = db
      .prepare(
        `SELECT c.product_id, c.variant, c.quantity, p.slug, p.title, p.brand, p.image,
                p.price, p.mrp, p.seller_name, p.is_open_box_eligible, p.delivery_days, p.stock
         FROM cart_items c JOIN products p ON p.id = c.product_id
         WHERE c.user_id = ? AND p.active = 1`
      )
      .all(user.id) as typeof lineItems;
  }

  if (lineItems.length === 0) {
    return NextResponse.json({ error: "Your cart is empty" }, { status: 400 });
  }

  for (const it of lineItems) {
    if (it.quantity < 1 || it.quantity > 10 || it.price <= 0) {
      return NextResponse.json({ error: "Invalid cart quantity or item pricing" }, { status: 400 });
    }
  }

  const subtotal = lineItems.reduce((acc, it) => acc + it.price * it.quantity, 0);
  const deliveryFee = subtotal >= 499 ? 0 : 40;
  const platformFee = 5;

  let discountTotal = 0;
  let appliedCoupon = "";
  const couponCode = sanitizeText(body.couponCode, 24).toUpperCase();
  if (couponCode) {
    const coupon = db
      .prepare("SELECT * FROM coupons WHERE code = ? AND active = 1")
      .get(couponCode) as
      | { code: string; discount_type: string; discount_value: number; min_order: number; max_discount: number }
      | undefined;
    if (coupon && subtotal >= coupon.min_order) {
      appliedCoupon = coupon.code;
      discountTotal =
        coupon.discount_type === "flat"
          ? coupon.discount_value
          : Math.min(coupon.max_discount, Math.round((subtotal * coupon.discount_value) / 100));
    }
  }

  let coinsUsed = 0;
  if (body.useCoins && user.mitra_coins > 0) {
    coinsUsed = Math.min(user.mitra_coins, Math.floor(subtotal * 0.1));
  }

  const totalAmount = Math.max(1, subtotal - discountTotal - coinsUsed + deliveryFee + platformFee);

  const paymentMethod = sanitizeText(body.paymentMethod || "UPI", 20).toUpperCase();
  const allowedMethods = ["UPI", "CARD", "NETBANKING", "EMI", "WALLET", "COD"];
  if (!allowedMethods.includes(paymentMethod)) {
    return NextResponse.json({ error: "Unsupported payment method" }, { status: 400 });
  }

  const isCod = paymentMethod === "COD";
  const paymentStatus = isCod ? "COD_PENDING" : "PAID";
  const paymentRef = isCod
    ? `COD-${crypto.randomInt(100000, 1000000)}`
    : `${paymentMethod}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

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

  db.exec("BEGIN TRANSACTION;");
  try {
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

    if (!body.buyNowItem) {
      db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(user.id);
    }

    db.exec("COMMIT;");
    logSecurityAudit("ORDER_PLACED", user.id, orderNumber, ip, `Method=${paymentMethod} Total=${totalAmount}`);

    const created = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId) as Record<string, unknown>;
    return NextResponse.json(
      {
        ok: true,
        earnedCoins,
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
