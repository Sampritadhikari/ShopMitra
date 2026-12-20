import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { dispatchOrderNotifications } from "@/lib/notifications";
import { assertSameOrigin, checkRateLimit, getClientIp, sanitizeText } from "@/lib/security";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Login required" }, { status: 401 });
  }

  const db = getDb();
  const scope = req.nextUrl.searchParams.get("scope") || "mine";
  const orderNumber = sanitizeText(req.nextUrl.searchParams.get("orderNumber"), 40);

  let rows: Array<Record<string, unknown>> = [];
  if (scope === "admin" && user.role === "admin") {
    rows = db
      .prepare("SELECT * FROM notifications ORDER BY id DESC LIMIT 50")
      .all() as Array<Record<string, unknown>>;
  } else if (orderNumber) {
    rows = db
      .prepare("SELECT * FROM notifications WHERE user_id = ? AND order_number = ? ORDER BY id DESC LIMIT 20")
      .all(user.id, orderNumber) as Array<Record<string, unknown>>;
  } else {
    rows = db
      .prepare("SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 40")
      .all(user.id) as Array<Record<string, unknown>>;
  }

  return NextResponse.json({
    ok: true,
    notifications: rows.map((r) => ({ ...r })),
  });
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }

  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Login required" }, { status: 401 });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`notify:${user.id}:${ip}`, 12, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many notification requests. Try again in ${rl.retryAfterSec}s.` },
      { status: 429 }
    );
  }

  const body = await req.json();
  const orderNumber = sanitizeText(body.orderNumber, 40);
  const customEmail = sanitizeText(body.email, 120).toLowerCase();
  const customPhone = sanitizeText(body.phone, 20);

  if (!orderNumber) {
    return NextResponse.json({ error: "Order number or PNR is required" }, { status: 400 });
  }

  const db = getDb();
  const order = db
    .prepare("SELECT * FROM orders WHERE order_number = ?")
    .get(orderNumber) as Record<string, unknown> | undefined;

  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  if (Number(order.user_id) !== user.id && user.role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const owner = db
    .prepare("SELECT id, name, email, phone FROM users WHERE id = ?")
    .get(Number(order.user_id)) as { id: number; name: string; email: string | null; phone: string | null } | undefined;

  const addr = JSON.parse(String(order.shipping_address_json || "{}")) as Record<string, string>;
  const items = db
    .prepare("SELECT title, variant, quantity, unit_price FROM order_items WHERE order_id = ?")
    .all(Number(order.id)) as Array<{ title: string; variant: string; quantity: number; unit_price: number }>;

  const targetEmail = customEmail || owner?.email || "";
  const targetPhone = customPhone || owner?.phone || addr.phone || "";

  if (!targetEmail && !targetPhone) {
    return NextResponse.json(
      { error: "Provide an email address or 10-digit mobile number to deliver order details." },
      { status: 400 }
    );
  }

  const baseUrl = req.nextUrl.origin;
  const dispatches = await dispatchOrderNotifications({
    userId: Number(order.user_id),
    customerName: owner?.name || addr.full_name || user.name,
    email: targetEmail,
    phone: targetPhone,
    orderId: Number(order.id),
    orderNumber: String(order.order_number),
    awbNumber: String(order.awb_number || ""),
    eventTitle: `Order ${String(order.delivery_status || "CONFIRMED").replace(/_/g, " ")}`,
    totalAmount: Number(order.total_amount),
    paymentMethod: String(order.payment_method),
    paymentStatus: String(order.payment_status),
    paymentRef: String(order.payment_ref || ""),
    estimatedDelivery: String(order.estimated_delivery || ""),
    deliveryAddressSummary: `${addr.address_line || ""}, ${addr.city || ""}, ${addr.state || ""} - ${addr.pincode || ""}`,
    isOpenBox: Number(order.is_open_box) === 1,
    obdOtp: String(order.obd_otp || ""),
    items,
    baseUrl,
  });

  return NextResponse.json({ ok: true, notifications: dispatches });
}
