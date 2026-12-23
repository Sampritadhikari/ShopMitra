"use client";

import React, { useEffect, useState } from "react";
import { X, Check, Copy } from "lucide-react";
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
    code: "MITRA500",
    title: "Flat ₹500 Off on Orders Above ₹2,999",
    discount_type: "flat",
    discount_value: 500,
    min_order: 2999,
    max_discount: 500,
  },
  {
    code: "CROWN10",
    title: "10% Instant Off (Up to ₹2,000) for Crown Shoppers",
    discount_type: "percent",
    discount_value: 10,
    min_order: 1999,
    max_discount: 2000,
  },
  {
    code: "FIRST200",
    title: "Flat ₹200 Off on Your Order Above ₹999",
    discount_type: "flat",
    discount_value: 200,
    min_order: 999,
    max_discount: 200,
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
  const [offerIdx, setOfferIdx] = useState(0);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setOfferIdx(0);
    fetch("/api/coupons")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.coupons) && d.coupons.length > 0) {
          setOffers(d.coupons.slice(0, 3));
        }
      })
      .catch(() => {});
  }, [open]);

  if (!open || offers.length === 0) return null;

  const active = offers[Math.min(offerIdx, offers.length - 1)];
  const isLast = offerIdx >= offers.length - 1;
  const heroValue =
    active.discount_type === "flat"
      ? `${formatINR(active.discount_value)} OFF`
      : `${active.discount_value}% OFF`;
  const isCopied = copiedCode === active.code;

  const copyCode = (code: string) => {
    try {
      navigator.clipboard?.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 1500);
    } catch {
      /* ignore */
    }
  };

  const handleGotIt = () => {
    if (!isLast) {
      setOfferIdx((i) => i + 1);
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[120] bg-[#070B14]/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative bg-[#0B1120]/95 backdrop-blur-2xl text-white rounded-3xl shadow-[0_32px_90px_-15px_rgba(0,0,0,0.85),0_0_45px_rgba(212,168,83,0.18)] border border-[#D4A853]/40 max-w-md w-full overflow-hidden">
        {/* Ambient Champagne Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-44 rounded-full bg-[#D4A853]/20 blur-3xl"
        />

        {/* Top Bar: Step Dots + Close */}
        <div className="relative px-6 pt-5 pb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {offers.map((o, idx) => (
              <span
                key={o.code}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  idx === offerIdx
                    ? "w-7 bg-[#D4A853]"
                    : idx < offerIdx
                    ? "w-2.5 bg-[#D4A853]/50"
                    : "w-2.5 bg-white/20"
                }`}
              />
            ))}
            <span className="ml-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-slate-400">
              Offer {offerIdx + 1} of {offers.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close offers"
            className="p-1.5 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Centered Single Offer Spotlight */}
        <div className="relative px-7 pt-3 pb-7 text-center space-y-5">
          <div className="space-y-2">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.24em] text-[#D4A853]">
              Exclusive Welcome Privilege
            </div>
            <div className="font-display font-extrabold text-4xl sm:text-5xl tracking-tight text-white">
              {heroValue}
            </div>
            <p className="text-sm text-slate-200 leading-relaxed max-w-xs mx-auto pt-1">
              {active.title}
            </p>
            <p className="text-xs text-slate-400 tabular-nums">
              Minimum order {formatINR(active.min_order)}
              {active.discount_type !== "flat" && active.max_discount > 0
                ? ` • Up to ${formatINR(active.max_discount)} savings`
                : ""}
            </p>
          </div>

          {/* Minimalist Promo Code Pill */}
          <div>
            <button
              type="button"
              onClick={() => copyCode(active.code)}
              className="inline-flex items-center gap-2.5 px-5 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-[#D4A853]/45 hover:border-[#D4A853] font-mono text-xs font-bold text-[#E7C677] tracking-wider transition-all cursor-pointer"
            >
              {isCopied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300">COPIED: {active.code}</span>
                </>
              ) : (
                <>
                  <span>CODE: {active.code}</span>
                  <Copy className="w-3.5 h-3.5 text-slate-400" />
                </>
              )}
            </button>
          </div>

          {/* Got It Button */}
          <div className="pt-1">
            <button
              type="button"
              onClick={handleGotIt}
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#E1BA68] hover:to-[#CFA34E] text-[#0B1120] font-display font-bold text-sm tracking-wide shadow-[0_10px_28px_-6px_rgba(212,168,83,0.45)] transition-all cursor-pointer"
            >
              {isLast ? "Got it" : "Got it → Next Offer"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
