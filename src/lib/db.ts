import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";

const SOURCE_DB_DIR = path.join(process.cwd(), "data");
const SOURCE_DB_PATH = path.join(SOURCE_DB_DIR, "shopmitra.db");
const IS_VERCEL = Boolean(process.env.VERCEL);
const DB_PATH = IS_VERCEL ? "/tmp/shopmitra.db" : SOURCE_DB_PATH;

declare global {
  var __shopmitraDb: DatabaseSync | undefined;
  var __shopmitraDbReady: boolean | undefined;
}

export function getDb(): DatabaseSync {
  if (!globalThis.__shopmitraDb) {
    if (IS_VERCEL) {
      if (!fs.existsSync(DB_PATH) && fs.existsSync(SOURCE_DB_PATH)) {
        fs.copyFileSync(SOURCE_DB_PATH, DB_PATH);
      }
    } else if (!fs.existsSync(SOURCE_DB_DIR)) {
      fs.mkdirSync(SOURCE_DB_DIR, { recursive: true });
    }
    const db = new DatabaseSync(DB_PATH);
    db.exec("PRAGMA journal_mode = WAL;");
    db.exec("PRAGMA foreign_keys = ON;");
    db.exec("PRAGMA busy_timeout = 5000;");
    globalThis.__shopmitraDb = db;
  }
  if (!globalThis.__shopmitraDbReady) {
    initSchema(globalThis.__shopmitraDb);
    globalThis.__shopmitraDbReady = true;
  }
  return globalThis.__shopmitraDb;
}

export function initSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS subcategories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_slug TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      image TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (category_slug) REFERENCES categories(slug) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sku TEXT UNIQUE NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      brand TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      subcategory_slug TEXT NOT NULL,
      price INTEGER NOT NULL,
      mrp INTEGER NOT NULL,
      discount_percent INTEGER NOT NULL DEFAULT 0,
      rating REAL NOT NULL DEFAULT 4.3,
      rating_count INTEGER NOT NULL DEFAULT 120,
      review_count INTEGER NOT NULL DEFAULT 18,
      stock INTEGER NOT NULL DEFAULT 50,
      is_assured INTEGER NOT NULL DEFAULT 1,
      is_open_box_eligible INTEGER NOT NULL DEFAULT 0,
      delivery_days INTEGER NOT NULL DEFAULT 2,
      warranty TEXT NOT NULL DEFAULT '1 Year Brand Warranty',
      return_policy TEXT NOT NULL DEFAULT '7 Days Replacement Policy',
      seller_name TEXT NOT NULL DEFAULT 'MitraRetail Official',
      seller_rating REAL NOT NULL DEFAULT 4.8,
      image TEXT NOT NULL,
      gallery_json TEXT NOT NULL DEFAULT '[]',
      highlights_json TEXT NOT NULL DEFAULT '[]',
      specs_json TEXT NOT NULL DEFAULT '{}',
      variants_json TEXT NOT NULL DEFAULT '[]',
      offers_json TEXT NOT NULL DEFAULT '[]',
      tags TEXT NOT NULL DEFAULT '',
      featured_rank INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_products_cat ON products(category_slug, active);
    CREATE INDEX IF NOT EXISTS idx_products_subcat ON products(subcategory_slug, active);
    CREATE INDEX IF NOT EXISTS idx_products_price ON products(price);
    CREATE INDEX IF NOT EXISTS idx_products_brand ON products(brand);
    CREATE INDEX IF NOT EXISTS idx_products_featured ON products(featured_rank DESC, rating DESC);

    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_slug TEXT NOT NULL,
      user_name TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT 'Bengaluru',
      rating INTEGER NOT NULL,
      title TEXT NOT NULL,
      comment TEXT NOT NULL,
      verified_purchase INTEGER NOT NULL DEFAULT 1,
      helpful_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_slug);

    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_slug TEXT NOT NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      asked_by TEXT NOT NULL,
      answered_by TEXT NOT NULL,
      helpful_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_questions_product ON questions(product_slug);

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT UNIQUE,
      email TEXT UNIQUE,
      password_hash TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'customer',
      mitra_coins INTEGER NOT NULL DEFAULT 250,
      is_crown_member INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS otp_challenges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      identifier TEXT NOT NULL,
      otp_code TEXT NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TEXT NOT NULL,
      verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_otp_identifier ON otp_challenges(identifier);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      actor_id INTEGER,
      target TEXT NOT NULL DEFAULT '',
      ip TEXT NOT NULL DEFAULT '',
      details TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);

    CREATE TABLE IF NOT EXISTS addresses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL,
      pincode TEXT NOT NULL,
      locality TEXT NOT NULL,
      address_line TEXT NOT NULL,
      city TEXT NOT NULL,
      state TEXT NOT NULL,
      landmark TEXT NOT NULL DEFAULT '',
      address_type TEXT NOT NULL DEFAULT 'Home',
      is_default INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS wishlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, product_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      session_key TEXT NOT NULL,
      product_id INTEGER NOT NULL,
      variant TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_cart_session ON cart_items(session_key);
    CREATE INDEX IF NOT EXISTS idx_cart_user ON cart_items(user_id);

    CREATE TABLE IF NOT EXISTS coupons (
      code TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      discount_type TEXT NOT NULL,
      discount_value INTEGER NOT NULL,
      min_order INTEGER NOT NULL DEFAULT 0,
      max_discount INTEGER NOT NULL DEFAULT 5000,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_number TEXT UNIQUE NOT NULL,
      awb_number TEXT UNIQUE NOT NULL,
      user_id INTEGER NOT NULL,
      shipping_address_json TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      discount_total INTEGER NOT NULL DEFAULT 0,
      coupon_code TEXT NOT NULL DEFAULT '',
      delivery_fee INTEGER NOT NULL DEFAULT 0,
      platform_fee INTEGER NOT NULL DEFAULT 5,
      coins_used INTEGER NOT NULL DEFAULT 0,
      total_amount INTEGER NOT NULL,
      payment_method TEXT NOT NULL,
      payment_status TEXT NOT NULL DEFAULT 'PAID',
      payment_ref TEXT NOT NULL DEFAULT '',
      delivery_status TEXT NOT NULL DEFAULT 'ORDER_PLACED',
      is_open_box INTEGER NOT NULL DEFAULT 0,
      obd_otp TEXT NOT NULL DEFAULT '',
      obd_verified INTEGER NOT NULL DEFAULT 0,
      obd_notes TEXT NOT NULL DEFAULT '',
      assigned_agent_id INTEGER,
      assigned_agent_name TEXT NOT NULL DEFAULT '',
      assigned_agent_phone TEXT NOT NULL DEFAULT '',
      current_hub TEXT NOT NULL DEFAULT 'Bengaluru Mother Hub (BLR-01)',
      estimated_delivery TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(delivery_status);

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      product_slug TEXT NOT NULL,
      title TEXT NOT NULL,
      brand TEXT NOT NULL,
      image TEXT NOT NULL,
      variant TEXT NOT NULL DEFAULT '',
      quantity INTEGER NOT NULL,
      unit_price INTEGER NOT NULL,
      mrp INTEGER NOT NULL,
      seller_name TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS delivery_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      status TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      hub_location TEXT NOT NULL,
      actor_name TEXT NOT NULL DEFAULT 'MitraKart System',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_delivery_events_order ON delivery_events(order_id, id ASC);

    CREATE TABLE IF NOT EXISTS banners (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      badge TEXT NOT NULL,
      cta_text TEXT NOT NULL,
      cta_href TEXT NOT NULL,
      image TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS service_cities (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      city TEXT NOT NULL,
      pincode TEXT UNIQUE NOT NULL,
      state TEXT NOT NULL,
      hub_name TEXT NOT NULL,
      delivery_days INTEGER NOT NULL DEFAULT 2,
      cod_available INTEGER NOT NULL DEFAULT 1,
      obd_available INTEGER NOT NULL DEFAULT 1,
      is_popular INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS storefront_highlights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      icon_name TEXT NOT NULL DEFAULT 'shield',
      sort_order INTEGER NOT NULL DEFAULT 0,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS travel_routes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      code TEXT UNIQUE NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      airline TEXT NOT NULL,
      departure_time TEXT NOT NULL,
      arrival_time TEXT NOT NULL,
      cabin TEXT NOT NULL DEFAULT 'Economy',
      price_inr INTEGER NOT NULL,
      discount_text TEXT NOT NULL DEFAULT 'Instant 10% Bank Off',
      seats_left INTEGER NOT NULL DEFAULT 18,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS travel_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pnr TEXT UNIQUE NOT NULL,
      user_id INTEGER,
      route_id INTEGER NOT NULL,
      traveller_name TEXT NOT NULL,
      traveller_count INTEGER NOT NULL DEFAULT 1,
      total_inr INTEGER NOT NULL,
      payment_ref TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'CONFIRMED',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (route_id) REFERENCES travel_routes(id)
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      gateway_order_id TEXT UNIQUE NOT NULL,
      gateway_payment_id TEXT NOT NULL DEFAULT '',
      gateway_signature TEXT NOT NULL DEFAULT '',
      provider TEXT NOT NULL DEFAULT 'shopmitra_pg',
      user_id INTEGER NOT NULL,
      amount_inr INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      method TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'CREATED',
      order_number TEXT NOT NULL DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_payment_tx_user ON payment_transactions(user_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      order_id INTEGER,
      order_number TEXT NOT NULL,
      channel TEXT NOT NULL,
      recipient TEXT NOT NULL,
      subject TEXT NOT NULL DEFAULT '',
      body_text TEXT NOT NULL,
      body_html TEXT NOT NULL DEFAULT '',
      provider TEXT NOT NULL DEFAULT 'shopmitra_inbox',
      status TEXT NOT NULL DEFAULT 'DISPATCH_LOGGED',
      provider_message_id TEXT NOT NULL DEFAULT '',
      error_message TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_notifications_order ON notifications(order_number, id DESC);
  `);

  // Safe migration for existing databases
  try {
    db.exec("ALTER TABLE otp_challenges ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;");
  } catch {
    /* column already present */
  }
}
