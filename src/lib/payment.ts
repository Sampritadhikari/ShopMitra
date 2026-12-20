import crypto from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import { sanitizeText, timingSafeEqualStr } from "./security";

function getGatewaySecret(): string {
  return (
    process.env.PAYMENT_HMAC_SECRET ||
    process.env.RAZORPAY_KEY_SECRET ||
    process.env.SESSION_SECRET ||
    "shopmitra-securepay-2026-hmac-key"
  );
}

export function getRazorpayCredentials(): { keyId: string; keySecret: string; enabled: boolean } {
  const keyId = (process.env.RAZORPAY_KEY_ID || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "").trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || "").trim();
  return {
    keyId,
    keySecret,
    enabled: Boolean(keyId && keySecret),
  };
}

export interface GatewaySessionEnvelope {
  gatewayOrderId: string;
  userId: number;
  amountInr: number;
  method: string;
  provider: string;
  metadata: Record<string, unknown>;
  exp: number;
}

export function createGatewaySessionToken(
  gatewayOrderId: string,
  userId: number,
  amountInr: number,
  method = "UPI",
  provider = "shopmitra_pg",
  metadata: Record<string, unknown> = {}
): string {
  const payload: GatewaySessionEnvelope = {
    gatewayOrderId,
    userId,
    amountInr,
    method,
    provider,
    metadata,
    exp: Date.now() + 20 * 60 * 1000,
  };
  const b64 = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const sig = crypto.createHmac("sha256", getGatewaySecret()).update(b64).digest("hex");
  return `${b64}.${sig}`;
}

export function parseAndVerifyGatewaySessionToken(
  gatewayOrderId: string,
  userId: number,
  providedToken: string
): GatewaySessionEnvelope | null {
  if (!providedToken) return null;
  const dot = providedToken.indexOf(".");
  if (dot <= 0) return null;
  const b64 = providedToken.slice(0, dot);
  const sig = providedToken.slice(dot + 1);
  if (!b64 || !sig) return null;
  const expected = crypto.createHmac("sha256", getGatewaySecret()).update(b64).digest("hex");
  if (!timingSafeEqualStr(expected, sig)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(b64, "base64url").toString("utf-8")) as GatewaySessionEnvelope;
    if (
      !decoded ||
      decoded.exp < Date.now() ||
      decoded.gatewayOrderId !== gatewayOrderId ||
      decoded.userId !== userId
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function verifyGatewaySessionToken(
  gatewayOrderId: string,
  userId: number,
  amountInr: number,
  providedToken: string
): boolean {
  const decoded = parseAndVerifyGatewaySessionToken(gatewayOrderId, userId, providedToken);
  if (decoded) {
    return decoded.amountInr === amountInr;
  }
  return false;
}

export function createPaymentVerificationProof(
  gatewayOrderId: string,
  gatewayPaymentId: string,
  userId: number,
  amountInr: number,
  method: string,
  provider: string
): string {
  const payload = {
    t: "pg_paid",
    gatewayOrderId,
    gatewayPaymentId,
    userId,
    amountInr,
    method,
    provider,
    exp: Date.now() + 30 * 60 * 1000,
  };
  const b64 = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const sig = crypto.createHmac("sha256", getGatewaySecret()).update(b64).digest("hex");
  return `${b64}.${sig}`;
}

export function verifyPaymentVerificationProof(
  proof: string,
  gatewayOrderId: string,
  gatewayPaymentId: string,
  userId: number,
  expectedAmountInr: number
): { method: string; provider: string } | null {
  if (!proof) return null;
  const dot = proof.indexOf(".");
  if (dot <= 0) return null;
  const b64 = proof.slice(0, dot);
  const sig = proof.slice(dot + 1);
  if (!b64 || !sig) return null;
  const expected = crypto.createHmac("sha256", getGatewaySecret()).update(b64).digest("hex");
  if (!timingSafeEqualStr(expected, sig)) return null;
  try {
    const p = JSON.parse(Buffer.from(b64, "base64url").toString("utf-8")) as {
      t: string;
      gatewayOrderId: string;
      gatewayPaymentId: string;
      userId: number;
      amountInr: number;
      method: string;
      provider: string;
      exp: number;
    };
    if (
      p.t !== "pg_paid" ||
      p.exp < Date.now() ||
      p.gatewayOrderId !== gatewayOrderId ||
      p.gatewayPaymentId !== gatewayPaymentId ||
      p.userId !== userId ||
      p.amountInr !== expectedAmountInr
    ) {
      return null;
    }
    return { method: p.method || "UPI", provider: p.provider || "shopmitra_pg" };
  } catch {
    return null;
  }
}

export function signShopMitraPayment(gatewayOrderId: string, gatewayPaymentId: string): string {
  return crypto
    .createHmac("sha256", getGatewaySecret())
    .update(`${gatewayOrderId}|${gatewayPaymentId}`)
    .digest("hex");
}

export function verifyRazorpaySignature(
  gatewayOrderId: string,
  gatewayPaymentId: string,
  providedSignature: string
): boolean {
  const { keySecret, enabled } = getRazorpayCredentials();
  if (!enabled || !providedSignature) return false;
  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${gatewayOrderId}|${gatewayPaymentId}`)
    .digest("hex");
  return timingSafeEqualStr(expected, providedSignature);
}

export function luhnCheck(rawCard: string): boolean {
  const digits = rawCard.replace(/[\s-]/g, "");
  if (!/^\d{13,19}$/.test(digits)) return false;
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function isValidCardExpiry(expiry: string): boolean {
  const match = expiry.trim().match(/^(\d{2})\/(\d{2})$/);
  if (!match) return false;
  const month = Number(match[1]);
  const year = 2000 + Number(match[2]);
  if (month < 1 || month > 12) return false;
  const now = new Date();
  const expEnd = new Date(year, month, 0, 23, 59, 59);
  return expEnd >= now;
}

export function isValidUpiVpa(vpa: string): boolean {
  return /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/.test(vpa.trim());
}

export interface ShopCheckoutLineItem {
  product_id: number;
  slug: string;
  title: string;
  brand: string;
  image: string;
  variant: string;
  quantity: number;
  price: number;
  mrp: number;
  seller_name: string;
  is_open_box_eligible: number;
  delivery_days: number;
  stock: number;
}

export function computeAuthoritativeShopTotals(
  db: DatabaseSync,
  user: { id: number; mitra_coins: number },
  input: {
    buyNowItem?: { productId?: unknown; variant?: unknown; quantity?: unknown } | null;
    couponCode?: unknown;
    useCoins?: unknown;
  }
): {
  error?: string;
  status?: number;
  lineItems: ShopCheckoutLineItem[];
  subtotal: number;
  deliveryFee: number;
  platformFee: number;
  discountTotal: number;
  appliedCoupon: string;
  coinsUsed: number;
  totalAmount: number;
} {
  let lineItems: ShopCheckoutLineItem[] = [];

  if (input.buyNowItem && input.buyNowItem.productId) {
    const p = db
      .prepare("SELECT * FROM products WHERE id = ? AND active = 1")
      .get(Number(input.buyNowItem.productId)) as (ShopCheckoutLineItem & { id: number }) | undefined;
    if (!p) {
      return {
        error: "Product unavailable",
        status: 404,
        lineItems: [],
        subtotal: 0,
        deliveryFee: 0,
        platformFee: 5,
        discountTotal: 0,
        appliedCoupon: "",
        coinsUsed: 0,
        totalAmount: 0,
      };
    }
    const qty = Math.min(5, Math.max(1, Math.round(Number(input.buyNowItem.quantity || 1))));
    if (p.stock < qty) {
      return {
        error: "Insufficient stock",
        status: 400,
        lineItems: [],
        subtotal: 0,
        deliveryFee: 0,
        platformFee: 5,
        discountTotal: 0,
        appliedCoupon: "",
        coinsUsed: 0,
        totalAmount: 0,
      };
    }
    lineItems = [
      {
        ...p,
        product_id: p.id,
        variant: sanitizeText(input.buyNowItem.variant || "Standard", 60),
        quantity: qty,
      },
    ];
  } else {
    lineItems = db
      .prepare(
        `SELECT c.product_id, c.variant, c.quantity, p.slug, p.title, p.brand, p.image,
                p.price, p.mrp, p.seller_name, p.is_open_box_eligible, p.delivery_days, p.stock
         FROM cart_items c JOIN products p ON p.id = c.product_id
         WHERE c.user_id = ? AND p.active = 1`
      )
      .all(user.id) as unknown as ShopCheckoutLineItem[];
  }

  if (lineItems.length === 0) {
    return {
      error: "Your cart is empty",
      status: 400,
      lineItems: [],
      subtotal: 0,
      deliveryFee: 0,
      platformFee: 5,
      discountTotal: 0,
      appliedCoupon: "",
      coinsUsed: 0,
      totalAmount: 0,
    };
  }

  for (const it of lineItems) {
    if (it.quantity < 1 || it.quantity > 10 || it.price <= 0) {
      return {
        error: "Invalid cart quantity or item pricing",
        status: 400,
        lineItems: [],
        subtotal: 0,
        deliveryFee: 0,
        platformFee: 5,
        discountTotal: 0,
        appliedCoupon: "",
        coinsUsed: 0,
        totalAmount: 0,
      };
    }
  }

  const subtotal = lineItems.reduce((acc, it) => acc + it.price * it.quantity, 0);
  const deliveryFee = subtotal >= 499 ? 0 : 40;
  const platformFee = 5;

  let discountTotal = 0;
  let appliedCoupon = "";
  const couponCode = sanitizeText(input.couponCode, 24).toUpperCase();
  if (couponCode) {
    const coupon = db
      .prepare("SELECT * FROM coupons WHERE code = ? AND active = 1")
      .get(couponCode) as
      | { code: string; discount_type: string; discount_value: number; min_order: number; max_discount: number }
      | undefined;
    if (coupon && subtotal >= coupon.min_order) {
      appliedCoupon = coupon.code;
      discountTotal =
        coupon.discount_type === "flat"
          ? coupon.discount_value
          : Math.min(coupon.max_discount, Math.round((subtotal * coupon.discount_value) / 100));
    }
  }

  let coinsUsed = 0;
  if (input.useCoins && user.mitra_coins > 0) {
    coinsUsed = Math.min(user.mitra_coins, Math.floor(subtotal * 0.1));
  }

  const totalAmount = Math.max(1, subtotal - discountTotal - coinsUsed + deliveryFee + platformFee);
  return {
    lineItems,
    subtotal,
    deliveryFee,
    platformFee,
    discountTotal,
    appliedCoupon,
    coinsUsed,
    totalAmount,
  };
}
