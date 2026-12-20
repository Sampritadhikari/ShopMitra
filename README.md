# ShopMitra — Full-Stack Indian E-Commerce Marketplace

ShopMitra is a full-stack Indian e-commerce marketplace inspired by Flipkart's multi-portal architecture, styled in a **Royal Deep Emerald (`#064E3B`) & Champagne Gold (`#D4AF37`)** luxury palette, with Indian Rupee (`₹`) pricing, multi-gateway checkout, **MitraKart Logistics**, **Open-Box Delivery (OBD)** OTP verification, and a **Seller Hub & Admin Console**.

## Features

- **Storefront & 3-Row Header**: Brand switcher (`ShopMitra` / `Travel`), live GPS + Indian pincode delivery location selector (Kolkata, Bengaluru, Mumbai, New Delhi, Hyderabad, Pune, Chennai, Ahmedabad), live product autocomplete, and 14-category navigation strip with subcategory mega-menus.
- **3,570 INR Products Across 9 Categories & 34 Subcategories**: Minimum 105 items per subcategory stored in SQLite (`node:sqlite`), complete with brand/price/rating/MitraAssured/Open-Box filters, sorting, pagination, specifications, reviews, and Q&A.
- **OTP & Role Authentication**: Mobile/Email 6-digit OTP verification + password authentication with per-user salted `scrypt` hashing (`crypto.scryptSync`) and SHA-256 hashed session tokens.
- **4-Step Checkout & Real Payment Gateway**: Live database-backed promo coupons, MitraCoins redemption, plus dual-mode **Razorpay Standard Checkout** (`RAZORPAY_KEY_ID`/`RAZORPAY_KEY_SECRET`) and built-in HMAC-SHA256 **ShopMitra SecurePay Gateway** (`UPI` QR & VPA, Luhn-validated `CARD`/`EMI`, `NETBANKING`, `WALLET`), alongside 3-digit verified `COD` backed by `payment_transactions`.
- **100% Dynamic Data Surfaces**: Live Indian pincode serviceability hubs (`/api/serviceability`), database-driven delivery cities & storefront highlights (`/api/storefront`), live review star-rating distribution histograms, persistent Recently Viewed shelf (`/api/products?slugs=...`), and live Flight Routes & PNR Booking (`/api/travel`).
- **Order Confirmation Email & Mobile SMS Alerts (`/api/notifications`)**: Automatically dispatches itemized order details, AWB tracking, payment reference, and customer OBD OTPs to the signed-in customer's email and mobile number (`SMTP`/`nodemailer` or `Resend` for Email, `Fast2SMS` or `Twilio` for SMS, with full persistent dispatch receipt history viewable on `/checkout`, `/orders`, and `/admin`).
- **Customer Tracking & MitraKart Delivery Portal (`/orders` & `/delivery`)**: 8-stage shipment pipeline, chronological hub logs, printable GST invoice, and strict **Open-Box Delivery 4-digit OTP** verification (delivery executives never receive the customer's OBD OTP from the API).
- **Seller Hub & Admin Portal (`/admin`)**: GMV KPIs, proportional category & live INR revenue bars, subcategory counts, Payment Gateway transactions ledger, order confirmation & rider assignment, storefront banner/highlight toggles, 3,570+ catalog editor, coupon manager, and security audit log.

## Security Hardening

- **Passwords & Tokens**: Per-user 16-byte random salt + `scrypt` (`N=16384, r=8, p=1`), `crypto.timingSafeEqual`, CSPRNG `crypto.randomBytes` / `crypto.randomInt`, and SHA-256 hashed sessions & OTP digests stored in SQLite.
- **Brute-Force & Rate Limiting**: Sliding-window rate limiter on `/api/auth`, `/api/orders`, `/api/geocode`, `/api/products/[slug]`, and OBD OTP checks, plus 5-attempt OTP challenge lockout.
- **CSRF & IDOR Protection**: `Origin` / `Sec-Fetch-Site` validation on all state-mutating API endpoints; PII and `obd_otp` redaction on public AWB tracking and rider endpoints.
- **HTTP Security Headers**: `Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Strict-Transport-Security`, `Referrer-Policy`, and `Permissions-Policy`.

## Local Setup

```bash
npm install
npm run seed
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000).

### Demo Accounts (Local Testing)
- **Customer**: `aarav@shopmitra.in` / `mitra123` (or Mobile `9876543210` via OTP)
- **Admin / Seller Hub**: `admin@shopmitra.in` / `admin123` (`/admin`)
- **MitraKart Delivery Executive**: `delivery@shopmitra.in` / `delivery123` (`/delivery`)
