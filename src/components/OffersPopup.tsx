"use client";

import React, { useEffect, useState } from "react";
import { Tag, Percent, CreditCard, Sparkles, X, Check } from "lucide-react";
import { formatINR } from "@/lib/format";

interface OfferCoupon {
  code: string;
  title: string;
  discount_type: string;
  discount_value: number;
  min_order: number;
  max_discount: number;
}

const FALLBACK_OFFERS: OfferCoupon[] = [
  {
    code: "MITRA10",
    title: "10% Instant Savings on Flagship Tech & Fashion",
    discount_type: "percent",
    discount_value: 10,
    min_order: 1999,
    max_discount: 2500,
  },
  {
    code: "WELCOME500",
    title: "Flat ₹500 Off on Your First Curated Order",
    discount_type: "flat",
    discount_value: 500,
    min_order: 2999,
    max_discount: 500,
  },
  {
    code: "FESTIVE15",
    title: "15% Off on Home, Appliances & Luxury Lifestyle",
    discount_type: "percent",
    discount_value: 15,
    min_order: 4999,
    max_discount: 3500,
  },
];

export function OffersPopup({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [offers, setOffers] = useState<OfferCoupon[]>(FALLBACK_OFFERS);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch("/api/coupons")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.coupons) && d.coupons.length > 0) {
          setOffers(d.coupons.slice(0, 3));
        }
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const copyCode = (code: string) => {
    try {
      navigator.clipboard?.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-[#0B1120]/70 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative bg-white text-[#0F172A] rounded-3xl shadow-[0_30px_90px_-15px_rgba(11,17,32,0.7)] border border-[#D4A853]/60 max-w-lg w-full overflow-hidden">
        {/* Top Obsidian & Gold Header */}
        <div className="bg-gradient-to-r from-[#0B1120] via-[#131C33] to-[#1E1B4B] text-white px-6 py-5 flex items-start justify-between gap-4 border-b border-[#D4A853]/30">
          <div>
            <div className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#D4A853] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" /> Exclusive Offers
            </div>
            <h2 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight mt-0.5">
              Today&apos;s Curated Deals
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Apply these promo codes at checkout for instant INR savings
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close offers"
            className="p-1.5 rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Offer Cards */}
        <div className="p-5 sm:p-6 space-y-3 bg-[#FAF8F5]">
          {offers.map((offer, idx) => {
            const Icon = idx === 0 ? Percent : idx === 1 ? Tag : CreditCard;
            const discountLabel =
              offer.discount_type === "flat"
                ? `${formatINR(offer.discount_value)} OFF`
                : `${offer.discount_value}% OFF`;

            return (
              <div
                key={offer.code}
                className="group bg-white rounded-2xl border border-[#E7E2DA] hover:border-[#D4A853] hover:shadow-[0_10px_26px_-8px_rgba(212,168,83,0.42)] p-4 flex items-center justify-between gap-3 transition-all duration-200"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-[#0B1120] text-[#D4A853] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-display font-extrabold text-sm text-[#0F766E]">
                        {discountLabel}
                      </span>
                      <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#FBF5E6] border border-[#C59B49]/40 text-[#8B651B]">
                        {offer.code}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-[#0F172A] mt-1 line-clamp-1">
                      {offer.title}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      Min. order {formatINR(offer.min_order)}
                      {offer.discount_type !== "flat" && offer.max_discount > 0
                        ? ` • Up to ${formatINR(offer.max_discount)}`
                        : ""}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => copyCode(offer.code)}
                  className="px-3 py-1.5 rounded-full border border-[#E7E2DA] hover:border-[#0B1120] text-[11px] font-bold text-[#0B1120] bg-[#FAF8F5] hover:bg-white shrink-0 transition-colors cursor-pointer inline-flex items-center gap-1"
                >
                  {copiedCode === offer.code ? (
                    <>
                      <Check className="w-3 h-3 text-[#0F766E]" /> Copied
                    </>
                  ) : (
                    "Copy"
                  )}
                </button>
              </div>
            );
          })}

          {/* Got It Button */}
          <div className="pt-2">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#E1BA68] hover:to-[#CFA34E] text-[#0B1120] font-display font-extrabold text-sm shadow-lg transition-all cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
