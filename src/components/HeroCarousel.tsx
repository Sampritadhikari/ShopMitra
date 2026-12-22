"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ArrowRight, Sparkles } from "lucide-react";
import type { BannerRow } from "@/lib/catalog";

export function HeroCarousel({ banners }: { banners: BannerRow[] }) {
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (banners.length <= 1) return;
    const t = setInterval(() => {
      setIdx((prev) => (prev + 1) % banners.length);
    }, 5500);
    return () => clearInterval(t);
  }, [banners.length]);

  if (banners.length === 0) return null;
  const active = banners[idx];

  return (
    <section className="relative rounded-3xl overflow-hidden shadow-[0_24px_60px_-15px_rgba(11,17,32,0.28)] bg-[#0B1120] border border-[#E7E2DA]/40">
      <div className="relative h-[270px] sm:h-[360px] md:h-[420px] w-full">
        <img
          src={active.image}
          alt={active.title}
          className="w-full h-full object-cover object-center transition-all duration-700"
        />
        {/* Luxury Midnight Obsidian & Indigo Editorial Scrim */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0B1120]/95 via-[#0B1120]/75 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120]/60 via-transparent to-transparent" />

        <div className="absolute inset-0 flex items-center px-7 sm:px-14 md:px-20">
          <div className="max-w-xl text-white space-y-3 sm:space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4A853]/15 border border-[#D4A853]/50 text-[#E7C677] text-[10px] sm:text-xs font-bold tracking-[0.14em] uppercase backdrop-blur-sm">
              <Sparkles className="w-3 h-3" /> {active.badge}
            </span>
            <h1 className="font-display text-2xl sm:text-4xl md:text-5xl font-extrabold leading-[1.12] tracking-tight text-white">
              {active.title}
            </h1>
            <p className="text-xs sm:text-sm md:text-base text-slate-200 leading-relaxed line-clamp-2 max-w-md">
              {active.subtitle}
            </p>
            <div className="pt-1.5">
              <Link
                href={active.cta_href}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#E1BA68] hover:to-[#CFA34E] text-[#0B1120] font-bold text-xs sm:text-sm shadow-xl transition-all"
              >
                {active.cta_text} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* Circular Glassmorphic Navigation Controls */}
        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => setIdx((prev) => (prev - 1 + banners.length) % banners.length)}
          className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white shadow-lg flex items-center justify-center cursor-pointer transition-all"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => setIdx((prev) => (prev + 1) % banners.length)}
          className="absolute right-4 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/20 text-white shadow-lg flex items-center justify-center cursor-pointer transition-all"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Pill Indicators */}
        <div className="absolute bottom-4 left-7 sm:left-14 md:left-20 flex items-center gap-2">
          {banners.map((b, bIdx) => (
            <button
              key={b.id}
              onClick={() => setIdx(bIdx)}
              aria-label={`Slide ${bIdx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                bIdx === idx ? "w-8 bg-[#D4A853]" : "w-2 bg-white/40 hover:bg-white/75"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
