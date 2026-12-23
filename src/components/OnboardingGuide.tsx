"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Compass,
  Search,
  Layers,
  ShoppingBag,
  Package,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  X,
  CheckCircle2,
  MapPin,
} from "lucide-react";

interface GuideStep {
  title: string;
  badge: string;
  about: string;
  tip: string;
  href?: string;
  ctaLabel?: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const GUIDE_STEPS: GuideStep[] = [
  {
    title: "Smart Search & Pincode Delivery",
    badge: "Header Bar",
    about:
      "Search instantly across 3,570+ curated products with live suggestions, and set your 6-digit Indian pincode (or GPS) in the top bar for exact delivery dates.",
    tip: "Look at the top bar to switch your delivery city anytime.",
    href: "/search",
    ctaLabel: "Open Search",
    Icon: Search,
  },
  {
    title: "Curated Departments & Mega-Menus",
    badge: "Navigation Strip",
    about:
      "Hover over Mobiles, Electronics, Fashion, Home & Living, Appliances, or Beauty to preview subcategories, or click All Collections on the right.",
    tip: "Move your cursor across the ivory bar below the header.",
    href: "/category/mobiles",
    ctaLabel: "Browse Mobiles",
    Icon: Layers,
  },
  {
    title: "Curated Product Cards & Wishlist",
    badge: "Storefront",
    about:
      "Every product card shows verified ratings, MitraAssured authenticity, instant INR pricing, and one-click Wishlist or Add to Bag actions.",
    tip: "Click any product to view full specs, gallery & offers.",
    href: "/wishlist",
    ctaLabel: "View Wishlist",
    Icon: Sparkles,
  },
  {
    title: "Shopping Bag & Secure Checkout",
    badge: "Cart & Payments",
    about:
      "Review items in your Bag, apply discount coupons, redeem MitraCoins, and pay via UPI QR, Card, NetBanking, EMI, or Cash on Delivery.",
    tip: "Orders ₹499+ qualify for complimentary express delivery.",
    href: "/cart",
    ctaLabel: "Go to Bag",
    Icon: ShoppingBag,
  },
  {
    title: "Live Order & AWB Tracking",
    badge: "My Orders",
    about:
      "Track every order from seller confirmation through MitraKart hubs to your doorstep, view notifications, or request returns in one place.",
    tip: "Access My Orders from the top-right account menu.",
    href: "/orders",
    ctaLabel: "Track Orders",
    Icon: Package,
  },
];

export function OnboardingGuide({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const [view, setView] = useState<"purpose" | "tour">("purpose");
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setView("purpose");
      setStepIdx(0);
    }
  }, [open]);

  if (!open) return null;

  const currentStep = GUIDE_STEPS[stepIdx];
  const StepIcon = currentStep.Icon;

  const navigateAndClose = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div className="fixed inset-0 z-[110] bg-[#0B1120]/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="animate-welcome-up relative bg-white text-[#0F172A] rounded-3xl shadow-[0_28px_80px_-15px_rgba(11,17,32,0.65)] border border-[#D4A853]/50 max-w-xl w-full overflow-hidden">
        {/* Header */}
        <div className="bg-[#0B1120] text-white px-6 py-5 flex items-start justify-between gap-4 border-b border-[#D4A853]/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#D4A853] to-[#9A7228] text-[#0B1120] flex items-center justify-center shrink-0 shadow">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <div className="font-display font-extrabold text-base sm:text-lg tracking-tight">
                Welcome to Shop<span className="text-[#D4A853]">Mitra</span>
              </div>
              <p className="text-xs text-slate-300">
                {view === "purpose"
                  ? "Quick guide & navigation — tell us what you're looking for"
                  : `Component Guide • Step ${stepIdx + 1} of ${GUIDE_STEPS.length}`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        {view === "purpose" ? (
          <div className="p-6 space-y-5">
            {/* Short About ShopMitra */}
            <div className="rounded-2xl bg-[#FAF8F5] border border-[#E7E2DA] p-4">
              <div className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#C59B49] mb-1">
                About ShopMitra
              </div>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                ShopMitra is a curated Indian marketplace for flagship smartphones, electronics,
                fashion, home &amp; appliances — featuring MitraAssured authenticity, instant
                UPI/Card/COD checkout, and live MitraKart hub-to-doorstep tracking.
              </p>
            </div>

            {/* Purpose / Intent Navigation */}
            <div>
              <div className="font-display font-bold text-sm text-[#0F172A] mb-3">
                What brings you here today?
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => navigateAndClose("/search")}
                  className="group text-left p-3.5 rounded-2xl border border-[#E7E2DA] hover:border-[#D4A853] hover:bg-[#FAF8F5] hover:shadow-[0_10px_24px_-8px_rgba(212,168,83,0.45)] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-1">
                    <Search className="w-4 h-4 text-[#C59B49]" />
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0B1120] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="font-display font-bold text-xs sm:text-sm text-[#0F172A]">
                    Explore &amp; Shop Products
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Browse 3,570+ items across all departments
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateAndClose("/orders")}
                  className="group text-left p-3.5 rounded-2xl border border-[#E7E2DA] hover:border-[#D4A853] hover:bg-[#FAF8F5] hover:shadow-[0_10px_24px_-8px_rgba(212,168,83,0.45)] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-1">
                    <Package className="w-4 h-4 text-[#C59B49]" />
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0B1120] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="font-display font-bold text-xs sm:text-sm text-[#0F172A]">
                    Track My Order / AWB
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Check live delivery &amp; shipment status
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigateAndClose("/cart")}
                  className="group text-left p-3.5 rounded-2xl border border-[#E7E2DA] hover:border-[#D4A853] hover:bg-[#FAF8F5] hover:shadow-[0_10px_24px_-8px_rgba(212,168,83,0.45)] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-1">
                    <ShoppingBag className="w-4 h-4 text-[#C59B49]" />
                    <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#0B1120] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="font-display font-bold text-xs sm:text-sm text-[#0F172A]">
                    View Bag &amp; Checkout
                  </div>
                  <div className="text-[11px] text-slate-600 mt-0.5">
                    Apply coupons &amp; complete payment
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setView("tour")}
                  className="group text-left p-3.5 rounded-2xl bg-[#0B1120] text-white border border-[#D4A853]/60 hover:bg-[#1E293B] hover:shadow-[0_10px_24px_-8px_rgba(212,168,83,0.5)] transition-all cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-1">
                    <Compass className="w-4 h-4 text-[#D4A853]" />
                    <ArrowRight className="w-3.5 h-3.5 text-[#D4A853] group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="font-display font-bold text-xs sm:text-sm">
                    Take 5-Step Site Tour
                  </div>
                  <div className="text-[11px] text-slate-300 mt-0.5">
                    Learn how each section works
                  </div>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#C59B49]" /> You can reopen this anytime from &ldquo;Site Guide&rdquo;
              </span>
              <button
                type="button"
                onClick={onClose}
                className="text-xs font-semibold text-slate-600 hover:text-[#0B1120] cursor-pointer"
              >
                Skip for now
              </button>
            </div>
          </div>
        ) : (
          <div className="p-6 space-y-5">
            {/* Step Progress Pills */}
            <div className="flex items-center gap-1.5">
              {GUIDE_STEPS.map((s, idx) => (
                <button
                  key={s.title}
                  type="button"
                  onClick={() => setStepIdx(idx)}
                  aria-label={`Step ${idx + 1}: ${s.title}`}
                  className={`h-1.5 flex-1 rounded-full transition-all cursor-pointer ${
                    idx === stepIdx
                      ? "bg-[#C59B49]"
                      : idx < stepIdx
                      ? "bg-[#0B1120]"
                      : "bg-[#E7E2DA]"
                  }`}
                />
              ))}
            </div>

            {/* Active Component Card */}
            <div className="rounded-2xl bg-[#FAF8F5] border border-[#E7E2DA] p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B1120] text-[#D4A853] text-[10.5px] font-bold uppercase tracking-wider">
                  <StepIcon className="w-3.5 h-3.5" /> {currentStep.badge}
                </span>
                {currentStep.href && currentStep.ctaLabel && (
                  <button
                    type="button"
                    onClick={() => navigateAndClose(currentStep.href!)}
                    className="text-xs font-bold text-[#312E81] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    {currentStep.ctaLabel} <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <h3 className="font-display text-lg font-extrabold text-[#0F172A]">
                {currentStep.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                {currentStep.about}
              </p>

              <div className="flex items-start gap-2 pt-2 border-t border-[#E7E2DA] text-xs text-[#0F766E] font-medium">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{currentStep.tip}</span>
              </div>
            </div>

            {/* Tour Controls */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  if (stepIdx === 0) setView("purpose");
                  else setStepIdx((i) => i - 1);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full border border-[#E7E2DA] hover:bg-[#FAF8F5] text-xs font-bold text-[#0F172A] cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> {stepIdx === 0 ? "Back" : "Previous"}
              </button>

              {stepIdx < GUIDE_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => i + 1)}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#E1BA68] hover:to-[#CFA34E] text-[#0B1120] text-xs font-bold shadow-md cursor-pointer"
                >
                  Next Component <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#0B1120] hover:bg-[#1E293B] text-[#D4A853] text-xs font-bold shadow-md cursor-pointer"
                >
                  Finish &amp; Start Shopping <CheckCircle2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
