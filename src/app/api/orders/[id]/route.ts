import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { dispatchOrderNotifications } from "@/lib/notifications";
import {
  assertSameOrigin,
  checkRateLimit,
  getClientIp,
  logSecurityAudit,
  sanitizeText,
  timingSafeEqualStr,
} from "@/lib/security";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ip = getClientIp(req);
  const rl = checkRateLimit(`order_lookup:${ip}`, 40, 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many tracking requests" }, { status: 429 });
  }

  const { id } = await context.params;
  const cleanId = sanitizeText(id, 40);
  const user = await getSessionUser();
  const db = getDb();

  const order = db
    .prepare(
      `SELECT o.*, u.name as customer_name, u.phone as customer_phone
       FROM orders o JOIN users u ON u.id = o.user_id
       WHERE o.order_number = ? OR o.awb_number = ? OR CAST(o.id AS TEXT) = ?`
    )
    .get(cleanId, cleanId, cleanId) as Record<string, unknown> | undefined;

  if (!order) {
    return NextResponse.json({ error: "Order or AWB tracking ID not found" }, { status: 404 });
  }

  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(Number(order.id));
  const events = db.prepare("SELECT * FROM delivery_events WHERE order_id = ? ORDER BY id ASC").all(Number(order.id));
  const fullAddr = JSON.parse(String(order.shipping_address_json || "{}"));

  const isOwner = user && user.id === Number(order.user_id);
  const isAdmin = user && user.role === "admin";
  const isDelivery = user && user.role === "delivery";

  // Owner & Admin get full view including their OBD OTP
  if (isOwner || isAdmin) {
    return NextResponse.json({
      order: {
        ...order,
        shipping_address: fullAddr,
        items,
        events,
      },
    });
  }

  // Delivery Executive gets destination details to fulfill delivery, NEVER the customer's secret OBD OTP
  if (isDelivery) {
    return NextResponse.json({
      order: {
        ...order,
        obd_otp: "",
        shipping_address: fullAddr,
        items,
        events,
      },
    });
  }

  // Public unauthenticated AWB tracking: STRICTLY redact PII (phone, street address, payment ref, OBD OTP)
  return NextResponse.json({
    order: {
      id: order.id,
      order_number: order.order_number,
      awb_number: order.awb_number,
      total_amount: order.total_amount,
      subtotal: order.subtotal,
      discount_total: order.discount_total,
      delivery_fee: order.delivery_fee,
      platform_fee: order.platform_fee,
      coins_used: order.coins_used,
      payment_method: order.payment_method,
      payment_status: order.payment_status,
      delivery_status: order.delivery_status,
      is_open_box: order.is_open_box,
      obd_otp: "",
      obd_verified: order.obd_verified,
      obd_notes: order.obd_notes,
      assigned_agent_name: order.assigned_agent_name,
      assigned_agent_phone: "",
      current_hub: order.current_hub,
      estimated_delivery: order.estimated_delivery,
      created_at: order.created_at,
      shipping_address: {
        full_name: "Verified Recipient",
        phone: "••••••••••",
        address_line: "Destination City Hub",
        locality: fullAddr.locality || "",
        city: fullAddr.city || "",
        state: fullAddr.state || "",
        pincode: fullAddr.pincode || "",
      },
      items,
      events,
    },
  });
}

const TRANSITION_DEFAULTS: Record<string, { title: string; desc: string; hub: string }> = {
  CONFIRMED: {
    title: "Seller Confirmed Order",
    desc: "Seller accepted order and initiated warehouse picking.",
    hub: "Bengaluru Fulfillment Center (FC-02)",
  },
  PACKED: {
    title: "Packed & Labelled",
    desc: "Item sealed in tamper-evident MitraAssured packaging with AWB manifest.",
    hub: "Bengaluru Fulfillment Center (FC-02)",
  },
  PICKED_UP: {
    title: "Picked Up by MitraKart Logistics",
    desc: "Shipment collected by MitraKart linehaul pickup van.",
    hub: "Bengaluru Origin Hub",
  },
  IN_TRANSIT: {
    title: "In Transit at Mother Hub",
    desc: "Automated sortation completed; dispatched to destination city hub.",
    hub: "Regional Mother Hub (Sortation)",
  },
  NEAREST_HUB: {
    title: "Arrived at Nearest Delivery Station",
    desc: "Shipment received at local delivery station for final route allocation.",
    hub: "City Last-Mile Delivery Hub",
  },
  OUT_FOR_DELIVERY: {
    title: "Out for Delivery",
    desc: "MitraKart Wishmaster is en route to your doorstep.",
    hub: "Local Delivery Route",
  },
  DELIVERED: {
    title: "Delivered Successfully",
    desc: "Handed over to customer at doorstep.",
    hub: "Customer Doorstep",
  },
  CANCELLED: {
    title: "Order Cancelled",
    desc: "Order cancelled and refund initiated if prepaid.",
    hub: "ShopMitra Support",
  },
  RETURN_REQUESTED: {
    title: "Return / Replacement Requested",
    desc: "Customer requested return pickup. MitraKart agent scheduled.",
    hub: "Returns Desk",
  },
  RETURN_PICKED_UP: {
    title: "Return Picked Up & Refund Processed",
    desc: "Delivery executive verified item condition at doorstep and completed pickup.",
    hub: "Customer Doorstep",
  },
};

const VALID_ALLOWED_NEXT = new Set(Object.keys(TRANSITION_DEFAULTS));

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Login required" }, { status: 401 });

  const ip = getClientIp(req);
  const { id } = await context.params;
  const cleanId = sanitizeText(id, 40);
  const body = await req.json();
  const db = getDb();

  const order = db
    .prepare("SELECT * FROM orders WHERE order_number = ? OR awb_number = ? OR CAST(id AS TEXT) = ?")
    .get(cleanId, cleanId, cleanId) as
    | {
        id: number;
        order_number: string;
        awb_number: string;
        user_id: number;
        total_amount: number;
        shipping_address_json: string;
        delivery_status: string;
        payment_method: string;
        payment_status: string;
        payment_ref: string;
        estimated_delivery: string;
        is_open_box: number;
        obd_otp: string;
        assigned_agent_id: number | null;
        assigned_agent_name: string;
        assigned_agent_phone: string;
      }
    | undefined;

  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  if (user.role === "customer") {
    if (order.user_id !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    const reqStatus = sanitizeText(body.delivery_status, 30);
    const reason = sanitizeText(body.reason, 200);
    if (reqStatus === "CANCELLED" && ["ORDER_PLACED", "CONFIRMED", "PACKED"].includes(order.delivery_status)) {
      const nextPayStatus = order.payment_status === "PAID" ? "REFUNDED" : order.payment_status;
      db.prepare("UPDATE orders SET delivery_status = 'CANCELLED', payment_status = ?, updated_at = datetime('now') WHERE id = ?").run(
        nextPayStatus,
        order.id
      );
      db.prepare("INSERT INTO delivery_events (order_id, status, title, description, hub_location, actor_name) VALUES (?, 'CANCELLED', ?, ?, ?, ?)").run(
        order.id,
        "Order Cancelled by Customer",
        reason ? `Reason: ${reason}` : "Cancelled before dispatch. Instant refund initiated for prepaid orders.",
        "Customer App",
        user.name
      );
      logSecurityAudit("ORDER_CANCELLED", user.id, order.order_number, ip, reason);
      return NextResponse.json({ ok: true });
    }
    if (reqStatus === "RETURN_REQUESTED" && order.delivery_status === "DELIVERED") {
      db.prepare("UPDATE orders SET delivery_status = 'RETURN_REQUESTED', updated_at = datetime('now') WHERE id = ?").run(order.id);
      db.prepare("INSERT INTO delivery_events (order_id, status, title, description, hub_location, actor_name) VALUES (?, 'RETURN_REQUESTED', ?, ?, ?, ?)").run(
        order.id,
        "Return Pickup Scheduled",
        reason ? `Reason: ${reason}` : "MitraKart Wishmaster will perform open-box inspection during pickup.",
        "Customer App",
        user.name
      );
      logSecurityAudit("RETURN_REQUESTED", user.id, order.order_number, ip, reason);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Cannot change order status at this stage" }, { status: 400 });
  }

  if (user.role !== "admin" && user.role !== "delivery") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  let agentId = order.assigned_agent_id;
  let agentName = order.assigned_agent_name;
  let agentPhone = order.assigned_agent_phone;

  if (body.assigned_agent_id && user.role === "admin") {
    const agent = db
      .prepare("SELECT id, name, phone FROM users WHERE id = ? AND role IN ('delivery','admin')")
      .get(Number(body.assigned_agent_id)) as { id: number; name: string; phone: string } | undefined;
    if (agent) {
      agentId = agent.id;
      agentName = agent.name;
      agentPhone = agent.phone || "9876500002";
    }
  } else if (user.role === "delivery" && !agentId) {
    agentId = user.id;
    agentName = user.name;
    agentPhone = user.phone || "9876500002";
  }

  const nextStatus = body.delivery_status ? sanitizeText(body.delivery_status, 30) : order.delivery_status;
  if (nextStatus !== order.delivery_status && !VALID_ALLOWED_NEXT.has(nextStatus)) {
    return NextResponse.json({ error: "Invalid delivery status transition" }, { status: 400 });
  }

  let obdVerified = 0;
  let obdNotes = sanitizeText(body.obd_notes, 300);
  if (nextStatus === "DELIVERED" && order.is_open_box === 1) {
    const rlObd = checkRateLimit(`obd_otp:${order.id}:${ip}`, 8, 5 * 60 * 1000);
    if (!rlObd.allowed) {
      return NextResponse.json(
        { error: `Too many wrong OBD OTP attempts. Retry in ${rlObd.retryAfterSec}s.` },
        { status: 429 }
      );
    }
    const enteredOtp = sanitizeText(body.obd_otp, 8);
    if (!enteredOtp || !timingSafeEqualStr(enteredOtp, order.obd_otp)) {
      logSecurityAudit("OBD_OTP_FAILED", user.id, order.order_number, ip);
      return NextResponse.json(
        { error: "Open-Box Delivery Verification Failed: Enter the exact 4-digit Customer OBD OTP after physical product inspection." },
        { status: 400 }
      );
    }
    obdVerified = 1;
    if (!obdNotes) {
      obdNotes = "Customer inspected seal, physical condition & accessories; OBD OTP verified.";
    }
  }

  let obdOtp = order.obd_otp;
  if (nextStatus === "OUT_FOR_DELIVERY" && order.is_open_box === 1 && !obdOtp) {
    obdOtp = String(crypto.randomInt(1000, 10000));
  }
  if (nextStatus === "OUT_FOR_DELIVERY" && !agentId) {
    const defaultRider = db.prepare("SELECT id, name, phone FROM users WHERE role = 'delivery' LIMIT 1").get() as
      | { id: number; name: string; phone: string }
      | undefined;
    if (defaultRider) {
      agentId = defaultRider.id;
      agentName = defaultRider.name;
      agentPhone = defaultRider.phone || "9876500002";
    }
  }

  let nextPayStatus = order.payment_status;
  if (nextStatus === "DELIVERED" && order.payment_method === "COD") {
    nextPayStatus = "PAID";
  } else if (nextStatus === "RETURN_PICKED_UP" || nextStatus === "CANCELLED") {
    nextPayStatus = order.payment_status === "PAID" ? "REFUNDED" : order.payment_status;
  }

  const meta = TRANSITION_DEFAULTS[nextStatus] || {
    title: nextStatus.replace(/_/g, " "),
    desc: `Shipment updated to ${nextStatus}`,
    hub: "MitraKart Hub",
  };
  const hub = sanitizeText(body.hub_location, 120) || meta.hub;
  const est = nextStatus === "DELIVERED" ? "Delivered" : nextStatus === "OUT_FOR_DELIVERY" ? "Today, by 8:00 PM" : undefined;

  db.prepare(
    `UPDATE orders SET
      delivery_status = ?,
      payment_status = ?,
      obd_otp = ?,
      obd_verified = CASE WHEN ? = 1 THEN 1 ELSE obd_verified END,
      obd_notes = CASE WHEN ? != '' THEN ? ELSE obd_notes END,
      assigned_agent_id = ?,
      assigned_agent_name = ?,
      assigned_agent_phone = ?,
      current_hub = ?,
      estimated_delivery = COALESCE(?, estimated_delivery),
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    nextStatus,
    nextPayStatus,
    obdOtp,
    obdVerified,
    obdNotes,
    obdNotes,
    agentId,
    agentName,
    agentPhone,
    hub,
    est ?? null,
    order.id
  );

  if (nextStatus !== order.delivery_status || body.note) {
    const desc =
      sanitizeText(body.note, 300) ||
      (nextStatus === "OUT_FOR_DELIVERY" && order.is_open_box
        ? `Wishmaster ${agentName || "Rajesh Kumar"} is out for Open-Box Delivery. Customer shares 4-digit OBD OTP at doorstep after physical verification.`
        : nextStatus === "DELIVERED" && obdVerified
        ? `Open-Box Delivery inspected & verified with customer OTP. ${obdNotes}`
        : meta.desc);
    db.prepare(
      "INSERT INTO delivery_events (order_id, status, title, description, hub_location, actor_name) VALUES (?, ?, ?, ?, ?, ?)"
    ).run(order.id, nextStatus, meta.title, desc, hub, agentName || user.name);
  }

  logSecurityAudit("ORDER_STATUS_UPDATED", user.id, order.order_number, ip, `Status=${nextStatus}`);

  if (
    nextStatus !== order.delivery_status &&
    ["CONFIRMED", "PACKED", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"].includes(nextStatus)
  ) {
    try {
      const owner = db
        .prepare("SELECT id, name, email, phone FROM users WHERE id = ?")
        .get(order.user_id) as { id: number; name: string; email: string | null; phone: string | null } | undefined;
      const addrObj = JSON.parse(String(order.shipping_address_json || "{}")) as Record<string, string>;
      const orderItems = db
        .prepare("SELECT title, variant, quantity, unit_price FROM order_items WHERE order_id = ?")
        .all(order.id) as Array<{ title: string; variant: string; quantity: number; unit_price: number }>;

      await dispatchOrderNotifications({
        userId: order.user_id,
        customerName: owner?.name || addrObj.full_name || "Shopper",
        email: owner?.email,
        phone: owner?.phone || addrObj.phone,
        orderId: order.id,
        orderNumber: order.order_number,
        awbNumber: order.awb_number,
        eventTitle: meta.title,
        totalAmount: order.total_amount,
        paymentMethod: order.payment_method,
        paymentStatus: nextPayStatus,
        paymentRef: order.payment_ref,
        estimatedDelivery: est ?? order.estimated_delivery,
        deliveryAddressSummary: `${addrObj.address_line || ""}, ${addrObj.city || ""}, ${addrObj.state || ""} - ${addrObj.pincode || ""}`,
        isOpenBox: order.is_open_box === 1,
        obdOtp,
        items: orderItems,
        baseUrl: req.nextUrl.origin,
      });
    } catch (notifyErr) {
      console.error("Status notification error:", notifyErr);
    }
  }

  const updated = db.prepare("SELECT * FROM orders WHERE id = ?").get(order.id) as Record<string, unknown>;
  return NextResponse.json({
    ok: true,
    order: {
      ...updated,
      obd_otp: user.role === "admin" ? updated.obd_otp : "",
      shipping_address: JSON.parse(String(updated.shipping_address_json || "{}")),
      items: db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(order.id),
      events: db.prepare("SELECT * FROM delivery_events WHERE order_id = ? ORDER BY id ASC").all(order.id),
    },
  });
}
