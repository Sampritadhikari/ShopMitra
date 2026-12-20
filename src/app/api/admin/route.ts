import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { assertSameOrigin, getClientIp, logSecurityAudit, sanitizeText } from "@/lib/security";

export async function GET() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const db = getDb();
  const kpi = db
    .prepare(
      `SELECT
        COUNT(*) as total_orders,
        COALESCE(SUM(CASE WHEN delivery_status != 'CANCELLED' THEN total_amount ELSE 0 END), 0) as gmv,
        COALESCE(SUM(CASE WHEN delivery_status IN ('ORDER_PLACED','CONFIRMED','PACKED') THEN 1 ELSE 0 END), 0) as pending_dispatch,
        COALESCE(SUM(CASE WHEN delivery_status IN ('PICKED_UP','IN_TRANSIT','NEAREST_HUB','OUT_FOR_DELIVERY') THEN 1 ELSE 0 END), 0) as active_shipments,
        COALESCE(SUM(CASE WHEN delivery_status = 'DELIVERED' THEN 1 ELSE 0 END), 0) as delivered_orders,
        COALESCE(SUM(CASE WHEN delivery_status = 'RETURN_REQUESTED' THEN 1 ELSE 0 END), 0) as return_requests
       FROM orders`
    )
    .get();

  const productStats = db
    .prepare(
      `SELECT COUNT(*) as total_products,
              SUM(CASE WHEN stock <= 5 THEN 1 ELSE 0 END) as low_stock,
              COUNT(DISTINCT category_slug) as total_categories,
              COUNT(DISTINCT subcategory_slug) as total_subcategories
       FROM products WHERE active = 1`
    )
    .get();

  const categoryBreakdown = db
    .prepare(
      `SELECT c.slug, c.name,
              COUNT(DISTINCT p.id) as item_count,
              COALESCE(ROUND(AVG(p.price)), 0) as avg_price,
              COALESCE((SELECT SUM(oi.quantity * oi.unit_price)
                        FROM order_items oi
                        JOIN orders o ON o.id = oi.order_id
                        JOIN products p2 ON p2.id = oi.product_id
                        WHERE p2.category_slug = c.slug AND o.delivery_status != 'CANCELLED'), 0) as revenue,
              COALESCE((SELECT SUM(oi.quantity)
                        FROM order_items oi
                        JOIN orders o ON o.id = oi.order_id
                        JOIN products p2 ON p2.id = oi.product_id
                        WHERE p2.category_slug = c.slug AND o.delivery_status != 'CANCELLED'), 0) as units_sold
       FROM categories c LEFT JOIN products p ON p.category_slug = c.slug AND p.active = 1
       GROUP BY c.slug ORDER BY c.sort_order ASC`
    )
    .all();

  const subcategoryCounts = db
    .prepare(
      `SELECT s.slug, s.name, s.category_slug, COUNT(p.id) as item_count
       FROM subcategories s LEFT JOIN products p ON p.subcategory_slug = s.slug AND p.active = 1
       GROUP BY s.slug ORDER BY s.category_slug, s.sort_order`
    )
    .all();

  const deliveryAgents = db
    .prepare("SELECT id, name, phone, email FROM users WHERE role = 'delivery' ORDER BY id ASC")
    .all();

  const recentCustomers = db
    .prepare("SELECT id, name, phone, email, role, mitra_coins, created_at FROM users ORDER BY id DESC LIMIT 30")
    .all();

  const coupons = db.prepare("SELECT * FROM coupons ORDER BY code ASC").all();
  const banners = db.prepare("SELECT * FROM banners ORDER BY sort_order ASC, id ASC").all();
  const highlights = db.prepare("SELECT * FROM storefront_highlights ORDER BY sort_order ASC, id ASC").all();
  const travelRoutes = db.prepare("SELECT * FROM travel_routes ORDER BY id ASC").all();
  const serviceCities = db.prepare("SELECT * FROM service_cities ORDER BY sort_order ASC, id ASC").all();
  const notifications = db.prepare("SELECT * FROM notifications ORDER BY id DESC LIMIT 40").all();
  const paymentTransactions = db
    .prepare(
      `SELECT pt.*, u.name as customer_name, u.phone as customer_phone
       FROM payment_transactions pt
       LEFT JOIN users u ON u.id = pt.user_id
       ORDER BY pt.id DESC LIMIT 40`
    )
    .all();
  const auditLogs = db.prepare("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 30").all();

  return NextResponse.json({
    kpi,
    productStats,
    categoryBreakdown,
    subcategoryCounts,
    deliveryAgents,
    recentCustomers,
    coupons,
    banners,
    highlights,
    travelRoutes,
    serviceCities,
    paymentTransactions,
    notifications,
    auditLogs,
  });
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }
  const ip = getClientIp(req);
  const body = await req.json();
  const db = getDb();

  if (body.type === "coupon") {
    const code = sanitizeText(body.code, 24).toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const title = sanitizeText(body.title, 120);
    const discountType = body.discount_type === "percent" ? "percent" : "flat";
    const discountValue = Math.max(1, Math.round(Number(body.discount_value) || 100));
    const minOrder = Math.max(0, Math.round(Number(body.min_order) || 0));
    const maxDiscount = Math.max(discountValue, Math.round(Number(body.max_discount) || 2000));
    if (!code || !title) return NextResponse.json({ error: "Code & title required" }, { status: 400 });

    db.prepare(
      `INSERT INTO coupons (code, title, discount_type, discount_value, min_order, max_discount, active)
       VALUES (?, ?, ?, ?, ?, ?, 1)
       ON CONFLICT(code) DO UPDATE SET title=excluded.title, discount_type=excluded.discount_type, discount_value=excluded.discount_value, min_order=excluded.min_order, max_discount=excluded.max_discount, active=1`
    ).run(code, title, discountType, discountValue, minOrder, maxDiscount);
    logSecurityAudit("ADMIN_COUPON_SAVED", user.id, code, ip);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "toggle_coupon") {
    const code = sanitizeText(body.code, 24);
    db.prepare("UPDATE coupons SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END WHERE code = ?").run(code);
    logSecurityAudit("ADMIN_COUPON_TOGGLED", user.id, code, ip);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "toggle_banner") {
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "Invalid banner ID" }, { status: 400 });
    db.prepare("UPDATE banners SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END WHERE id = ?").run(id);
    logSecurityAudit("ADMIN_BANNER_TOGGLED", user.id, String(id), ip);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "create_banner") {
    const title = sanitizeText(body.title, 100);
    const subtitle = sanitizeText(body.subtitle, 180);
    const badge = sanitizeText(body.badge || "SPECIAL OFFER", 50);
    const ctaText = sanitizeText(body.cta_text || "Shop Now", 40);
    const ctaHref = sanitizeText(body.cta_href || "/category/mobiles", 120);
    const image = sanitizeText(body.image || "/images/banners/hero-festive.jpg", 200);
    if (!title || !subtitle) {
      return NextResponse.json({ error: "Banner title and subtitle required" }, { status: 400 });
    }
    db.prepare(
      "INSERT INTO banners (title, subtitle, badge, cta_text, cta_href, image, sort_order, active) VALUES (?, ?, ?, ?, ?, ?, 1, 1)"
    ).run(title, subtitle, badge, ctaText, ctaHref, image);
    logSecurityAudit("ADMIN_BANNER_CREATED", user.id, title, ip);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "toggle_highlight") {
    const id = Number(body.id);
    if (!id) return NextResponse.json({ error: "Invalid highlight ID" }, { status: 400 });
    db.prepare("UPDATE storefront_highlights SET active = CASE WHEN active = 1 THEN 0 ELSE 1 END WHERE id = ?").run(id);
    logSecurityAudit("ADMIN_HIGHLIGHT_TOGGLED", user.id, String(id), ip);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "update_route_fare") {
    const id = Number(body.id);
    const priceInr = Math.max(999, Math.round(Number(body.price_inr) || 3999));
    const seatsLeft = Math.max(0, Math.min(180, Math.round(Number(body.seats_left) ?? 12)));
    if (!id) return NextResponse.json({ error: "Invalid route ID" }, { status: 400 });
    db.prepare("UPDATE travel_routes SET price_inr = ?, seats_left = ? WHERE id = ?").run(priceInr, seatsLeft, id);
    logSecurityAudit("ADMIN_TRAVEL_UPDATED", user.id, String(id), ip, `price=${priceInr};seats=${seatsLeft}`);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported admin action" }, { status: 400 });
}
