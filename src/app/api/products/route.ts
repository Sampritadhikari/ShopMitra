import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { queryProducts, getCategoriesWithSubs } from "@/lib/catalog";
import { getSessionUser } from "@/lib/auth";
import { slugify } from "@/lib/format";
import { assertSameOrigin, getClientIp, logSecurityAudit, sanitizeText } from "@/lib/security";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;

  if (sp.get("id")) {
    const db = getDb();
    const item = db.prepare("SELECT * FROM products WHERE id = ? AND active = 1").get(Number(sp.get("id")));
    return NextResponse.json({ items: item ? [{ ...(item as Record<string, unknown>) }] : [] });
  }

  if (sp.get("slugs")) {
    const slugs = sp
      .get("slugs")!
      .split(",")
      .map((s) => sanitizeText(s, 140))
      .filter(Boolean)
      .slice(0, 12);
    if (slugs.length === 0) {
      return NextResponse.json({ items: [] });
    }
    const db = getDb();
    const placeholders = slugs.map(() => "?").join(",");
    const rows = db
      .prepare(
        `SELECT id, sku, slug, title, brand, category_slug, subcategory_slug, price, mrp, discount_percent, rating, rating_count, image, is_assured, is_open_box_eligible, stock
         FROM products WHERE active = 1 AND slug IN (${placeholders})`
      )
      .all(...slugs) as Array<Record<string, unknown>>;
    const bySlug = new Map(rows.map((r) => [String(r.slug), { ...r }]));
    const ordered = slugs.map((s) => bySlug.get(s)).filter(Boolean);
    return NextResponse.json({ items: ordered });
  }

  // Live search autocomplete suggestions
  if (sp.get("suggest") === "1") {
    const q = (sp.get("q") || "").trim();
    const db = getDb();
    if (!q) {
      const trending = db
        .prepare("SELECT slug, title, brand, price, image, subcategory_slug FROM products WHERE active = 1 ORDER BY featured_rank DESC, rating_count DESC LIMIT 8")
        .all();
      return NextResponse.json({ suggestions: trending, trending: true });
    }
    const qLower = q.toLowerCase();
    const tokens = q.split(/\s+/).filter(Boolean);
    const accessoryIntent = /\b(charger|case|cover|cable|lamp|adapter|stand|protector|glass|accessory|accessories|selfie|earbud|pouch)\b/i.test(
      q
    );
    const deviceKeywordIntent = /\b(iphone|ipad|macbook|watch|airpods|galaxy|pixel|oneplus|redmi|xiaomi|realme|vivo|oppo|nothing|motorola|laptop|smartphone|phone|mobile)\b/i.test(
      q
    );

    const whereParts: string[] = ["active = 1"];
    const args: (string | number)[] = [];
    for (const tok of tokens) {
      const term = `%${tok}%`;
      // For single-letter queries, match title/brand starting with that letter or word starting with it
      if (tokens.length === 1 && tok.length === 1) {
        const startsWith = `${tok.toLowerCase()}%`;
        const wordStarts = `% ${tok.toLowerCase()}%`;
        whereParts.push("(LOWER(title) LIKE ? OR LOWER(brand) LIKE ? OR LOWER(title) LIKE ?)");
        args.push(startsWith, startsWith, wordStarts);
      } else {
        whereParts.push("(title LIKE ? OR brand LIKE ? OR tags LIKE ?)");
        args.push(term, term, term);
      }
    }
    if (deviceKeywordIntent && !accessoryIntent) {
      whereParts.push("subcategory_slug != 'mobile-accessories'");
      whereParts.push("LOWER(title) NOT LIKE '%charger%'");
      whereParts.push("LOWER(title) NOT LIKE '%case%'");
      whereParts.push("LOWER(title) NOT LIKE '%cover%'");
      whereParts.push("LOWER(title) NOT LIKE '%lamp%'");
      whereParts.push("LOWER(title) NOT LIKE '%cable%'");
    }

    const prefix = `${qLower}%`;
    const wordBoundary = `% ${qLower}%`;
    const contains = `%${qLower}%`;
    const items = db
      .prepare(
        `SELECT slug, title, brand, price, mrp, discount_percent, image, subcategory_slug
         FROM products
         WHERE ${whereParts.join(" AND ")}
         ORDER BY
           (CASE
             WHEN LOWER(title) LIKE ? THEN 0
             WHEN LOWER(brand) LIKE ? THEN 1
             WHEN LOWER(title) LIKE ? THEN 2
             WHEN LOWER(title) LIKE ? THEN 3
             ELSE 4
           END) ASC,
           (CASE
             WHEN subcategory_slug = 'smartphones' THEN 0
             WHEN category_slug IN ('mobiles', 'electronics', 'appliances') THEN 1
             WHEN category_slug = 'grocery' THEN 3
             ELSE 2
           END) ASC,
           featured_rank DESC,
           rating DESC
         LIMIT 12`
      )
      .all(...args, prefix, prefix, wordBoundary, contains);

    const catTerm = `%${q}%`;
    const cats = db
      .prepare("SELECT slug, name, category_slug FROM subcategories WHERE name LIKE ? LIMIT 4")
      .all(catTerm);
    return NextResponse.json({ suggestions: items, subcategories: cats });
  }

  if (sp.get("meta") === "1") {
    return NextResponse.json({ categories: getCategoriesWithSubs() });
  }

  const brandsRaw = sp.get("brands") || "";
  const brands = brandsRaw ? brandsRaw.split(",").map((s) => s.trim()).filter(Boolean) : [];

  const result = queryProducts({
    q: sp.get("q") || undefined,
    category: sp.get("category") || undefined,
    subcategory: sp.get("subcategory") || undefined,
    brands,
    minPrice: sp.get("minPrice") ? Number(sp.get("minPrice")) : undefined,
    maxPrice: sp.get("maxPrice") ? Number(sp.get("maxPrice")) : undefined,
    minRating: sp.get("minRating") ? Number(sp.get("minRating")) : undefined,
    assuredOnly: sp.get("assured") === "1",
    openBoxOnly: sp.get("openBox") === "1",
    sort: sp.get("sort") || "relevance",
    page: sp.get("page") ? Number(sp.get("page")) : 1,
    limit: sp.get("limit") ? Number(sp.get("limit")) : 24,
  });

  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json({ error: "Admin authorization required" }, { status: 403 });
  }

  const body = await req.json();
  const title = sanitizeText(body.title, 140);
  const brand = sanitizeText(body.brand, 60);
  const categorySlug = sanitizeText(body.category_slug || "electronics", 40);
  const subcategorySlug = sanitizeText(body.subcategory_slug || "smartphones", 40);
  const price = Math.max(1, Math.round(Number(body.price) || 999));
  const mrp = Math.max(price, Math.round(Number(body.mrp) || price));
  const stock = Math.max(0, Math.round(Number(body.stock) ?? 25));

  if (!title || !brand) {
    return NextResponse.json({ error: "Title and brand are required" }, { status: 400 });
  }

  const db = getDb();
  const disc = Math.max(0, Math.round(((mrp - price) / mrp) * 100));
  const sku = `SM-${Date.now().toString().slice(-6)}`;
  const slug = `${slugify(title)}-${sku.toLowerCase()}`;
  const defaultImg =
    (db.prepare("SELECT image FROM subcategories WHERE slug = ?").get(subcategorySlug) as { image: string } | undefined)
      ?.image || "/images/products/smartphones.jpg";
  const img = String(body.image || defaultImg);

  const highlights = Array.isArray(body.highlights)
    ? body.highlights
    : [
        "Genuine Brand Sealed Product with Official GST Invoice",
        body.is_open_box_eligible ? "Eligible for Doorstep Open-Box Delivery" : "MitraAssured Quality Checked",
      ];

  const res = db
    .prepare(
      `INSERT INTO products (
        sku, slug, title, brand, category_slug, subcategory_slug,
        price, mrp, discount_percent, rating, rating_count, review_count,
        stock, is_assured, is_open_box_eligible, delivery_days,
        warranty, return_policy, seller_name, seller_rating,
        image, gallery_json, highlights_json, specs_json, variants_json, offers_json,
        tags, featured_rank, active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 4.6, 1, 0, ?, 1, ?, 2, ?, '7 Days Replacement Policy', 'MitraRetail Official', 4.9, ?, ?, ?, ?, ?, ?, ?, 150, 1)`
    )
    .run(
      sku,
      slug,
      title,
      brand,
      categorySlug,
      subcategorySlug,
      price,
      mrp,
      disc,
      stock,
      body.is_open_box_eligible ? 1 : 0,
      String(body.warranty || "1 Year Official Brand Warranty"),
      img,
      JSON.stringify([img]),
      JSON.stringify(highlights),
      JSON.stringify(body.specs || { Brand: brand, SKU: sku }),
      JSON.stringify(body.variants || ["Standard"]),
      JSON.stringify(["Bank Offer: 10% Instant Discount on HDFC & ICICI Cards"]),
      `${categorySlug},${subcategorySlug},${brand}`
    );

  const created = db.prepare("SELECT * FROM products WHERE id = ?").get(Number(res.lastInsertRowid));
  logSecurityAudit("ADMIN_PRODUCT_CREATED", user.id, sku, getClientIp(req), title);
  return NextResponse.json({ product: created }, { status: 201 });
}
