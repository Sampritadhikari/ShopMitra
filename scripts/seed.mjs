import { DatabaseSync } from "node:sqlite";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const DB_DIR = path.join(process.cwd(), "data");
const DB_PATH = path.join(DB_DIR, "shopmitra.db");
const MANIFEST_PATH = path.join(process.cwd(), "public", "images", "products", "manifest.json");
const CATALOG_ITEMS_PATH = path.join(process.cwd(), "public", "images", "products", "catalog_items.json");

if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
if (fs.existsSync(DB_PATH)) fs.unlinkSync(DB_PATH);
if (fs.existsSync(DB_PATH + "-wal")) fs.unlinkSync(DB_PATH + "-wal");
if (fs.existsSync(DB_PATH + "-shm")) fs.unlinkSync(DB_PATH + "-shm");

const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

// Create schema matching src/lib/db.ts
db.exec(`
  CREATE TABLE categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE subcategories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_slug TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    image TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 0,
    FOREIGN KEY (category_slug) REFERENCES categories(slug) ON DELETE CASCADE
  );
  CREATE TABLE products (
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
  CREATE INDEX idx_products_cat ON products(category_slug, active);
  CREATE INDEX idx_products_subcat ON products(subcategory_slug, active);
  CREATE INDEX idx_products_price ON products(price);
  CREATE INDEX idx_products_brand ON products(brand);
  CREATE INDEX idx_products_featured ON products(featured_rank DESC, rating DESC);

  CREATE TABLE reviews (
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
  CREATE INDEX idx_reviews_product ON reviews(product_slug);

  CREATE TABLE questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_slug TEXT NOT NULL,
    question TEXT NOT NULL,
    answer TEXT NOT NULL,
    asked_by TEXT NOT NULL,
    answered_by TEXT NOT NULL,
    helpful_count INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_questions_product ON questions(product_slug);

  CREATE TABLE users (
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
  CREATE TABLE sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );
  CREATE TABLE otp_challenges (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    identifier TEXT NOT NULL,
    otp_code TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_otp_identifier ON otp_challenges(identifier);

  CREATE TABLE audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    action TEXT NOT NULL,
    actor_id INTEGER,
    target TEXT NOT NULL DEFAULT '',
    ip TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX idx_audit_created ON audit_logs(created_at DESC);
  CREATE TABLE addresses (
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
  CREATE TABLE wishlist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(user_id, product_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );
  CREATE TABLE cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    session_key TEXT NOT NULL,
    product_id INTEGER NOT NULL,
    variant TEXT NOT NULL DEFAULT '',
    quantity INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
  );
  CREATE TABLE coupons (
    code TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    discount_type TEXT NOT NULL,
    discount_value INTEGER NOT NULL,
    min_order INTEGER NOT NULL DEFAULT 0,
    max_discount INTEGER NOT NULL DEFAULT 5000,
    active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE orders (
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
  CREATE TABLE order_items (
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
  CREATE TABLE delivery_events (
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
  CREATE TABLE banners (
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
  CREATE TABLE service_cities (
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
  CREATE TABLE storefront_highlights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    subtitle TEXT NOT NULL,
    icon_name TEXT NOT NULL DEFAULT 'shield',
    sort_order INTEGER NOT NULL DEFAULT 0,
    active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE travel_routes (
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
  CREATE TABLE travel_bookings (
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
  CREATE TABLE payment_transactions (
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
  CREATE INDEX idx_payment_tx_user ON payment_transactions(user_id, created_at DESC);
  CREATE TABLE notifications (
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
  CREATE INDEX idx_notifications_user ON notifications(user_id, created_at DESC);
  CREATE INDEX idx_notifications_order ON notifications(order_number, id DESC);
`);

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf-8"));
const catalogItems = fs.existsSync(CATALOG_ITEMS_PATH)
  ? JSON.parse(fs.readFileSync(CATALOG_ITEMS_PATH, "utf-8"))
  : {};

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 }).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

const CATEGORIES = [
  {
    slug: "mobiles",
    name: "Mobiles & Tablets",
    description: "5G Smartphones, Tablets, Keypad Phones & Fast GaN Accessories",
    image: "/images/products/smartphones.jpg",
    subcategories: [
      { slug: "smartphones", name: "Smartphones", desc: "Flagship, 5G & camera smartphones with Open-Box Delivery" },
      { slug: "feature-phones", name: "Feature Phones", desc: "4G UPI keypad phones & ultra-long battery handsets" },
      { slug: "tablets", name: "Tablets", desc: "Pro OLED tablets, learning pads & stylus-ready slates" },
      { slug: "mobile-accessories", name: "Mobile Accessories", desc: "GaN fast chargers, MagSafe cases & 20000mAh power banks" },
    ],
  },
  {
    slug: "electronics",
    name: "Electronics",
    description: "Laptops, ANC Audio, AMOLED Smartwatches & Mirrorless Cameras",
    image: "/images/products/laptops.jpg",
    subcategories: [
      { slug: "laptops", name: "Laptops & Desktops", desc: "Ultrabooks, creator notebooks & RTX gaming laptops" },
      { slug: "audio", name: "Audio & Headphones", desc: "ANC over-ear headphones, TWS earbuds & Bluetooth speakers" },
      { slug: "smartwatches", name: "Smartwatches & Wearables", desc: "AMOLED GPS calling smartwatches & fitness trackers" },
      { slug: "cameras", name: "Cameras & Accessories", desc: "Mirrorless cameras, 4K action cams, gimbals & tripods" },
    ],
  },
  {
    slug: "appliances",
    name: "TVs & Appliances",
    description: "4K QLED TVs, 5-Star Inverter ACs, Fridges & Front-Load Washers",
    image: "/images/products/televisions.jpg",
    subcategories: [
      { slug: "televisions", name: "Smart TVs", desc: "4K QLED, OLED & Google TV cinema screens" },
      { slug: "air-conditioners", name: "Air Conditioners", desc: "5-Star dual inverter split ACs with copper condenser" },
      { slug: "refrigerators", name: "Refrigerators", desc: "Convertible frost-free double-door & side-by-side fridges" },
      { slug: "washing-machines", name: "Washing Machines & Kitchen", desc: "AI front-load washers, microwaves & air fryers" },
    ],
  },
  {
    slug: "fashion",
    name: "Fashion",
    description: "Men's Ethnic & Casuals, Women's Sarees, Footwear & Luxury Watches",
    image: "/images/products/womens-clothing.jpg",
    subcategories: [
      { slug: "mens-clothing", name: "Men's Topwear & Ethnic", desc: "Silk kurtas, linen shirts, blazers & relaxed denim" },
      { slug: "womens-clothing", name: "Women's Ethnic & Western", desc: "Banarasi sarees, Anarkali kurtis, dresses & co-ords" },
      { slug: "footwear", name: "Footwear", desc: "Running shoes, chunky sneakers, leather loafers & heels" },
      { slug: "fashion-accessories", name: "Watches, Bags & Eyewear", desc: "Chronograph watches, leather totes, luggage & aviators" },
    ],
  },
  {
    slug: "home-furniture",
    name: "Home & Furniture",
    description: "Solid Wood Sofas, Orthopedic Mattresses, Decor & Triply Cookware",
    image: "/images/products/living-room-2.jpg",
    subcategories: [
      { slug: "living-room", name: "Sofas & Living Room", desc: "Sheesham sofas, velvet sectionals, recliners & TV consoles" },
      { slug: "bedroom", name: "Beds & Mattresses", desc: "Orthopedic memory foam mattresses, hydraulic beds & wardrobes" },
      { slug: "home-decor", name: "Home Decor & Lighting", desc: "Chandeliers, brass lamps, handwoven rugs & wall art" },
      { slug: "kitchen-dining", name: "Kitchen & Dining", desc: "Triply steel cookware, opalware dinner sets & insulated flasks" },
    ],
  },
  {
    slug: "beauty-toys",
    name: "Beauty, Toys & Sports",
    description: "Clinical Skincare, Luxury Perfumes, Building Toys & Pro Cricket",
    image: "/images/products/makeup-fragrances.jpg",
    subcategories: [
      { slug: "skincare-grooming", name: "Skincare & Grooming", desc: "Active serums, SPF sunscreens, trimmers & stylers" },
      { slug: "makeup-fragrances", name: "Makeup & Fragrances", desc: "Matte lipsticks, EDP perfumes, foundations & gift boxes" },
      { slug: "toys-baby", name: "Toys & Baby Care", desc: "STEM building blocks, die-cast racers, wooden toys & strollers" },
      { slug: "sports-fitness", name: "Sports & Fitness", desc: "English willow bats, graphite rackets, dumbbells & cycles" },
    ],
  },
  {
    slug: "grocery",
    name: "Grocery (MitraMart)",
    description: "Basmati Rice, Unpolished Pulses, Cold-Pressed Oils & Household Care",
    image: "/images/products/staples.jpg",
    subcategories: [
      { slug: "staples", name: "Staples, Rice & Oils", desc: "Aged basmati rice, sharbati atta, dals, oils & dry fruits" },
      { slug: "snacks-beverages", name: "Snacks & Beverages", desc: "Assam gold tea, artisanal roast coffee, namkeen & chocolates" },
      { slug: "dairy-breakfast", name: "Dairy & Breakfast", desc: "A2 cow ghee, rolled oats, peanut butter, honey & muesli" },
      { slug: "household-cleaning", name: "Household & Cleaning", desc: "Matic liquid detergents, disinfectants & dishwash gels" },
    ],
  },
  {
    slug: "books-stationery",
    name: "Books & Stationery",
    description: "Bestselling Fiction, Wealth & Self-Help, UPSC/JEE Prep & Fountain Pens",
    image: "/images/products/fiction-books.jpg",
    subcategories: [
      { slug: "fiction-books", name: "Fiction & Literature", desc: "Indian mythology, literary novels, thrillers & world classics" },
      { slug: "non-fiction", name: "Self-Help & Business", desc: "Personal finance, psychology, startup playbooks & biographies" },
      { slug: "exam-prep", name: "Academic & Exam Prep", desc: "UPSC CSE, JEE Advanced, NEET UG, GATE & CAT guides" },
      { slug: "stationery", name: "Office & Art Supplies", desc: "Luxury fountain pens, hardbound journals, calculators & paints" },
    ],
  },
  {
    slug: "auto",
    name: "Auto & 2 Wheelers",
    description: "ISI Helmets, Car Dashcams, Riding Gear & Electric Two-Wheelers",
    image: "/images/products/auto-accessories.jpg",
    subcategories: [
      { slug: "auto-accessories", name: "Auto Accessories & Helmets", desc: "ISI helmets, 4K dashcams, tyre inflators & car care" },
      { slug: "two-wheelers", name: "2 Wheelers & EV Scooters", desc: "City electric scooters, commuter bikes & booking vouchers" },
    ],
  },
];

// Rich authentic catalog blueprints per subcategory (each generates 105 distinct items!)
const BLUEPRINTS = {
  smartphones: {
    count: 105,
    obd: 1,
    warranty: "1 Year Manufacturer Warranty for Phone & 6 Months for In-Box Accessories",
    returnPolicy: "7 Days Service Center Replacement",
    brands: ["Apple", "Samsung", "OnePlus", "Xiaomi", "Vivo", "Oppo", "Realme", "Motorola", "Nothing", "Google", "iQOO", "POCO"],
    models: [
      "iPhone 16 Pro", "Galaxy S24 Ultra 5G", "OnePlus 13R 5G", "Xiaomi 14 Civi", "Vivo V40 Pro 5G",
      "Oppo Reno 12 Pro", "Realme GT 6T 5G", "Motorola Edge 50 Pro", "Nothing Phone (2a) Plus", "Pixel 9 5G",
      "iQOO Neo 9 Pro", "POCO X6 Pro 5G", "Galaxy A55 5G", "Redmi Note 14 Pro+ 5G", "OnePlus Nord 4 5G"
    ],
    variants: ["8GB / 128GB", "8GB / 256GB", "12GB / 256GB", "12GB / 512GB", "16GB / 512GB"],
    colors: ["Emerald Titanium", "Obsidian Black", "Champagne Gold", "Glacier Silver", "Midnight Teal", "Pearl Ivory", "Sapphire Slate"],
    basePrice: [13999, 134900],
    highlights: (m, v, c) => [
      `${v} Storage | Expandable Virtual RAM Support`,
      `6.7-inch 120Hz LTPO AMOLED ProMotion Display`,
      `50MP OIS Flagship Triple Camera with 4K 60fps Video`,
      `5500mAh All-Day Battery with SuperVOOC / MagSafe Fast Charge`,
      `Eligible for ShopMitra Open-Box Delivery Verification`,
    ],
    specs: (b, m, v, c) => ({
      "Brand": b,
      "Model Name": m,
      "Color": c,
      "RAM & Storage": v,
      "Network": "5G Dual SIM (SA/NSA), Wi-Fi 6E, NFC",
      "Display": "6.7 inch 1.5K AMOLED, 120Hz, Gorilla Glass Victus 2",
      "Processor": "Octa-Core Flagship 4nm 5G Chipset",
      "Rear Camera": "50MP Primary OIS + 50MP Telephoto + 12MP Ultra-Wide",
      "Battery": "5500 mAh with Fast Charging Adapter in Box",
    }),
  },
  "feature-phones": {
    count: 105,
    obd: 0,
    warranty: "1 Year Brand Replacement Warranty",
    returnPolicy: "7 Days Replacement Policy",
    brands: ["Nokia", "JioBharat", "Lava", "Itel", "Samsung", "Micromax", "Karbonn"],
    models: ["2660 Flip 4G", "3210 Classic 4G", "B2 4G UPI", "A5 Pro Dual SIM", "Magic X2", "Guru Music 2", "Hero Power+", "K3 Star 4G", "110 4G", "Flip Fold 2"],
    variants: ["1000mAh", "1750mAh", "2500mAh Battery", "4G + UPI Pay"],
    colors: ["Obsidian Black", "Forest Green", "Champagne Gold", "Royal Slate", "Ruby Red"],
    basePrice: [949, 4499],
    highlights: (m, v, c) => [`Crisp 2.4-inch QVGA Display`, `Inbuilt Scan & Pay UPI Support`, `${v} Long-Lasting Battery (Up to 18 Days Standby)`, `Wireless FM Radio & Powerful LED Torch`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Color": c, "Edition": v, "SIM Type": "Dual SIM (4G/2G)", "Audio": "3.5mm Jack + Loud Speaker", "Languages": "22 Indian Languages Supported" }),
  },
  tablets: {
    count: 105,
    obd: 1,
    warranty: "1 Year Domestic Warranty",
    returnPolicy: "7 Days Service Center Replacement",
    brands: ["Apple", "Samsung", "OnePlus", "Xiaomi", "Lenovo", "Realme", "Honor"],
    models: ["iPad Air M2", "Galaxy Tab S9 FE+", "OnePlus Pad 2", "Xiaomi Pad 7", "Lenovo Tab P12", "iPad 10th Gen", "Galaxy Tab A9+", "Realme Pad X", "Honor Pad 9"],
    variants: ["6GB / 128GB Wi-Fi", "8GB / 256GB Wi-Fi", "8GB / 256GB 5G", "12GB / 512GB Wi-Fi+5G"],
    colors: ["Space Grey", "Emerald Mist", "Champagne Silver", "Midnight Graphite"],
    basePrice: [12999, 99900],
    highlights: (m, v, c) => [`11.5-inch 2.8K Dolby Vision Display`, `${v} Configuration`, `Quad Stereo Speakers with Dolby Atmos`, `Low-Latency Stylus & Magnetic Keyboard Compatible`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Variant": v, "Color": c, "Display": "11.5 inch 120Hz Eye-Care IPS/OLED", "Battery": "8800 mAh with 45W Fast Charge", "OS": "Latest PadOS / Android Tablet Edition" }),
  },
  "mobile-accessories": {
    count: 105,
    obd: 0,
    warranty: "1 Year Brand Warranty",
    returnPolicy: "7 Days Replacement Policy",
    brands: ["Anker", "Belkin", "Spigen", "Stuffcool", "Ambrane", "Portronics", "DailyObjects", "boAt"],
    models: ["65W GaN III Dual-Port Charger", "20000mAh 65W PD Power Bank", "MagSafe Aramid Armor Case", "100W Braided Type-C Cable", "15W Qi2 Magnetic Car Mount", "Tempered Privacy Glass Pro", "3-in-1 Foldable Desk Dock"],
    variants: ["Standard Edition", "Pro GaN Edition", "Pack of 2", "1.5m Braided"],
    colors: ["Matte Obsidian", "Forest Olive", "Champagne Gold", "Translucent Frost"],
    basePrice: [349, 4999],
    highlights: (m, v, c) => [`BIS Certified Surge & Thermal Protection`, `Universal USB-C PD 3.0 & PPS Fast Charging`, `${v} — ${c} Finish`, `Ultra-Compact Travel Friendly Build`],
    specs: (b, m, v, c) => ({ "Brand": b, "Product": m, "Edition": v, "Color": c, "Certification": "BIS & RoHS Certified", "Compatibility": "iPhone, Android, Laptops & Tablets" }),
  },
  laptops: {
    count: 105,
    obd: 1,
    warranty: "1 Year Onsite Brand Warranty",
    returnPolicy: "7 Days Replacement for Manufacturing Defects",
    brands: ["Apple", "HP", "Dell", "Lenovo", "ASUS", "Acer", "MSI"],
    models: ["MacBook Air M3", "HP Victus Gaming", "Lenovo IdeaPad Slim 5", "Dell Inspiron 14 Plus", "ASUS Vivobook S15 OLED", "Lenovo LOQ RTX 4060", "Acer Nitro V", "HP Pavilion Aero", "ASUS ROG Zephyrus G14", "Dell XPS 13"],
    variants: ["16GB / 512GB SSD", "16GB / 1TB SSD", "24GB / 1TB SSD", "32GB / 1TB RTX"],
    colors: ["Midnight Emerald", "Starlight Silver", "Obsidian Slate", "Platinum Grey"],
    basePrice: [32990, 194900],
    highlights: (m, v, c) => [`${v} NVMe PCIe 4.0`, `Anti-Glare FHD+/OLED Display with 100% sRGB`, `Backlit Keyboard, Wi-Fi 6 & FHD Privacy Webcam`, `Pre-loaded Licensed OS & Productivity Suite`, `Open-Box Delivery Verification Included`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Memory & Storage": v, "Color": c, "Display": "14 / 15.6 inch IPS/OLED 300-500 Nits", "Ports": "Thunderbolt 4 / USB-C, HDMI 2.1, Audio Jack", "Weight": "1.24 kg - 2.1 kg" }),
  },
  audio: {
    count: 105,
    obd: 1,
    warranty: "1 Year Domestic Warranty",
    returnPolicy: "7 Days Replacement Policy",
    brands: ["Sony", "JBL", "Bose", "Marshall", "Sennheiser", "boAt", "OnePlus", "Nothing", "Apple"],
    models: ["WH-1000XM5 ANC", "QuietComfort Ultra", "Major V Wireless", "Tune 770NC", "Airdopes Supreme TWS", "Buds Pro 3", "Ear (a) ANC", "Flip 6 Waterproof Speaker", "Cinema SB270 Soundbar", "Accentum Plus"],
    variants: ["Bluetooth 5.3", "45dB Hybrid ANC", "Spatial Audio Edition", "60H Battery Pack"],
    colors: ["Charcoal Gold", "Emerald Pine", "Warm Cream", "Obsidian Black"],
    basePrice: [1199, 34990],
    highlights: (m, v, c) => [`Industry-Leading Active Noise Cancellation (${v})`, `40mm Custom Dynamic Drivers with Hi-Res LDAC`, `Dual-Device Multipoint Pairing & Fast USB-C Charge`, `Crystal Clear AI Quad-Mic Calling`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Variant": v, "Color": c, "Connectivity": "Bluetooth 5.3 + 3.5mm Aux", "Battery Life": "Up to 50 Hours Playback", "Water Resistance": "IPX5 Splash Resistant" }),
  },
  smartwatches: {
    count: 105,
    obd: 1,
    warranty: "1 Year Brand Warranty",
    returnPolicy: "7 Days Replacement Policy",
    brands: ["Apple", "Samsung", "Garmin", "Amazfit", "Noise", "Fire-Boltt", "Titan", "boAt"],
    models: ["Watch Series 10", "Galaxy Watch 7", "GTR 4 AMOLED", "ColorFit Ultra 3", "Celestor Smart", "Invincible Plus", "Venu 3 GPS", "Lunar Pro Calling", "Watch Ultra Titanium"],
    variants: ["42mm GPS", "46mm Bluetooth Calling", "46mm LTE + GPS", "49mm Titanium"],
    colors: ["Emerald Band", "Obsidian Titanium", "Champagne Milanese", "Ivory Leather"],
    basePrice: [1499, 79900],
    highlights: (m, v, c) => [`1.45-inch Always-On AMOLED Display (1000 Nits)`, `24/7 Heart Rate, SpO2, Sleep & Stress Tracking`, `${v} with Clear Single-Chip Bluetooth Calling`, `5ATM Swimproof & 100+ Sports Modes`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Size & Type": v, "Strap": c, "Water Rating": "IP68 / 5ATM", "Battery": "Up to 10 Days Typical Use" }),
  },
  cameras: {
    count: 105,
    obd: 1,
    warranty: "2 Years Official India Warranty",
    returnPolicy: "7 Days Service Center Replacement",
    brands: ["Canon", "Sony", "Nikon", "Fujifilm", "GoPro", "DJI", "Insta360", "Godox"],
    models: ["EOS R50 Mirrorless", "Alpha ILCE-6700", "Z50 II Creator Kit", "X-S20 Vlogger", "HERO13 Black", "Osmo Pocket 3", "X4 8K 360 Cam", "EOS R10 18-150mm", "Mini 3 Creator Combo"],
    variants: ["Body Only", "18-45mm Kit Lens", "Creator Mic + Tripod Bundle", "Dual Battery Combo"],
    colors: ["Matte Graphite Black", "Classic Silver-Black"],
    basePrice: [3999, 189990],
    highlights: (m, v, c) => [`4K 60fps 10-Bit Cinema Recording`, `Fast Hybrid Eye-Detection Autofocus`, `${v} Complete Pack`, `Built-in Wi-Fi & Bluetooth Instant Transfer`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Bundle": v, "Sensor": "24.2MP APS-C / Full-Frame CMOS", "Video": "4K UHD Slow-Motion", "Mount": "Mirrorless / Action Mount" }),
  },
  televisions: {
    count: 105,
    obd: 1,
    warranty: "2 Years Comprehensive Panel Warranty",
    returnPolicy: "10 Days Brand Replacement",
    brands: ["Samsung", "LG", "Sony", "Xiaomi", "TCL", "Hisense", "Vu", "OnePlus"],
    models: ["Bravia 3 4K Google TV", "QLED C655 Pro", "OLED evo C4", "Crystal 4K Vivid", "X Pro QLED Series", "U7N Mini-LED", "Masterpiece Glo QLED", "Y1S Pro 4K"],
    variants: ["32 inch HD Ready", "43 inch 4K UHD", "55 inch 4K QLED", "65 inch 4K OLED"],
    colors: ["Bezel-Less Obsidian", "Brushed Titanium"],
    basePrice: [12999, 179990],
    highlights: (m, v, c) => [`${v} Dolby Vision Atmos Cinema Panel`, `120Hz MEMC Smooth Motion & ALLM Game Mode`, `Google TV OS with Hands-Free Voice Remote`, `Free Wall Mount Installation Included`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Screen Size": v, "Sound": "30W - 40W Dolby Atmos Speakers", "Connectivity": "3x HDMI 2.1, 2x USB, Dual-Band Wi-Fi", "Refresh Rate": "60Hz / 120Hz VRR" }),
  },
  "air-conditioners": {
    count: 105,
    obd: 1,
    warranty: "1 Year Product + 10 Years Compressor Warranty",
    returnPolicy: "10 Days Installation / Replacement Guarantee",
    brands: ["Daikin", "LG", "Voltas", "Blue Star", "Carrier", "Lloyd", "Panasonic", "Hitachi"],
    models: ["Split Inverter 5-Star", "AI Dual Inverter Convertible 6-in-1", "Maha-Adjustable Inverter", "Flexicool Hybrid AC", "MirAIe Smart Wi-Fi AC", "Heavy Duty Tropical AC"],
    variants: ["1.0 Ton 3 Star", "1.5 Ton 3 Star", "1.5 Ton 5 Star", "2.0 Ton 5 Star"],
    colors: ["Pearl White + Champagne", "Frost White"],
    basePrice: [28990, 62990],
    highlights: (m, v, c) => [`${v} Energy Efficient Inverter Compressor`, `100% Copper Condenser with Anti-Corrosive Blue Fin`, `55°C Extreme Summer Cooling & PM 2.5 Filter`, `6-in-1 Convertible Tonnage Control`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Capacity": v, "Refrigerant": "Eco-Friendly R32", "Noise Level": "31 dB Whisper Quiet", "Condenser": "100% Grooved Copper" }),
  },
  refrigerators: {
    count: 105,
    obd: 1,
    warranty: "1 Year Comprehensive + 20 Years Digital Inverter Compressor",
    returnPolicy: "10 Days Replacement Guarantee",
    brands: ["Samsung", "LG", "Whirlpool", "Haier", "Godrej", "Bosch", "IFB"],
    models: ["Convertible 5-in-1 Frost Free", "Smart Inverter DoorCooling+", "Intellifresh Twin Cooling", "3-Star Bottom Mounted", "Side-by-Side Family Hub", "Eon Valor Direct Cool"],
    variants: ["192L Single Door", "260L Double Door", "325L Convertible", "630L Side-by-Side"],
    colors: ["Brushed Steel", "Matte Obsidian", "Emerald Glass", "Elegant Inox"],
    basePrice: [14490, 108990],
    highlights: (m, v, c) => [`${v} Spacious Storage with Toughened Glass Shelves`, `Smart Digital Inverter for 50% Power Savings`, `15 Days Farm-Fresh Moisture Retention`, `Stabilizer-Free Operation (100V - 300V)`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Capacity": v, "Finish": c, "Cooling": "Multi Air Flow Frost Free", "Shelves": "3 Toughened Spill-Proof Glass" }),
  },
  "washing-machines": {
    count: 105,
    obd: 1,
    warranty: "2 Years Comprehensive + 10 Years Motor Warranty",
    returnPolicy: "10 Days Replacement Guarantee",
    brands: ["LG", "Bosch", "IFB", "Samsung", "Whirlpool", "Haier", "Philips", "Prestige"],
    models: ["AI Direct Drive Front Load", "Serie 6 EcoSilence Wash", "Senator Executive Steam", "EcoBubble Smart Wash", "360° Bloomwash Top Load", "Digital Air Fryer 6.2L", "28L Convection Microwave"],
    variants: ["6.5 kg Top Load", "7.0 kg Front Load", "8.0 kg AI Steam", "9.0 kg Washer Dryer"],
    colors: ["Middle Black", "Platinum Silver", "Pearl Ivory"],
    basePrice: [4499, 64990],
    highlights: (m, v, c) => [`${v} Capacity for Indian Families`, `In-Built Heater & 60°C Hygiene Steam Wash`, `1400 RPM High-Speed Spin Drying`, `Smart Diagnosis & Child Lock Safety`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Capacity": v, "Finish": c, "Motor": "Inverter Direct Drive", "Programs": "14 Wash Cycles incl. Quick 15" }),
  },
  "mens-clothing": {
    count: 105,
    obd: 0,
    warranty: "Brand Quality Assured",
    returnPolicy: "10 Days Easy Return & Size Exchange",
    brands: ["Fabindia", "Manyavar", "Allen Solly", "Peter England", "U.S. Polo Assn.", "Levi's", "Raymond", "Rare Rabbit", "Roadster"],
    models: ["Linen Mandarin Collar Kurta", "Egyptian Cotton Formal Shirt", "Classic Pique Polo T-Shirt", "Chikankari Festive Kurta Set", "Tailored Wool-Blend Blazer", "511 Slim Tapered Jeans", "Relaxed Chino Trousers", "Quilted Nehru Jacket"],
    variants: ["Size S (38)", "Size M (40)", "Size L (42)", "Size XL (44)", "Size XXL (46)"],
    colors: ["Royal Emerald", "Ivory Cream", "Midnight Navy", "Charcoal", "Sand Beige", "Wine Maroon"],
    basePrice: [649, 7999],
    highlights: (m, v, c) => [`100% Breathable Long-Staple Natural Fabric`, `Tailored Indian Comfort Fit (${v})`, `Pre-Washed Colorfast Finish in ${c}`, `Machine Wash Gentle / Dry Clean Friendly`],
    specs: (b, m, v, c) => ({ "Brand": b, "Style": m, "Size": v, "Color": c, "Fabric": "Pure Cotton / Linen / Silk Blend", "Occasion": "Festive, Office & Casual" }),
  },
  "womens-clothing": {
    count: 105,
    obd: 0,
    warranty: "Brand Quality Assured",
    returnPolicy: "10 Days Easy Return & Size Exchange",
    brands: ["Biba", "W for Woman", "Aurelia", "Libas", "Soch", "Nalli", "Fabindia", "Global Desi", "Vero Moda"],
    models: ["Banarasi Silk Zari Saree", "Embroidered Anarkali Kurta Set", "Chanderi Festive Suit with Dupatta", "Floral Linen Midi Dress", "Tailored Co-ord Blazer Set", "Kanjivaram Temple Border Saree", "Velvet Zardozi Kurta", "Pleated Georgette Saree"],
    variants: ["Size XS", "Size S", "Size M", "Size L", "Size XL", "Free Size (6.3m)"],
    colors: ["Emerald & Gold", "Champagne Rose", "Crimson Velvet", "Teal Peacock", "Ivory Zari"],
    basePrice: [799, 16999],
    highlights: (m, v, c) => [`Handcrafted Artisan Weave & Zari Detailing`, `Includes Matching Blouse Piece / Dupatta`, `Breathable Soft Lining (${v})`, `Curated Festive & Everyday Wardrobe Edit`],
    specs: (b, m, v, c) => ({ "Brand": b, "Apparel": m, "Size": v, "Shade": c, "Fabric": "Pure Silk / Cotton Cambric / Georgette", "Wash Care": "Dry Clean / Cold Gentle Wash" }),
  },
  footwear: {
    count: 105,
    obd: 0,
    warranty: "90 Days Brand Sole Warranty",
    returnPolicy: "10 Days Free Size Exchange",
    brands: ["Nike", "Adidas", "Puma", "Skechers", "Campus", "Bata", "Metro", "Woodland", "Crocs"],
    models: ["Air Zoom Pegasus Running", "Ultraboost Light Sneakers", "Velocity Nitro 3", "Arch Fit Slip-On", "Classic Suede Loafers", "Handcrafted Leather Juttis", "Block Heel Sandals", "Trail Trek Boots"],
    variants: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10"],
    colors: ["Obsidian White", "Emerald Gum", "Tan Cognac", "Champagne Beige"],
    basePrice: [799, 13995],
    highlights: (m, v, c) => [`Responsive Dual-Density EVA Cushioned Midsole`, `Breathable Engineered Mesh / Full-Grain Leather`, `High-Traction Anti-Skid Rubber Outsole`, `Ergonomic Arch Support (${v})`],
    specs: (b, m, v, c) => ({ "Brand": b, "Model": m, "Size": v, "Color": c, "Closure": "Lace-Up / Slip-On", "Weight": "245g Lightweight" }),
  },
  "fashion-accessories": {
    count: 105,
    obd: 0,
    warranty: "2 Years International Brand Warranty",
    returnPolicy: "10 Days Easy Return Policy",
    brands: ["Titan", "Fossil", "Casio", "Fastrack", "Lavie", "American Tourister", "Samsonite", "Ray-Ban", "Vincent Chase"],
    models: ["Edge Ceramic Chronograph Watch", "G-Shock Solar Metal", "Structured Vegan Leather Tote", "Hardside 8-Wheel Cabin Trolley", "Polarized Titanium Aviator Sunglasses", "RFID Full-Grain Wallet & Belt Gift Box"],
    variants: ["Cabin 55cm", "42mm Dial", "Medium Tote", "Standard Fit"],
    colors: ["Champagne Gold", "Forest Green", "Cognac Tan", "Jet Black"],
    basePrice: [699, 22995],
    highlights: (m, v, c) => [`Scratch-Resistant Mineral / Sapphire Glass`, `Precision Craftsmanship in ${c}`, `${v} Everyday & Travel Essential`, `Official Gift Box Packaging Included`],
    specs: (b, m, v, c) => ({ "Brand": b, "Item": m, "Dimension": v, "Finish": c, "Material": "Stainless Steel / Polycarbonate / Vegan Leather" }),
  },
  "living-room": {
    count: 105,
    obd: 0,
    warranty: "3 Years Structural Frame Warranty",
    returnPolicy: "10 Days Replacement for Transit Damage",
    brands: ["Urban Ladder", "Wakefit", "Nilkamal", "HomeTown", "Pepperfry Studio", "Royaloak", "Solimo"],
    models: ["Velvet 3-Seater Chester Sofa", "L-Shaped Modular Sectional", "Sheesham Wood Coffee Table", "Manual Rocking Recliner Chair", "Walnut Minimalist TV Console", "6-Seater Solid Wood Dining Set", "Bookshelf Ladder Unit"],
    variants: ["3-Seater", "L-Shape Left", "Single Recliner", "Compact 4-Ft"],
    colors: ["Forest Emerald Velvet", "Warm Walnut", "Slate Grey", "Sand Linen"],
    basePrice: [5499, 64999],
    highlights: (m, v, c) => [`Kiln-Dried Solid Sheesham & Sal Wood Frame`, `High-Resilience 40-Density Foam Cushioning`, `Stain-Resistant Upholstery in ${c}`, `Free Carpenter Assembly at Doorstep`],
    specs: (b, m, v, c) => ({ "Brand": b, "Furniture": m, "Configuration": v, "Finish": c, "Warranty": "36 Months Against Termites & Frame" }),
  },
  bedroom: {
    count: 105,
    obd: 0,
    warranty: "10 Years Mattress Sagging / Frame Warranty",
    returnPolicy: "100-Night Trial / 10 Days Return",
    brands: ["Wakefit", "Sleepwell", "Duroflex", "Kurlon", "Urban Ladder", "Emma", "Nilkamal"],
    models: ["Orthopedic Memory Foam Mattress", "King Hydraulic Storage Bed", "3-Door Sliding Mirror Wardrobe", "Dual-Comfort Flip Mattress", "Sheesham Bedside Table Pair", "Egyptian Cotton 400TC Bedsheet Set"],
    variants: ["Queen (78x60x8 in)", "King (78x72x8 in)", "Single (72x36x6 in)", "King 6-Ft"],
    colors: ["Ivory Quilted", "Natural Teak", "Walnut Matte", "Sage Emerald"],
    basePrice: [2999, 52999],
    highlights: (m, v, c) => [`Next-Gen Spinal Alignment & Zero Partner Disturbance`, `Breathable Tencel Removable Outer Cover`, `${v} Precision Sizing`, `Termite-Resistant Engineered / Solid Wood`],
    specs: (b, m, v, c) => ({ "Brand": b, "Item": m, "Size": v, "Color": c, "Density": "High-Resilience Ortho Foam + Memory Layer" }),
  },
  "home-decor": {
    count: 105,
    obd: 0,
    warranty: "1 Year Electrical / Craft Warranty",
    returnPolicy: "7 Days Easy Return Policy",
    brands: ["Chumbak", "Jaipur Rugs", "Homesake", "Philips Hue", "Craftsman India", "Whispering Homes", "Aura"],
    models: ["Hand-Tufted Persian Carpet", "Antique Brass Urli Floating Bowl", "Nordic Tripod Floor Lamp", "Handcrafted Ceramic Vase Trio", "Framed Gold-Foil Mandala Wall Art", "Smart RGBIC LED Strip & Bulb Kit", "Blackout Velvet Curtains Pair"],
    variants: ["5x7 Ft", "Set of 3", "Warm 3000K", "7-Ft Door Pair"],
    colors: ["Emerald & Brass", "Champagne Gold", "Terracotta Ivory", "Matte Black"],
    basePrice: [549, 16999],
    highlights: (m, v, c) => [`Artisan Crafted Indian & Contemporary Design`, `Rich ${c} Finish That Elevates Living Spaces`, `${v} Standard Dimensions`, `Safely Cushion-Packed Against Breakage`],
    specs: (b, m, v, c) => ({ "Brand": b, "Decor": m, "Pack / Size": v, "Finish": c, "Origin": "Handcrafted in India" }),
  },
  "kitchen-dining": {
    count: 105,
    obd: 0,
    warranty: "5 Years Triply Cookware / 1 Year Flask Warranty",
    returnPolicy: "7 Days Replacement Policy",
    brands: ["Milton", "Borosil", "Hawkins", "Prestige", "Meyer", "Vinod", "Cello", "La Opala"],
    models: ["Triply Stainless Steel Kadhai", "36-Piece Opalware Dinner Set", "Thermosteel 1000ml Vacuum Flask", "Pure Copper Hammered Bottle Set", "Cast Iron Pre-Seasoned Skillet", "Borosilicate Glass Airtight Containers", "Svachh Stainless Pressure Cooker"],
    variants: ["24cm / 2.5L", "Set of 6", "36-Piece Set", "3L + 5L Combo"],
    colors: ["Mirror Steel", "Emerald Matte", "Hammered Copper", "Pearl Opal"],
    basePrice: [499, 11499],
    highlights: (m, v, c) => [`100% Food-Grade 304 Stainless Steel / Lead-Free Glass`, `Induction & Gas Stove Compatible Heavy Base`, `24-Hour Hot & Cold Vacuum Insulation`, `Dishwasher Safe & Scratch Resistant`],
    specs: (b, m, v, c) => ({ "Brand": b, "Product": m, "Capacity": v, "Finish": c, "Material": "SS 304 / Borosilicate / Cast Iron" }),
  },
  "skincare-grooming": {
    count: 105,
    obd: 0,
    warranty: "24 Months Shelf Life / 2 Years Groomer Warranty",
    returnPolicy: "Non-Returnable Consumable / 7 Days Sealed Replacement",
    brands: ["Minimalist", "Cetaphil", "Plum", "The Derma Co", "Forest Essentials", "Philips", "Dyson", "Mamaearth"],
    models: ["10% Niacinamide Face Serum", "Gentle Skin Hydrating Cleanser", "SPF 50 PA++++ Invisible Sunscreen", "13-in-1 All-in-One Beard Trimmer", "Airwrap Multi-Styler Complete", "Kumkumadi Saffron Night Elixir", "Vitamin C 15% Glow Booster"],
    variants: ["30ml Dropper", "250ml Pump", "50g Tube", "Pro Cordless Kit"],
    colors: ["Clinical Amber", "Emerald Gold", "Pure Ivory"],
    basePrice: [279, 44900],
    highlights: (m, v, c) => [`Dermatologically Tested & Paraben/Sulphate Free`, `Clinically Proven Active Ingredients`, `${v} Travel-Safe Packaging`, `Suitable for All Indian Skin & Hair Types`],
    specs: (b, m, v, c) => ({ "Brand": b, "Formula / Device": m, "Pack Size": v, "Certification": "Cruelty-Free & Clean Beauty Certified" }),
  },
  "makeup-fragrances": {
    count: 105,
    obd: 0,
    warranty: "36 Months Shelf Life",
    returnPolicy: "Sealed Pack Return Only",
    brands: ["Lakme", "Maybelline", "MAC", "Kay Beauty", "Sugar", "Skinn by Titan", "Bella Vita", "Ajmal"],
    models: ["9to5 Primer Matte Lipstick", "Sky High Waterproof Mascara", "Raw & Celeste EDP Perfume", "Oud Royal Luxury Attar EDP", "SuperStay 24H Full-Coverage Foundation", "12-Shade Velvet Eyeshadow Palette", "Festive Bridal Glow Gift Box"],
    variants: ["100ml Eau De Parfum", "4.2g Bullet", "30ml Pump", "Luxury Gift Duo"],
    colors: ["Ruby Rose", "Nude Caramel", "Emerald Oud", "Champagne Shimmer"],
    basePrice: [299, 8999],
    highlights: (m, v, c) => [`Long-Wearing 12-Hour Transfer-Proof Formula`, `IFRA-Certified Fine French Fragrance Oils`, `Enriched with Vitamin E & Jojoba`, `${v} — ${c}`],
    specs: (b, m, v, c) => ({ "Brand": b, "Product": m, "Size": v, "Shade / Scent": c, "Finish": "Velvet Matte / Long-Lasting EDP" }),
  },
  "toys-baby": {
    count: 105,
    obd: 0,
    warranty: "BIS Toy Safety Certified",
    returnPolicy: "7 Days Easy Return Policy",
    brands: ["LEGO", "Hot Wheels", "Fisher-Price", "Funskool", "Pampers", "Chicco", "Shumee", "Mee Mee"],
    models: ["Technic Supercar Building Set", "5-Car Die-Cast Track Pack", "Wooden Montessori Activity Cube", "Musical Kick & Play Piano Gym", "Premium Pant-Style Diapers Mega Box", "Foldable Travel Baby Stroller", "RC 4x4 Rock Crawler"],
    variants: ["650 Pieces", "Age 3+ Years", "Pack of 128", "0-36 Months"],
    colors: ["Multi-Color Bright", "Natural Beechwood", "Emerald Slate"],
    basePrice: [349, 17999],
    highlights: (m, v, c) => [`BIS Certified Non-Toxic & BPA-Free Materials`, `Boosts STEM Motor Skills & Creative Play`, `Smooth Rounded Child-Safe Edges`, `Ideal Birthday & Festive Gift (${v})`],
    specs: (b, m, v, c) => ({ "Brand": b, "Toy / Gear": m, "Spec": v, "Safety": "IS 9873 & EN-71 Certified" }),
  },
  "sports-fitness": {
    count: 105,
    obd: 0,
    warranty: "6 Months Brand Warranty",
    returnPolicy: "7 Days Replacement Policy",
    brands: ["SG", "MRF", "Yonex", "Nivia", "Domyos", "Strauss", "Lifelong", "Hero"],
    models: ["Grade-1 English Willow Cricket Bat", "Astrox Graphite Badminton Racket", "20kg Adjustable Cast Iron Dumbbell Set", "6mm Anti-Skid Cork Yoga Mat", "27.5T Alloy Mountain Bicycle", "Storm Pro FIFA Match Football", "Motorized Folding Home Treadmill"],
    variants: ["Short Handle (SH)", "4U G4 Strung", "20kg Set", "21-Speed Gear"],
    colors: ["Emerald Matte", "Carbon Black", "Natural Willow"],
    basePrice: [499, 32999],
    highlights: (m, v, c) => [`Tournament Grade Build & Balanced Sweet Spot`, `Sweat-Resistant Ergonomic Pro Grip`, `${v} Competition Spec`, `Tested for High-Intensity Daily Training`],
    specs: (b, m, v, c) => ({ "Brand": b, "Equipment": m, "Spec": v, "Color": c, "Level": "Intermediate to Pro Match Grade" }),
  },
  staples: {
    count: 105,
    obd: 0,
    warranty: "FSSAI Certified Fresh Stock",
    returnPolicy: "Easy Replacement for Damaged Pack",
    brands: ["India Gate", "Daawat", "Aashirvaad", "Tata Sampann", "Fortune", "Saffola", "Organic Tattva", "Happilo"],
    models: ["Classic Aged Basmati Rice", "Sharbati Select Whole Wheat Atta", "Unpolished Yellow Toor Dal", "Kachi Ghani Mustard Oil", "100% Pure Cold-Pressed Groundnut Oil", "Premium California Almonds", "Whole Kashmiri Saffron & Cashews", "Organic Pink Himalayan Salt"],
    variants: ["1 kg Pouch", "2 kg Value Pack", "5 kg Family Bag", "10 kg Saver Pack"],
    colors: ["Pure Natural"],
    basePrice: [99, 2399],
    highlights: (m, v, c) => [`100% Unpolished & Zero Artificial Preservatives`, `Hygienically Packed with Minimum 6 Months Shelf Life`, `FSSAI Grade-A Sourced from Certified Indian Farms`, `${v} Zip-Lock / Tamper-Proof Pouch`],
    specs: (b, m, v, c) => ({ "Brand": b, "Item": m, "Net Weight": v, "Dietary": "100% Vegetarian, FSSAI Certified" }),
  },
  "snacks-beverages": {
    count: 105,
    obd: 0,
    warranty: "FSSAI Certified Fresh Batch",
    returnPolicy: "Easy Replacement if Sealed Pack Damaged",
    brands: ["Tata Tea", "Blue Tokai", "Nescafe", "Haldiram's", "Paper Boat", "Lindt", "Yoga Bar"],
    models: ["Gold Assam Valley Leaf Tea", "Attikan Estate Arabica Roast Coffee", "Roasted Peri-Peri Foxnuts (Makhana)", "70% Single-Origin Dark Chocolate", "20g Whey Protein Energy Bars", "Kaju Katli Festive Tin Box", "Classic Bikaneri Bhujia Pack"],
    variants: ["250g Jar", "500g Pack", "Box of 10", "1 kg Value Tin"],
    colors: ["Standard"],
    basePrice: [75, 1399],
    highlights: (m, v, c) => [`Small-Batch Freshly Roasted & Sealed for Aroma`, `Trans-Fat Free Everyday Snacking`, `Rich Source of Natural Antioxidants`, `${v} Stay-Fresh Packaging`],
    specs: (b, m, v, c) => ({ "Brand": b, "Product": m, "Pack Size": v, "Shelf Life": "9 Months from Packaging" }),
  },
  "dairy-breakfast": {
    count: 105,
    obd: 0,
    warranty: "FSSAI Certified Fresh Stock",
    returnPolicy: "Easy Replacement for Damaged Pack",
    brands: ["Amul", "Quaker", "Kellogg's", "Pintola", "Dabur", "Baggry's", "Epigamia"],
    models: ["Pure A2 Bilona Cow Ghee", "100% Wholegrain Rolled Oats", "All-Natural Unsweetened Peanut Butter", "Multigrain Fruit & Nut Muesli", "Raw Himalayan Forest Honey", "Unsweetened Roasted Almond Milk", "Classic Protein Granola"],
    variants: ["500ml Jar", "1 kg Family Pack", "1.2 kg Saver", "1 Litre Tetra"],
    colors: ["Standard"],
    basePrice: [95, 1299],
    highlights: (m, v, c) => [`Zero Added Refined Sugar & Zero Palm Oil`, `High Dietary Fiber & Plant/Dairy Protein`, `Lab-Tested Purity & Traceable Origin`, `${v} Breakfast Essential`],
    specs: (b, m, v, c) => ({ "Brand": b, "Product": m, "Net Weight": v, "Dietary": "Vegetarian, High Protein / Fiber" }),
  },
  "household-cleaning": {
    count: 105,
    obd: 0,
    warranty: "Genuine Sealed Brand Stock",
    returnPolicy: "7 Days Replacement for Leakage",
    brands: ["Surf Excel", "Ariel", "Tide", "Vim", "Lizol", "Dettol", "Harpic", "Origami"],
    models: ["Matic Front Load Liquid Detergent", "3-in-1 Laundry Wash Pods", "Citrus Power Dishwash Gel", "Pine Disinfectant Surface Cleaner", "Antiseptic Liquid Hygiene Pack", "Unbleached Bamboo Kitchen Towels", "Automatic Lavender Air Freshener"],
    variants: ["1 Litre Bottle", "2 Litre Refill", "4 Litre Can", "Pack of 4"],
    colors: ["Standard"],
    basePrice: [115, 1399],
    highlights: (m, v, c) => [`Kills 99.9% Germs & Tough Grease in 1 Wash`, `Low-Foam Formula Safe for Washing Machines`, `Pleasant Long-Lasting Essential Oil Fragrance`, `${v} Eco Refill Pack`],
    specs: (b, m, v, c) => ({ "Brand": b, "Cleaner": m, "Quantity": v, "Safety": "Biodegradable Surfactants" }),
  },
  "fiction-books": {
    count: 105,
    obd: 0,
    warranty: "Genuine Publisher Print",
    returnPolicy: "7 Days Replacement for Misprint/Damage",
    brands: ["Penguin India", "HarperCollins", "Bloomsbury", "Rupa Publications", "Hachette India", "Pan Macmillan"],
    models: ["The Palace of Illusions Collector's Ed", "Shadows of Indraprastha", "Midnight at Malabar House", "A Fine Balance Illustrated", "Dune Deluxe Hardcover", "The Silent Patient Thriller", "Ponniyin Selvan Box Set", "Train to Pakistan Heritage Ed"],
    variants: ["Paperback", "Collector's Hardcover", "Boxed Trilogy", "Annotated Edition"],
    colors: ["Print Edition"],
    basePrice: [199, 1399],
    highlights: (m, v, c) => [`Original Unabridged Publisher Edition (${v})`, `80gsm Acid-Free Cream Archival Paper`, `Curated Bookmark Included Inside`, `Bestseller Recommended by Indian Book Clubs`],
    specs: (b, m, v, c) => ({ "Publisher": b, "Title": m, "Format": v, "Language": "English", "Pages": "340 - 620 Pages" }),
  },
  "non-fiction": {
    count: 105,
    obd: 0,
    warranty: "Genuine Publisher Print",
    returnPolicy: "7 Days Replacement Policy",
    brands: ["Penguin Random House", "Jaico Publishing", "Portfolio", "Simon & Schuster", "Westland"],
    models: ["Atomic Habits Mastery Edition", "The Psychology of Money", "India's Century Economic Playbook", "Zero to One Startup Guide", "Think Straight & Deep Work", "Wings of Fire Autobiography", "Rich Dad Poor Dad Updated", "Meditations Leatherbound"],
    variants: ["Paperback", "Deluxe Hardcover", "Combo Pack of 2"],
    colors: ["Print Edition"],
    basePrice: [229, 1499],
    highlights: (m, v, c) => [`100% Authentic Hologram-Verified Print`, `Sharp Typography on Cream Paper (${v})`, `Actionable Frameworks for Career & Wealth`, `Top-Rated Business & Self-Growth Read`],
    specs: (b, m, v, c) => ({ "Publisher": b, "Title": m, "Binding": v, "Language": "English", "Category": "Finance, Productivity & Biography" }),
  },
  "exam-prep": {
    count: 105,
    obd: 0,
    warranty: "Latest 2026-27 Syllabus Edition",
    returnPolicy: "7 Days Replacement Policy",
    brands: ["Arihant", "Disha Publications", "Oswaal Books", "McGraw Hill", "Pearson", "MTG", "Made Easy"],
    models: ["Indian Polity UPSC CSE 7th Ed", "24 Years JEE Main & Advanced Solved", "NEET UG Complete NCERT Fingertips", "Quantitative Aptitude for CAT", "Data Structures & System Design Prep", "30 Years UPSC Prelims Topicwise", "GATE Computer Science Handbook"],
    variants: ["2026 Edition Paperback", "Combo Set of 3 Books", "With Online Mock QR"],
    colors: ["Print Edition"],
    basePrice: [275, 3299],
    highlights: (m, v, c) => [`Updated Strictly for Latest 2026-27 Exam Pattern`, `Chapterwise Trend Analysis & 3000+ Solved MCQs`, `Includes Mind Maps & Revision Cheat Sheets`, `${v} Authentic Publisher Print`],
    specs: (b, m, v, c) => ({ "Publisher": b, "Book": m, "Edition": v, "Exam": "UPSC / JEE / NEET / GATE / CAT" }),
  },
  stationery: {
    count: 105,
    obd: 0,
    warranty: "1 Year Nib / Mechanism Warranty",
    returnPolicy: "7 Days Replacement Policy",
    brands: ["Parker", "Lamy", "Classmate", "Brustro", "Casio", "Faber-Castell", "Camlin", "Cross"],
    models: ["Vector Gold Trim Fountain Pen", "Safari Matte Charcoal Pen", "120gsm Dotted Vegan Leather Journal", "fx-991CW Scientific Calculator", "48-Shade Dual-Tip Brush Pen Set", "Magnetic Brass Desk Organizer", "Artists Watercolor 300gsm Pad"],
    variants: ["Fine Nib + 2 Cartridges", "A5 Hardbound (240p)", "Set of 48", "Executive Gift Box"],
    colors: ["Emerald Gold", "Obsidian Matte", "Classic Ivory"],
    basePrice: [165, 6499],
    highlights: (m, v, c) => [`Smooth Skip-Free Ink Flow / Bleed-Proof Paper`, `Ergonomic Weighted Grip for Long Writing`, `Refillable Eco-Conscious Cartridge System`, `${v} — ${c}`],
    specs: (b, m, v, c) => ({ "Brand": b, "Product": m, "Pack": v, "Finish": c, "Usage": "Office, Architecture, Sketching & Students" }),
  },
  "auto-accessories": {
    count: 105,
    obd: 0,
    warranty: "1 Year Brand Warranty & ISI Certified",
    returnPolicy: "7 Days Replacement Policy",
    brands: ["Steelbird", "Vega", "Studds", "70mai", "Michelin", "Bosch", "3M Auto", "Portronics"],
    models: ["Full-Face Aerodynamic Helmet", "A500S Dual-Channel Dashcam", "Digital Cordless Tyre Inflator", "Magnetic Car Phone Cradle", "Microfiber & Ceramic Wax Detailing Kit", "HEPA Car Air Purifier", "All-Weather 7D Floor Mats"],
    variants: ["Size M (58cm)", "Size L (60cm)", "Pro 12V Kit", "Universal Fit"],
    colors: ["Matte Obsidian", "Emerald Racing", "Carbon Grey", "Champagne Trim"],
    basePrice: [499, 14999],
    highlights: (m, v, c) => [`ISI / DOT Safety Certified High-Impact Build`, `Weatherproof UV-Resistant ${c} Finish`, `${v} Easy Installation`, `Engineered for Indian Highway & City Rides`],
    specs: (b, m, v, c) => ({ "Brand": b, "Product": m, "Fit / Spec": v, "Finish": c, "Certification": "IS 4151 / RoHS Approved" }),
  },
  "two-wheelers": {
    count: 105,
    obd: 1,
    warranty: "3 Years Battery & Vehicle Warranty",
    returnPolicy: "Dealership Delivery & Ex-Showroom Booking",
    brands: ["Ather", "Ola Electric", "TVS iQube", "Bajaj Chetak", "Hero Vida", "Honda Activa", "Yamaha", "Royal Enfield"],
    models: ["Rizta Family EV Scooter", "S1 Pro Gen 2 Electric", "iQube ST 5.1 kWh", "Chetak Urbane TecPac", "Vida V2 Pro", "Activa 125 H-Smart", "Aerox 155 Maxi Scooter", "Hunter 350 Metro"],
    variants: ["Standard Range (110 km)", "Long Range (160 km)", "Disc Brake Alloy", "Booking Voucher + Delivery"],
    colors: ["Emerald Matte", "Obsidian Black", "Champagne Pearl", "Satin Slate"],
    basePrice: [49999, 169990],
    highlights: (m, v, c) => [`${v} Certified Indian Range & Performance`, `Fast Home Portable Charger & Regenerative Braking`, `7-inch Smart TFT Cluster with Turn-by-Turn Navigation`, `Doorstep RTO & Insurance Assistance via ShopMitra`],
    specs: (b, m, v, c) => ({ "Brand": b, "Vehicle": m, "Edition": v, "Color": c, "Warranty": "36 Months / 40,000 km" }),
  },
};

// Insert Categories & Subcategories
const insertCat = db.prepare(
  "INSERT INTO categories (slug, name, description, image, sort_order) VALUES (?, ?, ?, ?, ?)"
);
const insertSub = db.prepare(
  "INSERT INTO subcategories (category_slug, slug, name, description, image, sort_order) VALUES (?, ?, ?, ?, ?, ?)"
);

CATEGORIES.forEach((cat, cIdx) => {
  const firstSubImgs = manifest[cat.subcategories[0].slug] || [];
  const catImg = firstSubImgs[0] || cat.image;
  insertCat.run(cat.slug, cat.name, cat.description, catImg, cIdx + 1);
  cat.subcategories.forEach((sub, sIdx) => {
    const imgs = manifest[sub.slug] || [catImg];
    insertSub.run(cat.slug, sub.slug, sub.name, sub.desc, imgs[0], sIdx + 1);
  });
});

// Seed 105+ distinct products per subcategory (32 * 105 = 3,360 products!)
const insertProduct = db.prepare(`
  INSERT INTO products (
    sku, slug, title, brand, category_slug, subcategory_slug,
    price, mrp, discount_percent, rating, rating_count, review_count,
    stock, is_assured, is_open_box_eligible, delivery_days,
    warranty, return_policy, seller_name, seller_rating,
    image, gallery_json, highlights_json, specs_json, variants_json, offers_json,
    tags, featured_rank, active
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
`);

const insertReview = db.prepare(`
  INSERT INTO reviews (product_slug, user_name, city, rating, title, comment, verified_purchase, helpful_count)
  VALUES (?, ?, ?, ?, ?, ?, 1, ?)
`);

const insertQuestion = db.prepare(`
  INSERT INTO questions (product_slug, question, answer, asked_by, answered_by, helpful_count)
  VALUES (?, ?, ?, ?, ?, ?)
`);

const SELLERS = ["MitraRetail Official", "SuperComNet Retail", "TrueCom India", "KuberCart Enterprises", "OmniTech Retail Pvt Ltd"];
const REVIEWER_NAMES = ["Rohan Kulkarni", "Ananya Iyer", "Vikram Malhotra", "Sneha Deshmukh", "Karthik Nair", "Meera Joshi", "Arjun Verma", "Pooja Reddy"];
const CITIES = ["Bengaluru", "Mumbai", "New Delhi", "Hyderabad", "Pune", "Chennai", "Kolkata", "Jaipur"];

const BANK_OFFERS = [
  "Bank Offer: 10% Instant Discount on HDFC & ICICI Credit Cards up to ₹2,000",
  "Bank Offer: Extra 5% Unlimited Cashback on ShopMitra Axis Bank Card",
  "Partner Offer: Buy now & get ₹500 MitraCoins bonus on Crown Membership",
  "No Cost EMI available on orders above ₹3,000 across leading banks",
];

let totalProducts = 0;
let skuCounter = 100001;

db.exec("BEGIN TRANSACTION;");

for (const cat of CATEGORIES) {
  for (const sub of cat.subcategories) {
    const bp = BLUEPRINTS[sub.slug];
    const catalogModels = catalogItems[sub.slug] && catalogItems[sub.slug].length > 0
      ? catalogItems[sub.slug]
      : (manifest[sub.slug] || [cat.image]).map((img, idx) => ({
          image: img,
          brand: bp.brands[idx % bp.brands.length],
          model: bp.models[idx % bp.models.length],
          priceRange: null,
        }));
    const targetCount = bp.count; // 105 per subcategory

    for (let i = 0; i < targetCount; i++) {
      const modelEntry = catalogModels[i % catalogModels.length];
      const round = Math.floor(i / catalogModels.length);
      const brand = (modelEntry.brand || bp.brands[i % bp.brands.length]).trim();
      const rawModel = (modelEntry.model || bp.models[i % bp.models.length]).trim();
      const cleanBaseTitle = rawModel.toLowerCase().startsWith(brand.toLowerCase())
        ? rawModel
        : `${brand} ${rawModel}`;

      const variant = bp.variants[(i + round) % bp.variants.length];
      const color = bp.colors[(i + round * 2) % bp.colors.length];
      const editionSuffix = round > 0 ? `, Edition ${round + 1}` : "";
      const title = `${cleanBaseTitle} (${color}, ${variant}${editionSuffix})`;

      const [minP, maxP] = modelEntry.priceRange && modelEntry.priceRange.length === 2
        ? modelEntry.priceRange
        : bp.basePrice;
      const ratio = ((i * 37) % 100) / 100;
      const rawPrice = Math.round((minP + (maxP - minP) * ratio) / 10) * 10 - (minP > 1000 ? 1 : 0);
      const price = Math.max(99, rawPrice);
      const discPct = 10 + ((i * 7) % 48); // 10% to 57% off
      const mrp = Math.round(price / (1 - discPct / 100) / 10) * 10;
      const actualDisc = Math.max(5, Math.round(((mrp - price) / mrp) * 100));

      const rating = Number((3.9 + ((i * 13) % 10) * 0.1).toFixed(1));
      const ratingCount = 45 + ((i * 173) % 18500);
      const reviewCount = Math.max(6, Math.round(ratingCount * 0.14));
      const stock = i % 29 === 0 ? 4 : 18 + ((i * 19) % 120);
      const assured = i % 7 === 0 ? 0 : 1;
      const deliveryDays = 1 + (i % 4);
      const seller = SELLERS[i % SELLERS.length];
      const sellerRating = Number((4.4 + (i % 5) * 0.1).toFixed(1));

      const primaryImg = modelEntry.image;
      const gallery = [primaryImg];
      const sku = `SM-${skuCounter++}`;
      const slug = `${slugify(title)}-${sku.toLowerCase()}`;
      const featuredRank = i < catalogModels.length ? 200 - i : Math.max(0, 60 - round * 5);

      insertProduct.run(
        sku,
        slug,
        title,
        brand,
        cat.slug,
        sub.slug,
        price,
        mrp,
        actualDisc,
        rating,
        ratingCount,
        reviewCount,
        stock,
        assured,
        bp.obd,
        deliveryDays,
        bp.warranty,
        bp.returnPolicy,
        seller,
        sellerRating,
        primaryImg,
        JSON.stringify(gallery),
        JSON.stringify(bp.highlights(rawModel, variant, color)),
        JSON.stringify(bp.specs(brand, rawModel, variant, color)),
        JSON.stringify(bp.variants),
        JSON.stringify(BANK_OFFERS),
        `${cat.name},${sub.name},${brand},${color},${variant}`,
        featuredRank
      );

      // Seed 3 authentic reviews + 2 Q&As for top 6 items per subcategory
      if (i < 6) {
        for (let r = 0; r < 3; r++) {
          const rName = REVIEWER_NAMES[(i + r) % REVIEWER_NAMES.length];
          const rCity = CITIES[(i + r * 2) % CITIES.length];
          const rScore = r === 2 ? 4 : 5;
          const rTitles = [
            "Worth every rupee! Premium finish",
            "Genuine product & super fast MitraKart Open-Box delivery",
            "Great value in Festive Sale, recommended!",
          ];
          const rComments = [
            `Ordered ${cleanBaseTitle} during ShopMitra Festive Sale. Packaging was sealed and delivery executive verified everything cleanly at doorstep. Performance is super smooth.`,
            `Quality is genuinely top-notch for ${price.toLocaleString("en-IN")} INR. Build feels solid, delivery reached within ${deliveryDays} days to ${rCity}.`,
            `Switched from older model and this feels miles ahead. Happy with MitraAssured seller service and instant bank discount.`,
          ];
          insertReview.run(slug, rName, rCity, rScore, rTitles[r], rComments[r], 12 + r * 9 + i);
        }
        insertQuestion.run(
          slug,
          `Is ${cleanBaseTitle} eligible for Open-Box Delivery and GST invoice?`,
          bp.obd
            ? "Yes! This product includes free Open-Box Delivery verification by MitraKart Wishmaster and comes with a downloadable GST tax invoice."
            : "This item includes tamper-evident MitraAssured delivery and an official GST tax invoice in My Orders.",
          REVIEWER_NAMES[i % REVIEWER_NAMES.length],
          seller,
          18 + i
        );
        insertQuestion.run(
          slug,
          `What is included in the box and what is the warranty period?`,
          `Box contains the main unit, official documentation, and standard accessories. Covered by ${bp.warranty}.`,
          REVIEWER_NAMES[(i + 3) % REVIEWER_NAMES.length],
          "ShopMitra Product Specialist",
          9 + i
        );
      }
      totalProducts++;
    }
  }
}

// Seed Hero Banners
const insertBanner = db.prepare(
  "INSERT INTO banners (title, subtitle, badge, cta_text, cta_href, image, sort_order, active) VALUES (?, ?, ?, ?, ?, ?, ?, 1)"
);
insertBanner.run(
  "The Grand Emerald Festive Sale",
  "Up to 60% Off Flagship Tech, Luxury Fashion & Smart Homes + 10% Instant Bank Discount",
  "LIVE NOW • CROWN EARLY ACCESS",
  "Explore Top Deals",
  "/category/mobiles",
  "/images/banners/hero-festive.jpg",
  1
);
insertBanner.run(
  "Next-Gen 5G Smartphones",
  "Starting ₹13,999 • No Cost EMI up to 12 Months • Doorstep Open-Box Verification",
  "FLAGSHIP LAUNCHES",
  "Shop Smartphones",
  "/subcategory/smartphones",
  "/images/banners/hero-mobiles.jpg",
  2
);
insertBanner.run(
  "Couture & Festive Ethnic Edit",
  "Banarasi Silk Sarees, Linen Kurtas & Handcrafted Footwear at Unbeatable Prices",
  "NEW ARRIVALS • MIN 40% OFF",
  "Shop Fashion",
  "/category/fashion",
  "/images/banners/hero-fashion.jpg",
  3
);
insertBanner.run(
  "Upgrade Your Modern Indian Home",
  "4K QLED Smart TVs, 5-Star Inverter ACs & Sheesham Sofas with Free Installation",
  "MEGA APPLIANCE FEST",
  "Shop Appliances",
  "/category/appliances",
  "/images/banners/hero-appliances.jpg",
  4
);

// Seed Coupons
const insertCoupon = db.prepare(
  "INSERT INTO coupons (code, title, discount_type, discount_value, min_order, max_discount, active) VALUES (?, ?, ?, ?, ?, ?, 1)"
);
insertCoupon.run("MITRA500", "Flat ₹500 Off on Orders Above ₹2,999", "flat", 500, 2999, 500);
insertCoupon.run("CROWN10", "10% Instant Off (Up to ₹2,000) for Crown Shoppers", "percent", 10, 1999, 2000);
insertCoupon.run("FIRST200", "Flat ₹200 Off on Your Order Above ₹999", "flat", 200, 999, 200);
insertCoupon.run("FESTIVE15", "15% Festive Bonanza Off (Up to ₹3,500) Above ₹4,999", "percent", 15, 4999, 3500);

// Seed Demo Users
const insertUser = db.prepare(
  "INSERT INTO users (name, phone, email, password_hash, role, mitra_coins, is_crown_member) VALUES (?, ?, ?, ?, ?, ?, ?)"
);
const custRes = insertUser.run("Aarav Sharma", "9876543210", "aarav@shopmitra.in", hashPassword("mitra123"), "customer", 850, 1);
const adminRes = insertUser.run("Priya Nair", "9876500001", "admin@shopmitra.in", hashPassword("admin123"), "admin", 1200, 1);
const delivRes = insertUser.run("Rajesh Kumar", "9876500002", "delivery@shopmitra.in", hashPassword("delivery123"), "delivery", 300, 0);
const deliv2Res = insertUser.run("Suresh Yadav", "9876500003", "suresh.delivery@shopmitra.in", hashPassword("delivery123"), "delivery", 150, 0);

const custId = Number(custRes.lastInsertRowid);
const delivId = Number(delivRes.lastInsertRowid);

// Saved Addresses for Customer
const insertAddr = db.prepare(`
  INSERT INTO addresses (user_id, full_name, phone, pincode, locality, address_line, city, state, landmark, address_type, is_default)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
insertAddr.run(custId, "Aarav Sharma", "9876543210", "560038", "Indiranagar", "Flat 402, Emerald Courtyard, 100 Feet Road", "Bengaluru", "Karnataka", "Near Metro Station", "Home", 1);
insertAddr.run(custId, "Aarav Sharma", "9876543210", "400051", "Bandra Kurla Complex", "Level 8, Crest Tower, G Block", "Mumbai", "Maharashtra", "Opposite Jio World Plaza", "Work", 0);

// Grab sample products for realistic initial orders & wishlist
const samplePhone = db.prepare("SELECT * FROM products WHERE subcategory_slug = 'smartphones' LIMIT 1").get();
const sampleLaptop = db.prepare("SELECT * FROM products WHERE subcategory_slug = 'laptops' LIMIT 1").get();
const sampleKurta = db.prepare("SELECT * FROM products WHERE subcategory_slug = 'mens-clothing' LIMIT 1").get();
const sampleWatch = db.prepare("SELECT * FROM products WHERE subcategory_slug = 'smartwatches' LIMIT 1").get();

db.prepare("INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)").run(custId, sampleLaptop.id);
db.prepare("INSERT INTO wishlist (user_id, product_id) VALUES (?, ?)").run(custId, sampleWatch.id);

const addrJson = JSON.stringify({
  full_name: "Aarav Sharma",
  phone: "9876543210",
  pincode: "560038",
  locality: "Indiranagar",
  address_line: "Flat 402, Emerald Courtyard, 100 Feet Road",
  city: "Bengaluru",
  state: "Karnataka",
  landmark: "Near Metro Station",
  address_type: "Home",
});

const insertOrder = db.prepare(`
  INSERT INTO orders (
    order_number, awb_number, user_id, shipping_address_json,
    subtotal, discount_total, coupon_code, delivery_fee, platform_fee, coins_used, total_amount,
    payment_method, payment_status, payment_ref, delivery_status,
    is_open_box, obd_otp, obd_verified, obd_notes,
    assigned_agent_id, assigned_agent_name, assigned_agent_phone, current_hub, estimated_delivery
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertOrderItem = db.prepare(`
  INSERT INTO order_items (order_id, product_id, product_slug, title, brand, image, variant, quantity, unit_price, mrp, seller_name)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);

const insertEvent = db.prepare(`
  INSERT INTO delivery_events (order_id, status, title, description, hub_location, actor_name)
  VALUES (?, ?, ?, ?, ?, ?)
`);

// Order 1: OUT_FOR_DELIVERY with live Open-Box Delivery OTP 4829 (ready to verify in /delivery!)
const o1 = insertOrder.run(
  "SM202612190101", "MKPC00849201", custId, addrJson,
  samplePhone.price, 500, "MITRA500", 0, 5, 0, Math.max(499, samplePhone.price - 500 + 5),
  "UPI", "PAID", "UPI-435499182734", "OUT_FOR_DELIVERY",
  1, "4829", 0, "",
  delivId, "Rajesh Kumar", "9876500002", "Indiranagar Last-Mile Hub (BLR-IND)", "Today, by 8:00 PM"
);
const o1Id = Number(o1.lastInsertRowid);
insertOrderItem.run(o1Id, samplePhone.id, samplePhone.slug, samplePhone.title, samplePhone.brand, samplePhone.image, "12GB / 256GB", 1, samplePhone.price, samplePhone.mrp, samplePhone.seller_name);
[
  ["ORDER_PLACED", "Order Placed", "Customer placed order via ShopMitra UPI Checkout.", "ShopMitra Cloud", "System"],
  ["CONFIRMED", "Seller Approved", "Order verified and accepted by MitraRetail Official.", "Bengaluru Fulfillment Center", "Seller Hub"],
  ["PACKED", "Packed & Tamper-Seal Applied", "Package packed with Open-Box Delivery seal & shipping label MKPC00849201.", "Bengaluru FC-02", "Warehouse Ops"],
  ["PICKED_UP", "Picked Up by MitraKart", "Shipment handed over to MitraKart Logistics executive.", "Bengaluru FC-02", "MitraKart Linehaul"],
  ["IN_TRANSIT", "Arrived at Bengaluru Mother Hub", "Sorted via automated conveyor at Bengaluru Mother Hub.", "Bengaluru Mother Hub (BLR-01)", "Sortation Scan"],
  ["NEAREST_HUB", "Reached Nearest Delivery Hub", "Package received at Indiranagar Delivery Station.", "Indiranagar Last-Mile Hub (BLR-IND)", "Hub Manager"],
  ["OUT_FOR_DELIVERY", "Out for Open-Box Delivery", "Wishmaster Rajesh Kumar is on the way. Share OBD OTP 4829 ONLY after physical inspection.", "Indiranagar Last-Mile Hub (BLR-IND)", "Rajesh Kumar"],
].forEach(([st, t, d, h, a]) => insertEvent.run(o1Id, st, t, d, h, a));

// Order 2: IN_TRANSIT Laptop
const o2 = insertOrder.run(
  "SM202612190102", "MKPC00849202", custId, addrJson,
  sampleLaptop.price, 2000, "CROWN10", 0, 5, 0, Math.max(999, sampleLaptop.price - 2000 + 5),
  "CARD", "PAID", "CARD-VISA-9941", "IN_TRANSIT",
  1, "7391", 0, "",
  delivId, "Rajesh Kumar", "9876500002", "Pune Regional Sortation Hub (PNQ-01)", "In 2 Days"
);
const o2Id = Number(o2.lastInsertRowid);
insertOrderItem.run(o2Id, sampleLaptop.id, sampleLaptop.slug, sampleLaptop.title, sampleLaptop.brand, sampleLaptop.image, "16GB / 512GB SSD", 1, sampleLaptop.price, sampleLaptop.mrp, sampleLaptop.seller_name);
[
  ["ORDER_PLACED", "Order Placed", "Prepaid order placed via HDFC Visa Credit Card.", "ShopMitra Cloud", "System"],
  ["CONFIRMED", "Seller Confirmed", "Confirmed by SuperComNet Retail.", "Mumbai Bhiwandi FC", "Seller Hub"],
  ["PACKED", "Packed & Serial Number Logged", "IMEI/Serial scanned and tamper-proof box sealed.", "Mumbai Bhiwandi FC", "Warehouse Ops"],
  ["PICKED_UP", "Picked Up by MitraKart", "Dispatched in armored electronics container.", "Mumbai Bhiwandi FC", "Linehaul Fleet"],
  ["IN_TRANSIT", "In Transit to Bengaluru", "Departed Pune Sortation Hub en route to Bengaluru Mother Hub.", "Pune Regional Sortation Hub (PNQ-01)", "Hub Scan"],
].forEach(([st, t, d, h, a]) => insertEvent.run(o2Id, st, t, d, h, a));

// Order 3: ORDER_PLACED (COD order ready for Admin Confirmation & Dispatch!)
const o3 = insertOrder.run(
  "SM202612190103", "MKPC00849203", custId, addrJson,
  sampleKurta.price, 0, "", 40, 5, 0, sampleKurta.price + 45,
  "COD", "COD_PENDING", "COD-VERIFIED-742", "ORDER_PLACED",
  0, "", 0, "",
  null, "", "", "Awaiting Seller Confirmation", "In 3 Days"
);
const o3Id = Number(o3.lastInsertRowid);
insertOrderItem.run(o3Id, sampleKurta.id, sampleKurta.slug, sampleKurta.title, sampleKurta.brand, sampleKurta.image, "Size L (42)", 1, sampleKurta.price, sampleKurta.mrp, sampleKurta.seller_name);
insertEvent.run(o3Id, "ORDER_PLACED", "Order Placed (Cash on Delivery)", "Order confirmed with COD verification. Waiting for seller approval.", "ShopMitra Cloud", "System");

// Order 4: DELIVERED Smartwatch
const o4 = insertOrder.run(
  "SM202612150088", "MKPC00841120", custId, addrJson,
  sampleWatch.price, 200, "FIRST200", 0, 5, 0, Math.max(499, sampleWatch.price - 200 + 5),
  "NETBANKING", "PAID", "NB-SBI-882104", "DELIVERED",
  1, "6150", 1, "Open-Box check completed cleanly. Seal intact, watch powered on.",
  delivId, "Rajesh Kumar", "9876500002", "Indiranagar Last-Mile Hub (BLR-IND)", "Delivered"
);
const o4Id = Number(o4.lastInsertRowid);
insertOrderItem.run(o4Id, sampleWatch.id, sampleWatch.slug, sampleWatch.title, sampleWatch.brand, sampleWatch.image, "46mm Bluetooth Calling", 1, sampleWatch.price, sampleWatch.mrp, sampleWatch.seller_name);
[
  ["ORDER_PLACED", "Order Placed", "Order placed via SBI Net Banking.", "ShopMitra Cloud", "System"],
  ["CONFIRMED", "Seller Approved", "Order confirmed by MitraRetail Official.", "Bengaluru FC-01", "Seller Hub"],
  ["PACKED", "Packed", "Packed in tamper-evident sleeve.", "Bengaluru FC-01", "Warehouse Ops"],
  ["PICKED_UP", "Picked Up", "Picked up by MitraKart Logistics.", "Bengaluru FC-01", "Linehaul Fleet"],
  ["IN_TRANSIT", "Mother Hub Transit", "Processed at Bengaluru Mother Hub.", "Bengaluru Mother Hub (BLR-01)", "Sortation Scan"],
  ["NEAREST_HUB", "At Indiranagar Hub", "Ready for morning route assignment.", "Indiranagar Last-Mile Hub (BLR-IND)", "Hub Manager"],
  ["OUT_FOR_DELIVERY", "Out for Delivery", "Wishmaster Rajesh Kumar out for delivery.", "Indiranagar Last-Mile Hub (BLR-IND)", "Rajesh Kumar"],
  ["DELIVERED", "Delivered (Open-Box Verified)", "Open-Box inspection passed with OTP 6150 verified by customer.", "Indiranagar, Bengaluru", "Rajesh Kumar"],
].forEach(([st, t, d, h, a]) => insertEvent.run(o4Id, st, t, d, h, a));

// Seed Serviceable Indian Cities & Hubs
const insertCity = db.prepare(`
  INSERT INTO service_cities (city, pincode, state, hub_name, delivery_days, cod_available, obd_available, is_popular, sort_order)
  VALUES (?, ?, ?, ?, ?, 1, 1, ?, ?)
`);
[
  ["Kolkata", "700001", "West Bengal", "Kolkata Salt Lake Sortation Hub (CCU-01)", 2, 1, 1],
  ["Bengaluru", "560038", "Karnataka", "Bengaluru Mother Hub (BLR-01)", 1, 1, 1],
  ["Mumbai", "400051", "Maharashtra", "Mumbai Bhiwandi Gateway (BOM-01)", 1, 1, 1],
  ["New Delhi", "110001", "Delhi NCR", "Delhi NCR Okhla Mother Hub (DEL-01)", 1, 1, 1],
  ["Hyderabad", "500081", "Telangana", "Hyderabad Shamshabad FC (HYD-01)", 2, 1, 1],
  ["Pune", "411001", "Maharashtra", "Pune Chakan Sortation Hub (PNQ-01)", 2, 1, 1],
  ["Chennai", "600001", "Tamil Nadu", "Chennai Sriperumbudur Hub (MAA-01)", 2, 1, 1],
  ["Ahmedabad", "380001", "Gujarat", "Ahmedabad Sanand Hub (AMD-01)", 2, 1, 1],
  ["Jaipur", "302001", "Rajasthan", "Jaipur Vishwakarma Hub (JAI-01)", 3, 0, 1],
  ["Lucknow", "226001", "Uttar Pradesh", "Lucknow Amausi Sortation Hub (LKO-01)", 3, 0, 2],
  ["Patna", "800001", "Bihar", "Patna Zero Mile Logistics Hub (PAT-01)", 3, 0, 3],
  ["Kochi", "682001", "Kerala", "Kochi Kalamassery Gateway (COK-01)", 3, 0, 4],
].forEach(([city, pincode, state, hub, days, pop, sort], idx) =>
  insertCity.run(city, pincode, state, hub, days, pop, sort || idx + 1)
);

// Seed Dynamic Storefront Highlights
const insertHighlight = db.prepare(
  "INSERT INTO storefront_highlights (title, subtitle, icon_name, sort_order, active) VALUES (?, ?, ?, ?, 1)"
);
[
  ["Open-Box Delivery", "Inspect high-value tech & appliances before sharing OTP", "shield", 1],
  ["Zero-Fee EMIs & UPI", "Instant bank savings & Razorpay / SecurePay checkout", "credit-card", 2],
  ["MitraAssured Sellers", "100% authentic products shipped from verified hubs", "award", 3],
  ["Crown MitraCoins", "Earn Crown Coins on every order & unlock Priority Support", "coins", 4],
].forEach(([t, s, icon, sort]) => insertHighlight.run(t, s, icon, sort));

// Seed Dynamic Flight & Travel Routes
const insertRoute = db.prepare(`
  INSERT INTO travel_routes (code, origin, destination, airline, departure_time, arrival_time, cabin, price_inr, discount_text, seats_left, active)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
`);
const r1 = insertRoute.run("6E-2041", "Kolkata (CCU)", "Bengaluru (BLR)", "IndiGo", "07:15 AM", "09:55 AM", "Economy", 4899, "Use MITRA500 for ₹500 Off", 14);
insertRoute.run("AI-806", "New Delhi (DEL)", "Mumbai (BOM)", "Air India", "09:30 AM", "11:45 AM", "Economy", 5450, "10% Instant Crown Bank Off", 9);
insertRoute.run("QP-1312", "Bengaluru (BLR)", "Hyderabad (HYD)", "Akasa Air", "01:20 PM", "02:35 PM", "Economy", 3299, "Zero Convenience Fee Today", 22);
insertRoute.run("UK-871", "Mumbai (BOM)", "Goa (GOI)", "Air India", "04:10 PM", "05:25 PM", "Premium Economy", 4199, "Complimentary Meal Included", 7);
insertRoute.run("6E-5218", "Kolkata (CCU)", "New Delhi (DEL)", "IndiGo", "06:45 PM", "09:10 PM", "Economy", 5120, "Up to 250 MitraCoins Back", 16);
insertRoute.run("IX-2714", "Chennai (MAA)", "Kochi (COK)", "Air India Express", "08:05 PM", "09:20 PM", "Economy", 2899, "Festive Flash Fare", 11);

// Seed Sample Flight Booking for Aarav
db.prepare(`
  INSERT INTO travel_bookings (pnr, user_id, route_id, traveller_name, traveller_count, total_inr, payment_ref, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED')
`).run("SMFLT92841", custId, Number(r1.lastInsertRowid), "Aarav Sharma", 1, 4899, "pay_sm_flt92841");

// Seed Payment Transactions matching seeded prepaid orders
const insertTx = db.prepare(`
  INSERT INTO payment_transactions (gateway_order_id, gateway_payment_id, gateway_signature, provider, user_id, amount_inr, currency, method, status, order_number, metadata_json)
  VALUES (?, ?, ?, ?, ?, ?, 'INR', ?, 'CAPTURED', ?, ?)
`);
const o1Total = Math.max(499, samplePhone.price - 500 + 5);
const o2Total = Math.max(999, sampleLaptop.price - 2000 + 5);
const o4Total = Math.max(499, sampleWatch.price - 200 + 5);
insertTx.run("order_sm_12190101", "UPI-435499182734", "sig_verified_0101", "shopmitra_pg", custId, o1Total, "UPI", "SM202612190101", JSON.stringify({ vpa: "aarav@okaxis", channel: "UPI Intent" }));
insertTx.run("order_sm_12190102", "CARD-VISA-9941", "sig_verified_0102", "shopmitra_pg", custId, o2Total, "CARD", "SM202612190102", JSON.stringify({ network: "VISA", last4: "4242" }));
insertTx.run("order_sm_12150088", "NB-SBI-882104", "sig_verified_0088", "shopmitra_pg", custId, o4Total, "NETBANKING", "SM202612150088", JSON.stringify({ bank: "State Bank of India" }));

// Seed Initial Notification Receipts for Order 1
const insertNotif = db.prepare(`
  INSERT INTO notifications (user_id, order_id, order_number, channel, recipient, subject, body_text, provider, status)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'DISPATCH_LOGGED')
`);
insertNotif.run(
  custId,
  o1Id,
  "SM202612190101",
  "EMAIL",
  "aarav@shopmitra.in",
  "ShopMitra Order Confirmed: #SM202612190101 (AWB MKPC00849201)",
  `Hi Aarav Sharma, your ShopMitra order #SM202612190101 (${samplePhone.title}) for ₹${o1Total.toLocaleString("en-IN")} is Out for Open-Box Delivery. AWB: MKPC00849201. Open-Box OTP: 4829.`,
  "shopmitra_inbox"
);
insertNotif.run(
  custId,
  o1Id,
  "SM202612190101",
  "SMS",
  "+919876543210",
  "",
  `ShopMitra: Order #SM202612190101 Out for Delivery! Total: ₹${o1Total.toLocaleString("en-IN")}. Share OBD OTP 4829 only after physical inspection. Track: https://shopmitra-lyart.vercel.app/orders?track=SM202612190101`,
  "shopmitra_sms_log"
);

db.exec("COMMIT;");

const verifyCounts = db.prepare("SELECT subcategory_slug, COUNT(*) as cnt FROM products GROUP BY subcategory_slug").all();
const minCount = Math.min(...verifyCounts.map((r) => r.cnt));
console.log(`Seeded ${totalProducts} products across ${verifyCounts.length} subcategories (min per subcategory: ${minCount}).`);
console.log(`Demo accounts created: Customer(9876543210/mitra123), Admin(admin@shopmitra.in/admin123), Delivery(delivery@shopmitra.in/delivery123)`);
