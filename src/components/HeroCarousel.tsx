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
    <section className="relative rounded-md overflow-hidden shadow-md bg-[#053E2F]">
      <div className="relative h-[220px] sm:h-[290px] md:h-[340px] w-full">
        <img
          src={active.image}
          alt={active.title}
          className="w-full h-full object-cover object-center transition-all duration-500"
        />
        {/* Luxury Emerald Scrim for Crisp Left Typography */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#042A20]/95 via-[#053E2F]/75 to-transparent" />

        <div className="absolute inset-0 flex items-center px-8 sm:px-14 md:px-16">
          <div className="max-w-lg text-white space-y-2.5 sm:space-y-3.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#E5C158] text-[10px] sm:text-xs font-bold tracking-wider uppercase">
              <Sparkles className="w-3 h-3" /> {active.badge}
            </span>
            <h1 className="text-xl sm:text-3xl md:text-4xl font-extrabold leading-tight tracking-tight">
              {active.title}
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/90 leading-relaxed line-clamp-2">
              {active.subtitle}
            </p>
            <div className="pt-1">
              <Link
                href={active.cta_href}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[3px] bg-[#C68B28] hover:bg-[#B0791E] text-white font-bold text-xs sm:text-sm shadow-lg transition-colors"
              >
                {active.cta_text} <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* Left / Right Flipkart-style white rounded-edge arrows */}
        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => setIdx((prev) => (prev - 1 + banners.length) % banners.length)}
          className="absolute left-0 top-1/2 -translate-y-1/2 w-9 h-20 bg-white/90 hover:bg-white text-gray-800 rounded-r-md shadow-md flex items-center justify-center cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => setIdx((prev) => (prev + 1) % banners.length)}
          className="absolute right-0 top-1/2 -translate-y-1/2 w-9 h-20 bg-white/90 hover:bg-white text-gray-800 rounded-l-md shadow-md flex items-center justify-center cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>

        {/* Indicators */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
          {banners.map((b, bIdx) => (
            <button
              key={b.id}
              onClick={() => setIdx(bIdx)}
              aria-label={`Slide ${bIdx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                bIdx === idx ? "w-7 bg-[#E5C158]" : "w-2 bg-white/50 hover:bg-white/80"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
