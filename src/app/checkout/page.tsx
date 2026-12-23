"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Check,
  ShieldCheck,
  MapPin,
  Plus,
  Tag,
  Coins,
  Smartphone,
  CreditCard,
  Landmark,
  CalendarClock,
  Wallet,
  Banknote,
  Lock,
  CheckCircle2,
  PackageCheck,
  ArrowRight,
  RefreshCw,
  Mail,
  MessageSquareText,
} from "lucide-react";
import { useShop, type AddressUI } from "@/context/ShopContext";
import { formatINR } from "@/lib/format";
import type { ProductRow } from "@/lib/catalog";
import {
  PaymentGatewayModal,
  type GatewayPayMethod,
  type GatewaySessionData,
  type VerifiedPaymentResult,
} from "@/components/PaymentGatewayModal";

interface ActiveCouponOption {
  code: string;
  title: string;
  discount_type: string;
  discount_value: number;
  min_order: number;
}

const INDIAN_STATES = [
  "Karnataka",
  "Maharashtra",
  "Delhi",
  "Tamil Nadu",
  "Telangana",
  "Gujarat",
  "Uttar Pradesh",
  "West Bengal",
  "Rajasthan",
  "Kerala",
  "Punjab",
  "Haryana",
];

const BANKS = [
  "State Bank of India",
  "HDFC Bank",
  "ICICI Bank",
  "Axis Bank",
  "Kotak Mahindra Bank",
  "Punjab National Bank",
];

function CheckoutContent() {
  const searchParams = useSearchParams();
  const buyNowId = searchParams.get("buyNow");
  const buyNowVariant = searchParams.get("variant") || "Standard";
  const buyNowQty = Number(searchParams.get("qty") || "1");

  const { user, addresses, cartItems, setAuthModalOpen, applyAuthData, upsertAddress, refreshAll, showToast } = useShop();
  const [quickSigningIn, setQuickSigningIn] = useState(false);

  const [buyNowProduct, setBuyNowProduct] = useState<ProductRow | null>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(2);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);
  const [selectedAddrSnapshot, setSelectedAddrSnapshot] = useState<AddressUI | null>(null);
  const [showAddAddress, setShowAddAddress] = useState(false);

  // New Address Form
  const [addrForm, setAddrForm] = useState({
    full_name: "",
    phone: "",
    pincode: "",
    locality: "",
    address_line: "",
    city: "",
    state: "Karnataka",
    landmark: "",
    address_type: "Home",
  });

  // Coupons & Coins
  const [availableCoupons, setAvailableCoupons] = useState<ActiveCouponOption[]>([]);
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number; title: string } | null>(null);
  const [couponErr, setCouponErr] = useState("");
  const [useCoins, setUseCoins] = useState(false);

  // Payment Gateway State
  const [payMethod, setPayMethod] = useState<"UPI" | "CARD" | "NETBANKING" | "EMI" | "WALLET" | "COD">("UPI");
  const [upiMode, setUpiMode] = useState<"app" | "vpa">("app");
  const [upiApp, setUpiApp] = useState("Google Pay");
  const [upiId, setUpiId] = useState("aarav@okhdfcbank");
  const [upiVerified, setUpiVerified] = useState(false);

  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const [cardExpiry, setCardExpiry] = useState("08/29");
  const [cardCvv, setCardCvv] = useState("428");
  const [selectedBank, setSelectedBank] = useState("HDFC Bank");
  const [emiTenure, setEmiTenure] = useState(6);
  const [walletBrand, setWalletBrand] = useState("ShopMitra Pay Later");

  // COD Confirmation Code (anti-accidental confirmation like Flipkart's 3-digit code)
  const [codChallenge, setCodChallenge] = useState("742");
  const [codInput, setCodInput] = useState("");

  // Live Razorpay / ShopMitra SecurePay Gateway Session State
  const [gatewayModalOpen, setGatewayModalOpen] = useState(false);
  const [gatewaySession, setGatewaySession] = useState<GatewaySessionData | null>(null);
  const [placing, setPlacing] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState("");
  const [previewNotifIdx, setPreviewNotifIdx] = useState<number | null>(null);
  const [resendEmailInput, setResendEmailInput] = useState("");
  const [resendingNotif, setResendingNotif] = useState(false);

  useEffect(() => {
    if (user?.email) {
      setNotifyEmail((prev) => prev || user.email || "");
    }
  }, [user?.email]);

  useEffect(() => {
    fetch("/api/coupons")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.coupons)) {
          setAvailableCoupons(d.coupons);
        }
      })
      .catch(() => {});
  }, []);
  const [placedOrder, setPlacedOrder] = useState<{
    order_number: string;
    awb_number: string;
    total_amount: number;
    payment_method: string;
    payment_status: string;
    is_open_box: number;
    obd_otp: string;
    estimated_delivery: string;
    earnedCoins: number;
    notifications?: Array<{
      id?: number;
      channel: string;
      recipient: string;
      subject: string;
      body_text: string;
      provider: string;
      status: string;
      error_message?: string;
    }>;
  } | null>(null);

  // Load buyNow item if present
  useEffect(() => {
    if (!buyNowId) return;
    fetch(`/api/products?id=${encodeURIComponent(buyNowId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.items?.length > 0) {
          setBuyNowProduct(d.items[0]);
        }
      })
      .catch(() => {});
  }, [buyNowId]);

  useEffect(() => {
    if (!user) {
      setStep(1);
    } else {
      if (addresses.length > 0 && !selectedAddressId) {
        setSelectedAddressId(addresses[0].id);
        if (step === 1) setStep(2);
      } else if (step === 1) {
        setStep(2);
      }
    }
  }, [user, addresses, selectedAddressId, step]);

  const activeItems = useMemo(() => {
    if (buyNowProduct) {
      return [
        {
          id: buyNowProduct.id,
          product_id: buyNowProduct.id,
          slug: buyNowProduct.slug,
          title: buyNowProduct.title,
          brand: buyNowProduct.brand,
          image: buyNowProduct.image,
          variant: buyNowVariant,
          quantity: buyNowQty,
          price: buyNowProduct.price,
          mrp: buyNowProduct.mrp,
          discount_percent: buyNowProduct.discount_percent,
          seller_name: buyNowProduct.seller_name,
          delivery_days: buyNowProduct.delivery_days,
          is_open_box_eligible: buyNowProduct.is_open_box_eligible,
        },
      ];
    }
    return cartItems;
  }, [buyNowProduct, buyNowVariant, buyNowQty, cartItems]);

  const pricing = useMemo(() => {
    const mrpTotal = activeItems.reduce((a, b) => a + b.mrp * b.quantity, 0);
    const subtotal = activeItems.reduce((a, b) => a + b.price * b.quantity, 0);
    const productDiscount = Math.max(0, mrpTotal - subtotal);
    const couponDiscount = appliedCoupon ? appliedCoupon.discount : 0;
    const coinsDiscount =
      useCoins && user ? Math.min(user.mitra_coins, Math.floor(subtotal * 0.1)) : 0;
    const deliveryFee = subtotal === 0 || subtotal >= 499 ? 0 : 40;
    const platformFee = subtotal === 0 ? 0 : 5;
    const totalPayable = Math.max(
      1,
      subtotal - couponDiscount - coinsDiscount + deliveryFee + platformFee
    );
    const totalSavings = productDiscount + couponDiscount + coinsDiscount + (deliveryFee === 0 && subtotal > 0 ? 40 : 0);
    return {
      mrpTotal,
      subtotal,
      productDiscount,
      couponDiscount,
      coinsDiscount,
      deliveryFee,
      platformFee,
      totalPayable,
      totalSavings,
    };
  }, [activeItems, appliedCoupon, useCoins, user]);

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/addresses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(addrForm),
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 401) {
        setAuthModalOpen(true);
      }
      showToast(data.error || "Invalid address details");
      return;
    }
    upsertAddress(data.address);
    setSelectedAddrSnapshot(data.address);
    setSelectedAddressId(data.address.id);
    setShowAddAddress(false);
    setStep(3);
    showToast("Address saved & selected");
  };

  const applyCoupon = async (codeOverride?: string) => {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    setCouponErr("");
    if (!code) return;
    const res = await fetch("/api/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, subtotal: pricing.subtotal }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCouponErr(data.error || "Invalid coupon");
      setAppliedCoupon(null);
    } else {
      setCouponInput(data.coupon.code);
      setAppliedCoupon({
        code: data.coupon.code,
        discount: data.discount,
        title: data.coupon.title,
      });
      showToast(`Coupon ${data.coupon.code} applied! Saved ${formatINR(data.discount)}`);
    }
  };

  const submitFinalOrder = async (verifiedPayment?: VerifiedPaymentResult) => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const selectedAddr =
      addresses.find((a) => a.id === (selectedAddressId || addresses[0]?.id)) ||
      addresses[0] ||
      selectedAddrSnapshot;

    if (!selectedAddr) {
      showToast("Please save or select a delivery address");
      setStep(2);
      return;
    }

    setPlacing(true);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          addressId: selectedAddr.id,
          addressProof: selectedAddr.address_proof || "",
          addressSnapshot: {
            full_name: selectedAddr.full_name,
            phone: selectedAddr.phone,
            pincode: selectedAddr.pincode,
            locality: selectedAddr.locality,
            address_line: selectedAddr.address_line,
            city: selectedAddr.city,
            state: selectedAddr.state,
            landmark: selectedAddr.landmark || "",
            address_type: selectedAddr.address_type || "Home",
          },
          buyNowItem: buyNowProduct
            ? { productId: buyNowProduct.id, variant: buyNowVariant, quantity: buyNowQty }
            : null,
          couponCode: appliedCoupon?.code || "",
          useCoins,
          paymentMethod: payMethod,
          gatewayOrderId: verifiedPayment?.gatewayOrderId || "",
          gatewayPaymentId: verifiedPayment?.gatewayPaymentId || "",
          verificationProof: verifiedPayment?.verificationProof || "",
          notifyEmail: notifyEmail.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Order failed");
        return;
      }
      setGatewayModalOpen(false);
      setGatewaySession(null);
      if (typeof window !== "undefined" && user?.id && data.order) {
        try {
          const key = `shopmitra_orders_${user.id}`;
          const prev = JSON.parse(localStorage.getItem(key) || "[]");
          const list = Array.isArray(prev) ? prev : [];
          const next = [
            data.order,
            ...list.filter((o: { order_number?: string }) => o?.order_number !== data.order.order_number),
          ].slice(0, 20);
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          /* ignore */
        }
      }
      setPlacedOrder({
        ...data.order,
        earnedCoins: data.earnedCoins || 25,
        notifications: data.notifications || [],
      });
      await refreshAll();
    } finally {
      setPlacing(false);
    }
  };

  const initiatePayment = async () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    const selectedAddr =
      addresses.find((a) => a.id === (selectedAddressId || addresses[0]?.id)) ||
      addresses[0] ||
      selectedAddrSnapshot;
    if (!selectedAddr) {
      showToast("Please save or select a valid delivery address first");
      setStep(2);
      return;
    }
    if (payMethod === "COD") {
      if (codInput.trim() !== codChallenge) {
        showToast(`Please enter the 3-digit confirmation code: ${codChallenge}`);
        return;
      }
      await submitFinalOrder();
      return;
    }
    if (payMethod === "UPI" && upiMode === "vpa" && !upiId.includes("@")) {
      showToast("Enter a valid UPI ID (e.g. name@okaxis)");
      return;
    }

    setPlacing(true);
    try {
      const res = await fetch("/api/payments/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "shop",
          method: payMethod,
          buyNowItem: buyNowProduct
            ? { productId: buyNowProduct.id, variant: buyNowVariant, quantity: buyNowQty }
            : null,
          couponCode: appliedCoupon?.code || "",
          useCoins,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Unable to start payment gateway session");
        return;
      }
      setGatewaySession(data);
      setGatewayModalOpen(true);
    } catch {
      showToast("Payment gateway connection error");
    } finally {
      setPlacing(false);
    }
  };

  if (placedOrder) {
    return (
      <div className="max-w-[820px] mx-auto px-4 py-8">
        <div className="bg-white rounded-md border border-[#E7E2DA] overflow-hidden shadow-lg">
          <div className="bg-gradient-to-r from-[#0B1120] to-[#0F766E] text-white p-6 sm:p-8 flex items-center gap-4">
            <div className="w-14 h-14 rounded-full bg-[#D4A853] text-[#1E293B] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#E7C677]">
                Order Confirmed Successfully
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold mt-0.5">
                Thank you for shopping with ShopMitra!
              </h1>
              <p className="text-xs text-emerald-100 mt-1">
                Order ID: <strong>{placedOrder.order_number}</strong> • MitraKart AWB:{" "}
                <strong>{placedOrder.awb_number}</strong>
              </p>
            </div>
          </div>

          <div className="p-6 space-y-5 text-sm">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded bg-[#FAF8F5] border border-[#E7E2DA]">
                <div className="text-xs text-gray-500">Total Paid / Payable</div>
                <div className="text-lg font-extrabold text-gray-900 mt-0.5">
                  {formatINR(placedOrder.total_amount)}
                </div>
                <div className="text-[11px] font-semibold text-[#0F766E]">
                  {placedOrder.payment_method} • {placedOrder.payment_status}
                </div>
              </div>
              <div className="p-3.5 rounded bg-[#FAF8F5] border border-[#E7E2DA]">
                <div className="text-xs text-gray-500">Estimated Delivery</div>
                <div className="text-base font-bold text-gray-900 mt-0.5">
                  {placedOrder.estimated_delivery}
                </div>
                <div className="text-[11px] text-gray-600">Via MitraKart Express</div>
              </div>
              <div className="p-3.5 rounded bg-amber-50 border border-amber-200">
                <div className="text-xs text-amber-800">Rewards Earned</div>
                <div className="text-base font-extrabold text-[#9A6814] mt-0.5 flex items-center gap-1">
                  <Coins className="w-4 h-4" /> +{placedOrder.earnedCoins} MitraCoins
                </div>
                <div className="text-[11px] text-amber-700">Credited to wallet</div>
              </div>
            </div>

            {placedOrder.is_open_box === 1 && (
              <div className="p-4 rounded-md bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <PackageCheck className="w-6 h-6 text-[#0B1120] shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-[#0B1120] text-sm">
                    Open-Box Delivery Security OTP: <span className="tracking-widest bg-white px-2 py-0.5 rounded border border-emerald-300 ml-1">{placedOrder.obd_otp}</span>
                  </div>
                  <p className="text-xs text-emerald-900 mt-1 leading-relaxed">
                    When your MitraKart Wishmaster arrives, inspect the physical item after unsealing.
                    Share OTP <strong>{placedOrder.obd_otp}</strong> ONLY after verifying your product.
                  </p>
                </div>
              </div>
            )}

            {/* Order Confirmation Email & SMS Dispatch Card */}
            <div className="p-4 rounded-md bg-[#FAF8F5] border border-[#E7E2DA] space-y-3 text-xs">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="font-bold text-sm text-[#0B1120] flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#C59B49]" /> Order Confirmation Sent to Your Mail / Mobile
                </div>
                <span className="text-[11px] font-semibold text-gray-500">
                  Order #{placedOrder.order_number}
                </span>
              </div>

              {(placedOrder.notifications || []).length > 0 ? (
                <div className="space-y-2">
                  {(placedOrder.notifications || []).map((nf, idx) => (
                    <div key={idx} className="bg-white rounded border border-gray-200 p-3 space-y-2">
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2">
                          {nf.channel === "EMAIL" ? (
                            <Mail className="w-3.5 h-3.5 text-[#0B1120]" />
                          ) : (
                            <MessageSquareText className="w-3.5 h-3.5 text-[#C59B49]" />
                          )}
                          <span className="font-bold text-gray-900">{nf.channel}:</span>
                          <span className="font-mono text-gray-700">{nf.recipient}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              nf.status === "SENT"
                                ? "bg-emerald-100 text-[#0F766E]"
                                : nf.status === "FAILED"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {nf.status === "SENT" ? `SENT (${nf.provider})` : `DISPATCH LOGGED (${nf.provider})`}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPreviewNotifIdx(previewNotifIdx === idx ? null : idx)}
                            className="text-[#0B1120] font-bold hover:underline cursor-pointer"
                          >
                            {previewNotifIdx === idx ? "Hide Details" : "View Message"}
                          </button>
                        </div>
                      </div>
                      {previewNotifIdx === idx && (
                        <div className="pt-2 border-t border-gray-100 text-[11px] text-gray-700 whitespace-pre-wrap font-mono bg-gray-50 p-2.5 rounded">
                          {nf.subject ? `${nf.subject}\n\n` : ""}
                          {nf.body_text}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-gray-600">
                  Add your email or mobile below to receive an instant copy of this order confirmation.
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!resendEmailInput.trim()) return;
                  setResendingNotif(true);
                  try {
                    const isEmail = resendEmailInput.includes("@");
                    const res = await fetch("/api/notifications", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        orderNumber: placedOrder.order_number,
                        ...(isEmail ? { email: resendEmailInput.trim() } : { phone: resendEmailInput.trim() }),
                      }),
                    });
                    const d = await res.json();
                    if (res.ok && Array.isArray(d.notifications)) {
                      setPlacedOrder((prev) =>
                        prev ? { ...prev, notifications: [...d.notifications, ...(prev.notifications || [])] } : prev
                      );
                      setResendEmailInput("");
                      showToast("Order details dispatched!");
                    } else {
                      showToast(d.error || "Could not send copy");
                    }
                  } finally {
                    setResendingNotif(false);
                  }
                }}
                className="flex gap-2 pt-1"
              >
                <input
                  type="text"
                  value={resendEmailInput}
                  onChange={(e) => setResendEmailInput(e.target.value)}
                  placeholder="Send order copy to Email or 10-digit Mobile..."
                  className="flex-1 border border-gray-300 rounded px-3 py-1.5 bg-white outline-none focus:border-[#0B1120]"
                />
                <button
                  type="submit"
                  disabled={resendingNotif}
                  className="px-4 py-1.5 rounded bg-[#0B1120] text-white font-bold cursor-pointer disabled:opacity-60"
                >
                  {resendingNotif ? "Sending..." : "Send Copy"}
                </button>
              </form>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={`/orders?track=${placedOrder.order_number}`}
                className="px-6 py-2.5 rounded-xl bg-[#0B1120] hover:bg-[#1E293B] text-white font-bold text-xs sm:text-sm inline-flex items-center gap-2"
              >
                Track Live Order <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/"
                className="px-6 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-50 text-gray-800 font-semibold text-xs sm:text-sm"
              >
                Continue Shopping
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeItems.length === 0) {
    return (
      <div className="max-w-[900px] mx-auto px-4 py-12 text-center">
        <div className="bg-white rounded-md border border-[#E7E2DA] p-10 space-y-3">
          <h1 className="text-lg font-bold">No items selected for checkout</h1>
          <Link href="/" className="inline-block px-6 py-2.5 rounded bg-[#0B1120] text-white text-sm font-bold">
            Browse Products
          </Link>
        </div>
      </div>
    );
  }

  const selectedAddress: AddressUI | undefined =
    addresses.find((a) => a.id === selectedAddressId) || addresses[0];

  return (
    <div className="max-w-[1320px] mx-auto px-2 sm:px-4 py-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT: 4-Step Flipkart Checkout Accordion */}
        <div className="lg:col-span-8 space-y-3">
          {/* STEP 1: LOGIN OR SIGNUP */}
          <div className="bg-white rounded-2xl border border-[#E7E2DA] overflow-hidden shadow-xs">
            <div
              className={`px-5 py-3 flex items-center justify-between ${
                step === 1 ? "bg-[#0B1120] text-white" : "bg-white text-gray-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`w-5 h-5 rounded-sm text-xs font-bold flex items-center justify-center ${
                    step === 1 ? "bg-white text-[#0B1120]" : "bg-gray-100 text-[#0B1120]"
                  }`}
                >
                  1
                </span>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                    Login {user && step !== 1 && <Check className="w-3.5 h-3.5 text-[#0F766E]" />}
                  </div>
                  {user && step !== 1 && (
                    <div className="text-xs text-gray-700 mt-0.5">
                      <strong>{user.name}</strong> • {user.phone || user.email}
                    </div>
                  )}
                </div>
              </div>
              {!user && (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="px-4 py-1.5 rounded bg-[#C59B49] hover:bg-[#B0883A] text-white text-xs font-bold cursor-pointer"
                >
                  Login / OTP
                </button>
              )}
            </div>
            {step === 1 && !user && (
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-sm text-gray-600">
                  Please log in with Mobile/Email OTP or use 1-Click Customer Sign-In to continue checkout.
                </p>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={quickSigningIn}
                    onClick={async () => {
                      setQuickSigningIn(true);
                      try {
                        const r = await fetch("/api/auth", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            action: "password_login",
                            identifier: "aarav@shopmitra.in",
                            password: "mitra123",
                          }),
                        });
                        const d = await r.json();
                        if (r.ok && d.user) {
                          applyAuthData(d);
                          showToast(`Signed in as ${d.user.name}`);
                          refreshAll().catch(() => {});
                        } else {
                          showToast(d.error || "Sign-in failed");
                        }
                      } finally {
                        setQuickSigningIn(false);
                      }
                    }}
                    className="px-4 py-2.5 rounded border border-[#0B1120] text-[#0B1120] hover:bg-emerald-50 text-xs font-bold cursor-pointer disabled:opacity-60"
                  >
                    {quickSigningIn ? "Signing in..." : "1-Click Demo Login"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthModalOpen(true)}
                    className="px-6 py-2.5 rounded bg-[#0B1120] hover:bg-[#1E293B] text-white text-xs font-bold cursor-pointer"
                  >
                    Continue to Login
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* STEP 2: DELIVERY ADDRESS */}
          <div className="bg-white rounded-2xl border border-[#E7E2DA] overflow-hidden shadow-xs">
            <div
              className={`px-5 py-3 flex items-center justify-between ${
                step === 2 ? "bg-[#0B1120] text-white" : "bg-white text-gray-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`w-5 h-5 rounded-sm text-xs font-bold flex items-center justify-center ${
                    step === 2 ? "bg-white text-[#0B1120]" : "bg-gray-100 text-[#0B1120]"
                  }`}
                >
                  2
                </span>
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                    Delivery Address {step > 2 && selectedAddress && <Check className="w-3.5 h-3.5 text-[#0F766E]" />}
                  </div>
                  {step > 2 && selectedAddress && (
                    <div className="text-xs text-gray-700 mt-0.5">
                      <strong>{selectedAddress.full_name}</strong> — {selectedAddress.address_line},{" "}
                      {selectedAddress.city} - <strong>{selectedAddress.pincode}</strong>
                    </div>
                  )}
                </div>
              </div>
              {step > 2 && (
                <button
                  onClick={() => setStep(2)}
                  className="px-3.5 py-1 border border-gray-300 rounded text-xs font-bold text-[#0B1120] hover:bg-gray-50 cursor-pointer"
                >
                  CHANGE
                </button>
              )}
            </div>

            {step === 2 && user && (
              <div className="p-5 space-y-3">
                {addresses.map((addr) => {
                  const active = (selectedAddressId || addresses[0]?.id) === addr.id;
                  return (
                    <div
                      key={addr.id}
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`p-4 rounded border transition-colors cursor-pointer ${
                        active ? "border-[#0B1120] bg-emerald-50/40" : "border-gray-200 hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="radio"
                          checked={active}
                          onChange={() => setSelectedAddressId(addr.id)}
                          className="mt-1 accent-[#0B1120]"
                        />
                        <div className="flex-1 text-xs space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-bold text-sm text-gray-900">{addr.full_name}</span>
                            <span className="px-1.5 py-0.5 rounded bg-gray-200 text-gray-700 text-[10px] font-bold uppercase">
                              {addr.address_type}
                            </span>
                            <span className="font-bold text-gray-800">{addr.phone}</span>
                          </div>
                          <p className="text-gray-700">
                            {addr.address_line}, {addr.locality}, {addr.city}, {addr.state} -{" "}
                            <strong>{addr.pincode}</strong>
                          </p>
                          {active && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setStep(3);
                              }}
                              className="mt-2 px-6 py-2.5 rounded-xl bg-[#C59B49] hover:bg-[#B0883A] text-white font-bold text-xs cursor-pointer"
                            >
                              DELIVER HERE
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setShowAddAddress(!showAddAddress)}
                  className="w-full py-3 px-4 rounded border border-dashed border-[#0B1120]/40 text-[#0B1120] text-xs font-bold flex items-center gap-2 hover:bg-emerald-50/50 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add a new delivery address
                </button>

                {showAddAddress && (
                  <form onSubmit={handleSaveAddress} className="p-4 rounded bg-[#FAF8F5] border border-[#E7E2DA] space-y-3 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        required
                        placeholder="Full Name"
                        value={addrForm.full_name}
                        onChange={(e) => setAddrForm({ ...addrForm, full_name: e.target.value })}
                        className="border border-gray-300 rounded px-3 py-2 bg-white outline-none"
                      />
                      <input
                        required
                        maxLength={10}
                        placeholder="10-Digit Mobile Number"
                        value={addrForm.phone}
                        onChange={(e) => setAddrForm({ ...addrForm, phone: e.target.value })}
                        className="border border-gray-300 rounded px-3 py-2 bg-white outline-none"
                      />
                      <input
                        required
                        maxLength={6}
                        placeholder="6-Digit Pincode"
                        value={addrForm.pincode}
                        onChange={(e) => setAddrForm({ ...addrForm, pincode: e.target.value })}
                        className="border border-gray-300 rounded px-3 py-2 bg-white outline-none"
                      />
                      <input
                        required
                        placeholder="Locality / Area"
                        value={addrForm.locality}
                        onChange={(e) => setAddrForm({ ...addrForm, locality: e.target.value })}
                        className="border border-gray-300 rounded px-3 py-2 bg-white outline-none"
                      />
                    </div>
                    <textarea
                      required
                      rows={2}
                      placeholder="Address (House No, Building, Street)"
                      value={addrForm.address_line}
                      onChange={(e) => setAddrForm({ ...addrForm, address_line: e.target.value })}
                      className="w-full border border-gray-300 rounded px-3 py-2 bg-white outline-none"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        required
                        placeholder="City / District"
                        value={addrForm.city}
                        onChange={(e) => setAddrForm({ ...addrForm, city: e.target.value })}
                        className="border border-gray-300 rounded px-3 py-2 bg-white outline-none"
                      />
                      <select
                        value={addrForm.state}
                        onChange={(e) => setAddrForm({ ...addrForm, state: e.target.value })}
                        className="border border-gray-300 rounded px-3 py-2 bg-white outline-none"
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                      <select
                        value={addrForm.address_type}
                        onChange={(e) => setAddrForm({ ...addrForm, address_type: e.target.value })}
                        className="border border-gray-300 rounded px-3 py-2 bg-white outline-none"
                      >
                        <option value="Home">Home (All day delivery)</option>
                        <option value="Work">Work (10 AM - 6 PM)</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded bg-[#0B1120] text-white font-bold cursor-pointer"
                    >
                      Save &amp; Deliver Here
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* STEP 3: ORDER SUMMARY & COUPONS */}
          <div className="bg-white rounded-2xl border border-[#E7E2DA] overflow-hidden shadow-xs">
            <div
              className={`px-5 py-3 flex items-center justify-between ${
                step === 3 ? "bg-[#0B1120] text-white" : "bg-white text-gray-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`w-5 h-5 rounded-sm text-xs font-bold flex items-center justify-center ${
                    step === 3 ? "bg-white text-[#0B1120]" : "bg-gray-100 text-[#0B1120]"
                  }`}
                >
                  3
                </span>
                <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                  Order Summary {step > 3 && <Check className="w-3.5 h-3.5 text-[#0F766E]" />}
                </div>
              </div>
              {step > 3 && (
                <button
                  onClick={() => setStep(3)}
                  className="px-3.5 py-1 border border-gray-300 rounded text-xs font-bold text-[#0B1120] cursor-pointer"
                >
                  CHANGE
                </button>
              )}
            </div>

            {step === 3 && (
              <div className="p-5 space-y-4">
                <div className="divide-y divide-gray-100">
                  {activeItems.map((it) => (
                    <div key={`${it.id}-${it.variant}`} className="py-3 flex gap-4">
                      <img src={it.image} alt={it.title} className="w-16 h-16 object-contain border border-gray-100 rounded p-1 shrink-0" />
                      <div className="flex-1 min-w-0 text-xs space-y-1">
                        <div className="font-semibold text-sm text-gray-900 truncate">{it.title}</div>
                        <div className="text-gray-500">
                          {it.variant} • Qty: <strong>{it.quantity}</strong> • Seller: {it.seller_name}
                        </div>
                        <div className="flex items-baseline gap-2">
                          <span className="font-bold text-base text-gray-950">{formatINR(it.price * it.quantity)}</span>
                          <span className="line-through text-gray-400">{formatINR(it.mrp * it.quantity)}</span>
                          <span className="text-[#0F766E] font-bold">{it.discount_percent}% Off</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Coupons & MitraCoins */}
                <div className="p-4 rounded bg-[#FAF8F5] border border-[#E7E2DA] space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag className="w-4 h-4 text-[#0B1120]" />
                    <span className="text-xs font-bold text-gray-800">Apply Promo Code:</span>
                    {availableCoupons.map((cp) => (
                      <button
                        key={cp.code}
                        type="button"
                        onClick={() => applyCoupon(cp.code)}
                        title={cp.title}
                        className="px-2 py-0.5 rounded border border-dashed border-[#0B1120]/50 bg-white hover:bg-emerald-50 text-[11px] font-bold text-[#0B1120] cursor-pointer"
                      >
                        {cp.code}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter Coupon Code"
                      className="flex-1 border border-gray-300 rounded px-3 py-1.5 text-xs bg-white outline-none uppercase"
                    />
                    <button
                      type="button"
                      onClick={() => applyCoupon()}
                      className="px-4 py-1.5 rounded bg-[#0B1120] text-white text-xs font-bold cursor-pointer"
                    >
                      Apply
                    </button>
                  </div>
                  {couponErr && <div className="text-xs text-rose-600 font-medium">{couponErr}</div>}
                  {appliedCoupon && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-teal-50/70 border border-teal-200 px-3 py-2 text-xs">
                      <span className="font-bold text-[#0F766E]">
                        Applied {appliedCoupon.code}: − {formatINR(appliedCoupon.discount)} ({appliedCoupon.title})
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const removed = appliedCoupon.code;
                          setAppliedCoupon(null);
                          setCouponInput("");
                          setCouponErr("");
                          showToast(`Coupon ${removed} cancelled`);
                        }}
                        className="px-2.5 py-1 rounded-md border border-rose-200 bg-white hover:bg-rose-50 text-rose-700 font-bold text-[11px] cursor-pointer transition-colors shrink-0"
                      >
                        Cancel Coupon
                      </button>
                    </div>
                  )}

                  {user && user.mitra_coins > 0 && (
                    <label className="pt-2 border-t border-emerald-200/70 flex items-center justify-between text-xs cursor-pointer">
                      <span className="flex items-center gap-2 font-semibold text-gray-800">
                        <input
                          type="checkbox"
                          checked={useCoins}
                          onChange={(e) => setUseCoins(e.target.checked)}
                          className="accent-[#0B1120] w-4 h-4"
                        />
                        <Coins className="w-4 h-4 text-[#C59B49]" />
                        Redeem MitraCoins (Balance: {user.mitra_coins} coins)
                      </span>
                      <span className="font-bold text-[#0F766E]">
                        Save up to {formatINR(Math.min(user.mitra_coins, Math.floor(pricing.subtotal * 0.1)))}
                      </span>
                    </label>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-gray-100">
                  <div className="flex-1 space-y-1 text-xs">
                    <div className="text-gray-600 font-medium">
                      Order confirmation &amp; AWB alerts go to{" "}
                      <strong>{notifyEmail || user?.email || user?.phone || selectedAddress?.phone}</strong>
                      {(notifyEmail || user?.email) && (user?.phone || selectedAddress?.phone)
                        ? ` & +91-${user?.phone || selectedAddress?.phone}`
                        : ""}
                    </div>
                    <input
                      type="email"
                      value={notifyEmail}
                      onChange={(e) => setNotifyEmail(e.target.value)}
                      placeholder="Notification Email (optional if signed in via Mobile)"
                      className="w-full sm:max-w-xs border border-gray-300 rounded px-2.5 py-1.5 text-xs bg-white outline-none focus:border-[#0B1120]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setStep(4)}
                    className="px-8 py-3 rounded-xl bg-[#C59B49] hover:bg-[#B0883A] text-white font-bold text-sm cursor-pointer shrink-0"
                  >
                    CONTINUE TO PAYMENT
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* STEP 4: FLIPKART-STYLE MULTI-GATEWAY PAYMENT OPTIONS */}
          <div className="bg-white rounded-2xl border border-[#E7E2DA] overflow-hidden shadow-xs">
            <div
              className={`px-5 py-3 flex items-center justify-between ${
                step === 4 ? "bg-[#0B1120] text-white" : "bg-white text-gray-900"
              }`}
            >
              <div className="flex items-center gap-3">
                <span
                  className={`w-5 h-5 rounded-sm text-xs font-bold flex items-center justify-center ${
                    step === 4 ? "bg-white text-[#0B1120]" : "bg-gray-100 text-[#0B1120]"
                  }`}
                >
                  4
                </span>
                <div className="text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Payment Options
                </div>
              </div>
              <span className="text-[11px] font-medium opacity-90">100% RBI Compliant Gateway</span>
            </div>

            {step === 4 && (
              <div className="grid grid-cols-1 md:grid-cols-12">
                {/* Left Payment Method Tabs */}
                <div className="md:col-span-4 bg-[#FAF8F5] border-b md:border-b-0 md:border-r border-gray-200 divide-y divide-gray-200">
                  {[
                    { id: "UPI", label: "UPI", sub: "GPay, PhonePe, Paytm", icon: Smartphone },
                    { id: "CARD", label: "Credit / Debit / ATM Card", sub: "Visa, Mastercard, RuPay", icon: CreditCard },
                    { id: "NETBANKING", label: "Net Banking", sub: "All Major Indian Banks", icon: Landmark },
                    { id: "EMI", label: "EMI (Easy Installments)", sub: "No Cost EMI Available", icon: CalendarClock },
                    { id: "WALLET", label: "Wallets & Pay Later", sub: "ShopMitra Pay Later", icon: Wallet },
                    { id: "COD", label: "Cash on Delivery", sub: "Pay via Cash / UPI at Door", icon: Banknote },
                  ].map((m) => {
                    const Icon = m.icon;
                    const active = payMethod === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setPayMethod(m.id as typeof payMethod)}
                        className={`w-full text-left px-4 py-3.5 flex items-start gap-3 transition-colors cursor-pointer ${
                          active ? "bg-white border-l-4 border-[#0B1120]" : "hover:bg-white/60"
                        }`}
                      >
                        <Icon className={`w-4 h-4 mt-0.5 ${active ? "text-[#0B1120]" : "text-gray-500"}`} />
                        <div>
                          <div className={`text-xs font-bold ${active ? "text-[#0B1120]" : "text-gray-800"}`}>
                            {m.label}
                          </div>
                          <div className="text-[11px] text-gray-500">{m.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Right Active Payment Form */}
                <div className="md:col-span-8 p-5 space-y-4">
                  {payMethod === "UPI" && (
                    <div className="space-y-4">
                      <div className="flex gap-4 text-xs font-semibold border-b border-gray-200 pb-2">
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            checked={upiMode === "app"}
                            onChange={() => setUpiMode("app")}
                            className="accent-[#0B1120]"
                          />
                          Choose UPI App
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                          <input
                            type="radio"
                            checked={upiMode === "vpa"}
                            onChange={() => setUpiMode("vpa")}
                            className="accent-[#0B1120]"
                          />
                          Enter Your UPI ID
                        </label>
                      </div>

                      {upiMode === "app" ? (
                        <div className="grid grid-cols-2 gap-2.5 text-xs">
                          {["Google Pay", "PhonePe", "Paytm UPI", "ShopMitra BHIM UPI"].map((app) => (
                            <button
                              key={app}
                              type="button"
                              onClick={() => setUpiApp(app)}
                              className={`p-3 rounded border text-left font-bold cursor-pointer ${
                                upiApp === app
                                  ? "border-[#0B1120] bg-emerald-50 text-[#0B1120]"
                                  : "border-gray-200 text-gray-700"
                              }`}
                            >
                              {app}
                            </button>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={upiId}
                              onChange={(e) => {
                                setUpiId(e.target.value);
                                setUpiVerified(false);
                              }}
                              placeholder="yourname@okhdfcbank"
                              className="flex-1 border border-gray-300 rounded px-3 py-2 text-xs outline-none focus:border-[#0B1120]"
                            />
                            <button
                              type="button"
                              onClick={() => setUpiVerified(upiId.includes("@"))}
                              className="px-4 py-2 rounded bg-emerald-50 border border-[#0B1120]/30 text-[#0B1120] text-xs font-bold cursor-pointer"
                            >
                              Verify
                            </button>
                          </div>
                          {upiVerified && (
                            <div className="text-xs text-[#0F766E] font-semibold">
                              ✓ Verified VPA: {upiId} ({user?.name})
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {payMethod === "CARD" && (
                    <div className="space-y-3 text-xs">
                      <div className="text-xs text-gray-500">
                        RBI-Compliant Tokenized Checkout • Supports Visa, Mastercard, RuPay &amp; Amex
                      </div>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="Card Number"
                        className="w-full border border-gray-300 rounded px-3 py-2.5 outline-none focus:border-[#0B1120]"
                      />
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="Valid Thru (MM/YY)"
                          className="border border-gray-300 rounded px-3 py-2.5 outline-none focus:border-[#0B1120]"
                        />
                        <input
                          type="password"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          placeholder="CVV"
                          className="border border-gray-300 rounded px-3 py-2.5 outline-none focus:border-[#0B1120]"
                        />
                      </div>
                    </div>
                  )}

                  {payMethod === "NETBANKING" && (
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      {BANKS.map((bank) => (
                        <button
                          key={bank}
                          type="button"
                          onClick={() => setSelectedBank(bank)}
                          className={`p-3 rounded border text-left font-semibold cursor-pointer ${
                            selectedBank === bank
                              ? "border-[#0B1120] bg-emerald-50 text-[#0B1120]"
                              : "border-gray-200 text-gray-700"
                          }`}
                        >
                          {bank}
                        </button>
                      ))}
                    </div>
                  )}

                  {payMethod === "EMI" && (
                    <div className="space-y-2.5 text-xs">
                      <div className="font-semibold text-gray-700">Select No-Cost EMI Plan (HDFC / ICICI / Axis):</div>
                      {[3, 6, 9, 12].map((months) => {
                        const perMonth = Math.round(pricing.totalPayable / months);
                        return (
                          <button
                            key={months}
                            type="button"
                            onClick={() => setEmiTenure(months)}
                            className={`w-full p-3 rounded border flex items-center justify-between cursor-pointer ${
                              emiTenure === months
                                ? "border-[#0B1120] bg-emerald-50 text-[#0B1120] font-bold"
                                : "border-gray-200 text-gray-700"
                            }`}
                          >
                            <span>{months} Months @ No Cost EMI (0% p.a.)</span>
                            <span>{formatINR(perMonth)} / mo</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {payMethod === "WALLET" && (
                    <div className="space-y-2.5 text-xs">
                      {["ShopMitra Pay Later (₹50,000 Credit Limit)", "PhonePe Wallet", "Paytm Postpaid"].map((w) => (
                        <button
                          key={w}
                          type="button"
                          onClick={() => setWalletBrand(w)}
                          className={`w-full p-3 rounded border text-left font-semibold cursor-pointer ${
                            walletBrand === w
                              ? "border-[#0B1120] bg-emerald-50 text-[#0B1120]"
                              : "border-gray-200 text-gray-700"
                          }`}
                        >
                          {w}
                        </button>
                      ))}
                    </div>
                  )}

                  {payMethod === "COD" && (
                    <div className="p-4 rounded bg-amber-50 border border-amber-200 space-y-3 text-xs">
                      <div className="font-bold text-amber-950">
                        Cash on Delivery Verification (Anti-Fraud Check)
                      </div>
                      <p className="text-amber-900">
                        You can pay via Cash or UPI QR scan to our MitraKart Wishmaster at your doorstep.
                        Enter the 3-digit verification code below to confirm:
                      </p>
                      <div className="flex items-center gap-3">
                        <div className="px-4 py-2 rounded bg-white border-2 border-[#0B1120] font-mono text-lg font-extrabold tracking-[0.3em] text-[#0B1120] select-none">
                          {codChallenge}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCodChallenge(String(Math.floor(100 + Math.random() * 899)))
                          }
                          className="p-2 text-gray-600 hover:text-gray-900 cursor-pointer"
                          title="Refresh code"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                        <input
                          type="text"
                          maxLength={3}
                          value={codInput}
                          onChange={(e) => setCodInput(e.target.value)}
                          placeholder="Enter code"
                          className="w-28 border border-gray-300 rounded px-3 py-2 bg-white text-sm font-bold tracking-widest outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-2">
                    <button
                      type="button"
                      disabled={placing}
                      onClick={initiatePayment}
                      className="w-full sm:w-auto px-10 py-3.5 rounded-xl bg-[#0B1120] hover:bg-[#1E293B] text-white font-bold text-sm shadow-md transition-colors cursor-pointer"
                    >
                      {payMethod === "COD"
                        ? `CONFIRM COD ORDER (${formatINR(pricing.totalPayable)})`
                        : `PAY ${formatINR(pricing.totalPayable)} SECURELY`}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT: Price Details */}
        <div className="lg:col-span-4 lg:sticky lg:top-20 bg-white rounded-2xl border border-[#E7E2DA] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200 text-xs font-bold uppercase tracking-wider text-gray-500">
            Price Details
          </div>
          <div className="p-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <span>Price ({activeItems.reduce((a, b) => a + b.quantity, 0)} items)</span>
              <span>{formatINR(pricing.mrpTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Discount</span>
              <span className="text-[#0F766E] font-semibold">− {formatINR(pricing.productDiscount)}</span>
            </div>
            {pricing.couponDiscount > 0 && (
              <div className="flex justify-between">
                <span>Coupon ({appliedCoupon?.code})</span>
                <span className="text-[#0F766E] font-semibold">− {formatINR(pricing.couponDiscount)}</span>
              </div>
            )}
            {pricing.coinsDiscount > 0 && (
              <div className="flex justify-between">
                <span>MitraCoins Redeemed</span>
                <span className="text-[#0F766E] font-semibold">− {formatINR(pricing.coinsDiscount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Platform Fee</span>
              <span>{formatINR(pricing.platformFee)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Charges</span>
              <span className="text-[#0F766E] font-bold">
                {pricing.deliveryFee === 0 ? "FREE" : formatINR(pricing.deliveryFee)}
              </span>
            </div>
            <div className="pt-3 border-t border-dashed border-gray-300 flex justify-between text-base font-extrabold text-gray-950">
              <span>Total Payable</span>
              <span>{formatINR(pricing.totalPayable)}</span>
            </div>
            <div className="pt-2 border-t border-gray-100 text-xs font-bold text-[#0F766E]">
              Total Savings: {formatINR(pricing.totalSavings)}
            </div>
          </div>
          <div className="px-5 py-3 bg-[#FAF8F5] border-t border-gray-200 text-xs text-gray-600 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0B1120] shrink-0" />
            Safe &amp; Encrypted INR Payments • 100% Authentic &amp; Protected
          </div>
        </div>
      </div>

      {/* Real Razorpay / ShopMitra SecurePay Payment Gateway Modal */}
      {payMethod !== "COD" && (
        <PaymentGatewayModal
          open={gatewayModalOpen}
          session={gatewaySession}
          method={payMethod as GatewayPayMethod}
          initialDetails={{
            upiMode: upiMode === "vpa" ? "vpa" : "qr",
            upiApp,
            upiId,
            cardNumber,
            expiry: cardExpiry,
            cvv: cardCvv,
            bankName: selectedBank,
            emiTenure: `${emiTenure} Months No-Cost`,
            walletProvider: walletBrand,
          }}
          onClose={() => {
            setGatewayModalOpen(false);
            setGatewaySession(null);
          }}
          onSuccess={async (verified) => {
            await submitFinalOrder(verified);
          }}
        />
      )}
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm">Loading Checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
