import { getDb } from "./db";

export interface CategoryRow {
  id: number;
  slug: string;
  name: string;
  description: string;
  image: string;
  sort_order: number;
  product_count?: number;
  subcategories?: SubcategoryRow[];
}

export interface SubcategoryRow {
  id: number;
  category_slug: string;
  slug: string;
  name: string;
  description: string;
  image: string;
  sort_order: number;
  product_count?: number;
}

export interface ProductRow {
  id: number;
  sku: string;
  slug: string;
  title: string;
  brand: string;
  category_slug: string;
  subcategory_slug: string;
  price: number;
  mrp: number;
  discount_percent: number;
  rating: number;
  rating_count: number;
  review_count: number;
  stock: number;
  is_assured: number;
  is_open_box_eligible: number;
  delivery_days: number;
  warranty: string;
  return_policy: string;
  seller_name: string;
  seller_rating: number;
  image: string;
  gallery_json: string;
  highlights_json: string;
  specs_json: string;
  variants_json: string;
  offers_json: string;
  tags: string;
  featured_rank: number;
  active: number;
}

export interface BannerRow {
  id: number;
  title: string;
  subtitle: string;
  badge: string;
  cta_text: string;
  cta_href: string;
  image: string;
  sort_order: number;
}

function toPlain<T>(row: T): T {
  return { ...row };
}

function toPlainList<T>(rows: T[]): T[] {
  return rows.map((r) => ({ ...r }));
}

export function getCategoriesWithSubs(): CategoryRow[] {
  const db = getDb();
  const cats = toPlainList(
    db
      .prepare(
        `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_slug = c.slug AND p.active = 1) as product_count
         FROM categories c ORDER BY c.sort_order ASC`
      )
      .all() as unknown as CategoryRow[]
  );

  const subs = toPlainList(
    db
      .prepare(
        `SELECT s.*, (SELECT COUNT(*) FROM products p WHERE p.subcategory_slug = s.slug AND p.active = 1) as product_count
         FROM subcategories s ORDER BY s.sort_order ASC`
      )
      .all() as unknown as SubcategoryRow[]
  );

  return cats.map((c) => ({
    ...c,
    subcategories: subs.filter((s) => s.category_slug === c.slug),
  }));
}

export interface HighlightRow {
  id: number;
  title: string;
  subtitle: string;
  icon_name: string;
  sort_order: number;
  active: number;
}

export function getActiveBanners(): BannerRow[] {
  const db = getDb();
  return toPlainList(
    db
      .prepare("SELECT * FROM banners WHERE active = 1 ORDER BY sort_order ASC, id ASC")
      .all() as unknown as BannerRow[]
  );
}

export function getActiveHighlights(): HighlightRow[] {
  const db = getDb();
  return toPlainList(
    db
      .prepare("SELECT * FROM storefront_highlights WHERE active = 1 ORDER BY sort_order ASC, id ASC")
      .all() as unknown as HighlightRow[]
  );
}

export function getCatalogSummaryStats(): { totalProducts: number; minSubcategoryCount: number } {
  const db = getDb();
  const totalRow = db
    .prepare("SELECT COUNT(*) as cnt FROM products WHERE active = 1")
    .get() as { cnt: number };
  const minRow = db
    .prepare(
      "SELECT MIN(c) as min_cnt FROM (SELECT COUNT(*) as c FROM products WHERE active = 1 GROUP BY subcategory_slug)"
    )
    .get() as { min_cnt: number | null };
  return {
    totalProducts: totalRow?.cnt || 0,
    minSubcategoryCount: minRow?.min_cnt || 100,
  };
}

export interface ProductQueryParams {
  q?: string;
  category?: string;
  subcategory?: string;
  brands?: string[];
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  assuredOnly?: boolean;
  openBoxOnly?: boolean;
  sort?: string;
  page?: number;
  limit?: number;
}

export function queryProducts(params: ProductQueryParams) {
  const db = getDb();
  const where: string[] = ["active = 1"];
  const args: (string | number)[] = [];

  if (params.category) {
    where.push("category_slug = ?");
    args.push(params.category);
  }
  if (params.subcategory) {
    where.push("subcategory_slug = ?");
    args.push(params.subcategory);
  }
  const rawQ = (params.q || "").trim();
  const qLower = rawQ.toLowerCase();
  const tokens = rawQ.split(/\s+/).filter(Boolean);
  const accessoryIntent = /\b(charger|case|cover|cable|lamp|adapter|stand|protector|glass|accessory|accessories|selfie|earbud|pouch)\b/i.test(
    rawQ
  );
  const deviceKeywordIntent = /\b(iphone|ipad|macbook|watch|airpods|galaxy|pixel|oneplus|redmi|xiaomi|realme|vivo|oppo|nothing|motorola|laptop|smartphone|phone|mobile)\b/i.test(
    rawQ
  );

  if (tokens.length > 0) {
    for (const tok of tokens) {
      const term = `%${tok}%`;
      where.push("(title LIKE ? OR brand LIKE ? OR tags LIKE ? OR sku LIKE ?)");
      args.push(term, term, term, term);
    }
    if (deviceKeywordIntent && !accessoryIntent) {
      where.push("subcategory_slug != 'mobile-accessories'");
      where.push("LOWER(title) NOT LIKE '%charger%'");
      where.push("LOWER(title) NOT LIKE '%case%'");
      where.push("LOWER(title) NOT LIKE '%cover%'");
      where.push("LOWER(title) NOT LIKE '%lamp%'");
      where.push("LOWER(title) NOT LIKE '%cable%'");
    }
  }
  if (params.brands && params.brands.length > 0) {
    const placeholders = params.brands.map(() => "?").join(",");
    where.push(`brand IN (${placeholders})`);
    args.push(...params.brands);
  }
  if (params.minPrice !== undefined && params.minPrice > 0) {
    where.push("price >= ?");
    args.push(params.minPrice);
  }
  if (params.maxPrice !== undefined && params.maxPrice > 0) {
    where.push("price <= ?");
    args.push(params.maxPrice);
  }
  if (params.minRating !== undefined && params.minRating > 0) {
    where.push("rating >= ?");
    args.push(params.minRating);
  }
  if (params.assuredOnly) {
    where.push("is_assured = 1");
  }
  if (params.openBoxOnly) {
    where.push("is_open_box_eligible = 1");
  }

  const whereSql = where.join(" AND ");
  const orderArgs: (string | number)[] = [];
  let orderSql = "featured_rank DESC, rating DESC, id ASC";
  if (tokens.length > 0 && (!params.sort || params.sort === "relevance")) {
    const prefix = `${qLower}%`;
    const wordBoundary = `% ${qLower}%`;
    const contains = `%${qLower}%`;
    orderSql = `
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
      rating DESC,
      id ASC
    `;
    orderArgs.push(prefix, prefix, wordBoundary, contains);
  }
  switch (params.sort) {
    case "price_asc":
      orderSql = "price ASC, id ASC";
      break;
    case "price_desc":
      orderSql = "price DESC, id ASC";
      break;
    case "rating":
      orderSql = "rating DESC, rating_count DESC";
      break;
    case "discount":
      orderSql = "discount_percent DESC, rating DESC";
      break;
    case "newest":
      orderSql = "id DESC";
      break;
  }

  const page = Math.max(1, params.page || 1);
  const limit = Math.min(60, Math.max(1, params.limit || 24));
  const offset = (page - 1) * limit;

  const countRow = db
    .prepare(`SELECT COUNT(*) as total FROM products WHERE ${whereSql}`)
    .get(...args) as { total: number };

  const items = toPlainList(
    db
      .prepare(`SELECT * FROM products WHERE ${whereSql} ORDER BY ${orderSql} LIMIT ? OFFSET ?`)
      .all(...args, ...orderArgs, limit, offset) as unknown as ProductRow[]
  );

  // Available brands in current scope (ignoring brand filter so checkboxes stay visible)
  const brandWhere = where.filter((w) => !w.startsWith("brand IN")).join(" AND ");
  const brandArgs = args.filter((_, idx) => {
    // rebuild cleanly without brand args
    void idx;
    return true;
  });
  void brandArgs;
  const scopeWhere: string[] = ["active = 1"];
  const scopeArgs: (string | number)[] = [];
  if (params.category) {
    scopeWhere.push("category_slug = ?");
    scopeArgs.push(params.category);
  }
  if (params.subcategory) {
    scopeWhere.push("subcategory_slug = ?");
    scopeArgs.push(params.subcategory);
  }
  if (tokens.length > 0) {
    for (const tok of tokens) {
      const term = `%${tok}%`;
      scopeWhere.push("(title LIKE ? OR brand LIKE ? OR tags LIKE ?)");
      scopeArgs.push(term, term, term);
    }
    if (deviceKeywordIntent && !accessoryIntent) {
      scopeWhere.push("subcategory_slug != 'mobile-accessories'");
    }
  }
  const availableBrands = toPlainList(
    db
      .prepare(
        `SELECT brand, COUNT(*) as cnt FROM products WHERE ${scopeWhere.join(" AND ")} GROUP BY brand ORDER BY cnt DESC, brand ASC LIMIT 24`
      )
      .all(...scopeArgs) as { brand: string; cnt: number }[]
  );
  void brandWhere;

  return {
    items,
    total: countRow.total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(countRow.total / limit)),
    brands: availableBrands,
  };
}

export function getProductBySlug(slug: string) {
  const db = getDb();
  const rawProduct = db
    .prepare("SELECT * FROM products WHERE slug = ? AND active = 1")
    .get(slug) as ProductRow | undefined;
  if (!rawProduct) return null;
  const product = toPlain(rawProduct);

  const rawCategory = db
    .prepare("SELECT * FROM categories WHERE slug = ?")
    .get(product.category_slug) as CategoryRow | undefined;
  const rawSubcategory = db
    .prepare("SELECT * FROM subcategories WHERE slug = ?")
    .get(product.subcategory_slug) as SubcategoryRow | undefined;
  const category = rawCategory ? toPlain(rawCategory) : undefined;
  const subcategory = rawSubcategory ? toPlain(rawSubcategory) : undefined;

  let reviews = toPlainList(
    db
      .prepare("SELECT * FROM reviews WHERE product_slug = ? ORDER BY helpful_count DESC, id DESC LIMIT 20")
      .all(slug) as Array<{
      id: number;
      user_name: string;
      city: string;
      rating: number;
      title: string;
      comment: string;
      verified_purchase: number;
      helpful_count: number;
      created_at: string;
    }>
  );

  if (reviews.length === 0) {
    reviews = [
      {
        id: 1,
        user_name: "Siddharth Rao",
        city: "Bengaluru",
        rating: 5,
        title: "Genuine quality & quick delivery",
        comment: `Purchased ${product.title} on ShopMitra. Packing was intact and value for money is unmatched.`,
        verified_purchase: 1,
        helpful_count: 14,
        created_at: "2026-12-10 14:20:00",
      },
      {
        id: 2,
        user_name: "Neha Kapoor",
        city: "New Delhi",
        rating: 4,
        title: "Good build and authentic warranty",
        comment: `Works exactly as specified. Instant bank discount made it a steal deal!`,
        verified_purchase: 1,
        helpful_count: 7,
        created_at: "2026-12-12 09:45:00",
      },
    ];
  }

  let questions = toPlainList(
    db
      .prepare("SELECT * FROM questions WHERE product_slug = ? ORDER BY helpful_count DESC, id DESC LIMIT 15")
      .all(slug) as Array<{
      id: number;
      question: string;
      answer: string;
      asked_by: string;
      answered_by: string;
      helpful_count: number;
    }>
  );

  if (questions.length === 0) {
    questions = [
      {
        id: 1,
        question: "Does this come with an official GST invoice and warranty?",
        answer: `Yes! All MitraAssured orders include a GST tax invoice and ${product.warranty}.`,
        asked_by: "Rahul M.",
        answered_by: product.seller_name,
        helpful_count: 11,
      },
    ];
  }

  const similar = toPlainList(
    db
      .prepare(
        "SELECT * FROM products WHERE subcategory_slug = ? AND slug != ? AND active = 1 ORDER BY featured_rank DESC, rating DESC LIMIT 8"
      )
      .all(product.subcategory_slug, slug) as unknown as ProductRow[]
  );

  return { product, category, subcategory, reviews, questions, similar };
}
