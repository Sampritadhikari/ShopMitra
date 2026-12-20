import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();

  const popularCities = db
    .prepare(
      "SELECT id, city, pincode, state, hub_name, delivery_days, cod_available, obd_available FROM service_cities WHERE is_popular = 1 ORDER BY sort_order ASC, id ASC"
    )
    .all()
    .map((r) => ({ ...(r as Record<string, unknown>) }));

  const allCities = db
    .prepare(
      "SELECT id, city, pincode, state, hub_name, delivery_days, cod_available, obd_available FROM service_cities ORDER BY sort_order ASC, id ASC"
    )
    .all()
    .map((r) => ({ ...(r as Record<string, unknown>) }));

  const highlights = db
    .prepare(
      "SELECT id, title, subtitle, icon_name FROM storefront_highlights WHERE active = 1 ORDER BY sort_order ASC, id ASC"
    )
    .all()
    .map((r) => ({ ...(r as Record<string, unknown>) }));

  const banners = db
    .prepare(
      "SELECT id, title, subtitle, badge, cta_text, cta_href, image FROM banners WHERE active = 1 ORDER BY sort_order ASC, id ASC"
    )
    .all()
    .map((r) => ({ ...(r as Record<string, unknown>) }));

  const categories = db
    .prepare("SELECT slug, name, description, image FROM categories ORDER BY sort_order ASC LIMIT 12")
    .all()
    .map((r) => ({ ...(r as Record<string, unknown>) }));

  const coupons = db
    .prepare("SELECT code, title, discount_type, discount_value, min_order, max_discount FROM coupons WHERE active = 1")
    .all()
    .map((r) => ({ ...(r as Record<string, unknown>) }));

  return NextResponse.json({
    ok: true,
    popularCities,
    allCities,
    highlights,
    banners,
    categories,
    coupons,
  });
}
