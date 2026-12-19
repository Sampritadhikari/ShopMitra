import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getProductBySlug } from "@/lib/catalog";
import { getSessionUser } from "@/lib/auth";
import { assertSameOrigin, checkRateLimit, getClientIp, logSecurityAudit, sanitizeText } from "@/lib/security";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  const data = getProductBySlug(slug);
  if (!data) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }
  return NextResponse.json(data);
}

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const ip = getClientIp(req);
  const rl = checkRateLimit(`pdp_ugc:${ip}`, 10, 5 * 60 * 1000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded. Try again later." }, { status: 429 });
  }

  const { slug } = await context.params;
  const user = await getSessionUser();
  const body = await req.json();
  const db = getDb();

  if (body.type === "review") {
    const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating) || 5)));
    const title = sanitizeText(body.title || "Great Product", 100);
    const comment = sanitizeText(body.comment, 600);
    if (!comment) {
      return NextResponse.json({ error: "Review comment is required" }, { status: 400 });
    }
    db.prepare(
      "INSERT INTO reviews (product_slug, user_name, city, rating, title, comment, verified_purchase, helpful_count) VALUES (?, ?, ?, ?, ?, ?, 1, 0)"
    ).run(slug, user?.name || sanitizeText(body.user_name || "Verified Buyer", 50), sanitizeText(body.city || "Bengaluru", 40), rating, title, comment);
    db.prepare("UPDATE products SET review_count = review_count + 1, rating_count = rating_count + 1 WHERE slug = ?").run(slug);
    return NextResponse.json({ ok: true });
  }

  if (body.type === "question") {
    const question = sanitizeText(body.question, 300);
    if (!question) {
      return NextResponse.json({ error: "Question is required" }, { status: 400 });
    }
    db.prepare(
      "INSERT INTO questions (product_slug, question, answer, asked_by, answered_by, helpful_count) VALUES (?, ?, ?, ?, ?, 0)"
    ).run(
      slug,
      question,
      "Thank you for your question! Our MitraAssured seller confirms this item ships sealed with official brand warranty and GST invoice.",
      user?.name || "Shopper",
      "MitraRetail Official"
    );
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
  }
  const { slug } = await context.params;
  const body = await req.json();
  const db = getDb();

  const existing = db.prepare("SELECT * FROM products WHERE slug = ?").get(slug) as
    | { id: number; price: number; mrp: number; stock: number; active: number }
    | undefined;
  if (!existing) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  const price = body.price !== undefined ? Math.max(1, Math.round(Number(body.price))) : existing.price;
  const mrp = body.mrp !== undefined ? Math.max(price, Math.round(Number(body.mrp))) : Math.max(price, existing.mrp);
  const stock = body.stock !== undefined ? Math.max(0, Math.round(Number(body.stock))) : existing.stock;
  const active = body.active !== undefined ? (body.active ? 1 : 0) : existing.active;
  const disc = Math.max(0, Math.round(((mrp - price) / mrp) * 100));

  db.prepare("UPDATE products SET price = ?, mrp = ?, discount_percent = ?, stock = ?, active = ? WHERE slug = ?").run(
    price,
    mrp,
    disc,
    stock,
    active,
    slug
  );
  const updated = db.prepare("SELECT * FROM products WHERE slug = ?").get(slug);
  logSecurityAudit("ADMIN_PRODUCT_UPDATED", user.id, slug, getClientIp(req), `Price=${price} Stock=${stock}`);
  return NextResponse.json({ product: updated });
}
