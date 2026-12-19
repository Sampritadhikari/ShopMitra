import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const code = String(body.code || "").trim().toUpperCase();
  const subtotal = Math.max(0, Number(body.subtotal) || 0);

  if (!code) return NextResponse.json({ error: "Enter a promo code" }, { status: 400 });

  const db = getDb();
  const coupon = db.prepare("SELECT * FROM coupons WHERE code = ? AND active = 1").get(code) as
    | { code: string; title: string; discount_type: string; discount_value: number; min_order: number; max_discount: number }
    | undefined;

  if (!coupon) {
    return NextResponse.json({ error: "Invalid or expired promo code" }, { status: 404 });
  }
  if (subtotal < coupon.min_order) {
    return NextResponse.json(
      { error: `Minimum cart value ₹${coupon.min_order.toLocaleString("en-IN")} required for ${coupon.code}` },
      { status: 400 }
    );
  }

  const discount =
    coupon.discount_type === "flat"
      ? coupon.discount_value
      : Math.min(coupon.max_discount, Math.round((subtotal * coupon.discount_value) / 100));

  return NextResponse.json({ ok: true, coupon, discount });
}

export async function GET() {
  const db = getDb();
  const coupons = db.prepare("SELECT * FROM coupons WHERE active = 1").all();
  return NextResponse.json({ coupons });
}
