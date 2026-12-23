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
    <div className="fixed inset-0 z-[120] bg-[#070B14]/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative bg-[#0B1120]/95 backdrop-blur-2xl text-white rounded-3xl shadow-[0_32px_90px_-15px_rgba(0,0,0,0.85),0_0_40px_rgba(212,168,83,0.16)] border border-[#D4A853]/35 max-w-[460px] w-full overflow-hidden">
        {/* Subtle Champagne Ambient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full bg-[#D4A853]/15 blur-3xl"
        />

        {/* Header */}
        <div className="relative px-7 pt-7 pb-5 border-b border-white/10 flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#D4A853]">
              Welcome Privileges
            </div>
            <h2 className="font-display font-bold text-2xl tracking-tight text-white mt-1.5">
              Curated Member Offers
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Tap any code below to copy &amp; redeem at checkout.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close offers"
            className="p-2 rounded-full text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Architectural Offer Rows */}
        <div className="relative p-6 space-y-3">
          {offers.map((offer) => {
            const heroValue =
              offer.discount_type === "flat"
                ? formatINR(offer.discount_value)
                : `${offer.discount_value}%`;
            const isCopied = copiedCode === offer.code;

            return (
              <button
                key={offer.code}
                type="button"
                onClick={() => copyCode(offer.code)}
                className="w-full text-left group rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 hover:border-[#D4A853]/60 hover:shadow-[0_10px_28px_-10px_rgba(212,168,83,0.35)] px-4 py-3.5 flex items-center gap-4 transition-all duration-200 cursor-pointer"
              >
                {/* Left: Bold Typographic Value */}
                <div className="w-20 shrink-0 text-center pr-3 border-r border-white/10">
                  <div className="font-display font-extrabold text-lg text-[#D4A853] tabular-nums leading-none">
                    {heroValue}
                  </div>
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-slate-400 mt-1">
                    Instant Off
                  </div>
                </div>

                {/* Center: Details */}
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white group-hover:text-[#E7C677] transition-colors line-clamp-1">
                    {offer.title}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                    Min. spend {formatINR(offer.min_order)}
                    {offer.discount_type !== "flat" && offer.max_discount > 0
                      ? ` • Max ${formatINR(offer.max_discount)}`
                      : ""}
                  </div>
                </div>

                {/* Right: Minimalist Code Pill */}
                <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#070B14] border border-[#D4A853]/35 group-hover:border-[#D4A853] font-mono text-[11px] font-semibold text-[#E7C677] transition-colors">
                  {isCopied ? (
                    <>
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span className="text-emerald-300">Copied</span>
                    </>
                  ) : (
                    <>
                      <span>{offer.code}</span>
                      <Copy className="w-3 h-3 text-slate-400 group-hover:text-[#D4A853]" />
                    </>
                  )}
                </span>
              </button>
            );
          })}

          {/* Got It Action */}
          <div className="pt-3">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#E1BA68] hover:to-[#CFA34E] text-[#0B1120] font-display font-bold text-sm tracking-wide shadow-[0_10px_28px_-6px_rgba(212,168,83,0.45)] transition-all cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
