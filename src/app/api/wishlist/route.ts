import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { assertSameOrigin } from "@/lib/security";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ items: [] });
  }
  const db = getDb();
  const items = db
    .prepare(
      `SELECT p.*, w.created_at as saved_at
       FROM wishlist w
       JOIN products p ON p.id = w.product_id
       WHERE w.user_id = ? AND p.active = 1
       ORDER BY w.id DESC`
    )
    .all(user.id);
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please log in to save to Wishlist" }, { status: 401 });
  }
  const body = await req.json();
  const productId = Number(body.productId);
  if (!productId) return NextResponse.json({ error: "Invalid productId" }, { status: 400 });

  const db = getDb();
  const exists = db
    .prepare("SELECT id FROM wishlist WHERE user_id = ? AND product_id = ?")
    .get(user.id, productId) as { id: number } | undefined;

  let wishlisted = false;
  if (exists) {
    db.prepare("DELETE FROM wishlist WHERE id = ?").run(exists.id);
  } else {
    db.prepare("INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)").run(user.id, productId);
    wishlisted = true;
  }
  return NextResponse.json({ wishlisted });
}
