import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getDb } from "@/lib/db";
import { getSessionUser, GUEST_CART_COOKIE } from "@/lib/auth";
import { assertSameOrigin, isHttpsRequest, sanitizeText } from "@/lib/security";

async function resolveOwner() {
  const user = await getSessionUser();
  const cookieStore = await cookies();
  let guestKey = cookieStore.get(GUEST_CART_COOKIE)?.value;
  let isNewGuest = false;
  if (!guestKey && !user) {
    guestKey = `guest_${crypto.randomUUID()}`;
    isNewGuest = true;
  }
  return { user, guestKey: guestKey || `user_${user?.id}`, isNewGuest };
}

function getCartPayload(userId: number | null, sessionKey: string) {
  const db = getDb();
  const items = (
    userId
      ? db
          .prepare(
            `SELECT c.id, c.product_id, c.variant, c.quantity,
                    p.slug, p.title, p.brand, p.price, p.mrp, p.discount_percent,
                    p.image, p.stock, p.seller_name, p.delivery_days, p.is_assured, p.is_open_box_eligible
             FROM cart_items c
             JOIN products p ON p.id = c.product_id
             WHERE c.user_id = ?
             ORDER BY c.id DESC`
          )
          .all(userId)
      : db
          .prepare(
            `SELECT c.id, c.product_id, c.variant, c.quantity,
                    p.slug, p.title, p.brand, p.price, p.mrp, p.discount_percent,
                    p.image, p.stock, p.seller_name, p.delivery_days, p.is_assured, p.is_open_box_eligible
             FROM cart_items c
             JOIN products p ON p.id = c.product_id
             WHERE c.session_key = ? AND c.user_id IS NULL
             ORDER BY c.id DESC`
          )
          .all(sessionKey)
  ) as Array<{
    id: number;
    product_id: number;
    variant: string;
    quantity: number;
    slug: string;
    title: string;
    brand: string;
    price: number;
    mrp: number;
    discount_percent: number;
    image: string;
    stock: number;
    seller_name: string;
    delivery_days: number;
    is_assured: number;
    is_open_box_eligible: number;
  }>;

  let mrpTotal = 0;
  let subtotal = 0;
  let count = 0;
  for (const item of items) {
    mrpTotal += item.mrp * item.quantity;
    subtotal += item.price * item.quantity;
    count += item.quantity;
  }
  const productDiscount = Math.max(0, mrpTotal - subtotal);
  const deliveryFee = subtotal === 0 || subtotal >= 499 ? 0 : 40;
  const platformFee = subtotal === 0 ? 0 : 5;
  const totalPayable = subtotal + deliveryFee + platformFee;

  return {
    items,
    summary: {
      count,
      mrpTotal,
      subtotal,
      productDiscount,
      deliveryFee,
      platformFee,
      totalPayable,
      totalSavings: productDiscount + (subtotal >= 499 && subtotal > 0 ? 40 : 0),
    },
  };
}

export async function GET(req: NextRequest) {
  const { user, guestKey, isNewGuest } = await resolveOwner();
  const payload = getCartPayload(user?.id ?? null, guestKey);
  const res = NextResponse.json(payload);
  if (isNewGuest) {
    res.cookies.set(GUEST_CART_COOKIE, guestKey, { httpOnly: true, sameSite: "lax", secure: isHttpsRequest(req), path: "/", maxAge: 30 * 24 * 60 * 60 });
  }
  return res;
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const { user, guestKey, isNewGuest } = await resolveOwner();
  const body = await req.json();
  const productId = Number(body.productId);
  const variant = sanitizeText(body.variant || "Standard", 60) || "Standard";
  const delta = body.quantity !== undefined ? Number(body.quantity) : null;
  const addQty = body.add !== undefined ? Number(body.add) : 1;

  if (!productId) {
    return NextResponse.json({ error: "Invalid productId" }, { status: 400 });
  }

  const db = getDb();
  const prod = db.prepare("SELECT id, stock FROM products WHERE id = ? AND active = 1").get(productId) as
    | { id: number; stock: number }
    | undefined;
  if (!prod) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  const existing = (
    user
      ? db
          .prepare("SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ? AND variant = ?")
          .get(user.id, productId, variant)
      : db
          .prepare("SELECT id, quantity FROM cart_items WHERE session_key = ? AND user_id IS NULL AND product_id = ? AND variant = ?")
          .get(guestKey, productId, variant)
  ) as { id: number; quantity: number } | undefined;

  if (existing) {
    const nextQty = delta !== null ? delta : existing.quantity + addQty;
    if (nextQty <= 0) {
      db.prepare("DELETE FROM cart_items WHERE id = ?").run(existing.id);
    } else {
      db.prepare("UPDATE cart_items SET quantity = ?, updated_at = datetime('now') WHERE id = ?").run(
        Math.min(10, Math.min(Math.max(1, prod.stock), nextQty)),
        existing.id
      );
    }
  } else if ((delta ?? addQty) > 0) {
    db.prepare(
      "INSERT INTO cart_items (user_id, session_key, product_id, variant, quantity) VALUES (?, ?, ?, ?, ?)"
    ).run(user?.id ?? null, guestKey, productId, variant, Math.min(10, Math.max(1, delta ?? addQty)));
  }

  const payload = getCartPayload(user?.id ?? null, guestKey);
  const res = NextResponse.json(payload);
  if (isNewGuest) {
    res.cookies.set(GUEST_CART_COOKIE, guestKey, { httpOnly: true, sameSite: "lax", secure: isHttpsRequest(req), path: "/", maxAge: 30 * 24 * 60 * 60 });
  }
  return res;
}

export async function DELETE(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const { user, guestKey } = await resolveOwner();
  const id = req.nextUrl.searchParams.get("id");
  const db = getDb();

  if (id === "all") {
    if (user) {
      db.prepare("DELETE FROM cart_items WHERE user_id = ?").run(user.id);
    } else {
      db.prepare("DELETE FROM cart_items WHERE session_key = ? AND user_id IS NULL").run(guestKey);
    }
  } else if (id) {
    if (user) {
      db.prepare("DELETE FROM cart_items WHERE id = ? AND user_id = ?").run(Number(id), user.id);
    } else {
      db.prepare("DELETE FROM cart_items WHERE id = ? AND session_key = ?").run(Number(id), guestKey);
    }
  }

  return NextResponse.json(getCartPayload(user?.id ?? null, guestKey));
}
