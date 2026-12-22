"use client";

import React from "react";
import Link from "next/link";
import { Heart, Star, ShieldCheck, PackageCheck, ShoppingBag } from "lucide-react";
import { useShop } from "@/context/ShopContext";
import { formatINR, formatIndianCount } from "@/lib/format";
import type { ProductRow } from "@/lib/catalog";

export function ProductCard({
  product,
  compact = false,
}: {
  product: ProductRow;
  compact?: boolean;
}) {
  const { wishlistIds, toggleWishlist, addToCart } = useShop();
  const isWished = wishlistIds.includes(product.id);

  return (
    <div
      className={`group luxury-card rounded-2xl transition-all duration-300 hover:-translate-y-1.5 hover:border-[#D4A853] hover:shadow-[0_16px_38px_-10px_rgba(212,168,83,0.48)] flex flex-col relative overflow-hidden ${
        compact ? "w-[210px] sm:w-[232px] shrink-0" : "w-full"
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#D4A853]/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300"
      />
      {/* Wishlist Heart */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          toggleWishlist(product.id);
        }}
        aria-label="Toggle wishlist"
        className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-white/95 border border-[#E7E2DA] shadow-sm flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
      >
        <Heart
          className={`w-4 h-4 ${isWished ? "fill-rose-600 text-rose-600" : "text-slate-400"}`}
        />
      </button>

      {/* Open-Box Delivery micro-pill */}
      {product.is_open_box_eligible === 1 && !compact && (
        <span className="absolute top-3 left-3 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0B1120]/90 text-white text-[10px] font-semibold backdrop-blur-xs">
          <PackageCheck className="w-3 h-3 text-[#D4A853]" /> Open-Box
        </span>
      )}

      {/* Image Stage */}
      <Link href={`/product/${product.slug}`} className="block p-3 pb-0">
        <div className="aspect-square w-full flex items-center justify-center overflow-hidden rounded-xl bg-[#FAF8F5] p-3">
          <img
            src={product.image}
            alt={product.title}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500"
          />
        </div>
      </Link>

      {/* Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div>
          <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] text-[#C59B49] mb-1">
            {product.brand}
          </div>
          <Link
            href={`/product/${product.slug}`}
            className="font-display text-[13.5px] font-semibold text-[#0F172A] group-hover:text-[#8B651B] line-clamp-2 leading-snug block transition-colors"
          >
            {product.title}
          </Link>

          {/* Rating + MitraAssured */}
          <div className="flex items-center flex-wrap gap-1.5 mt-2">
            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#0B1120] text-[#D4A853] text-[11px] font-bold tabular-nums">
              {product.rating.toFixed(1)} <Star className="w-2.5 h-2.5 fill-[#D4A853]" />
            </span>
            <span className="text-[11.5px] text-slate-500 tabular-nums">
              ({formatIndianCount(product.rating_count)})
            </span>
            {product.is_assured === 1 && (
              <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[#312E81] bg-[#FBF5E6] border border-[#C59B49]/35 px-2 py-0.5 rounded-full">
                <ShieldCheck className="w-3 h-3 text-[#C59B49]" /> Assured
              </span>
            )}
          </div>
        </div>

        <div>
          {/* Price row */}
          <div className="flex items-baseline flex-wrap gap-1.5 tabular-nums">
            <span className="font-display text-[17px] font-extrabold text-[#0F172A]">
              {formatINR(product.price)}
            </span>
            {product.mrp > product.price && (
              <>
                <span className="text-xs text-slate-400 line-through">{formatINR(product.mrp)}</span>
                <span className="text-xs font-bold text-[#0F766E]">
                  {product.discount_percent}% off
                </span>
              </>
            )}
          </div>

          {!compact && (
            <div className="mt-1 text-[11px] text-[#0F766E] font-semibold">
              {product.price >= 499 ? "Complimentary delivery" : "Delivery ₹40"} • {product.delivery_days}d
            </div>
          )}

          {!compact && (
            <button
              type="button"
              onClick={() => addToCart(product.id, "Standard", 1)}
              className="mt-3 w-full py-2 rounded-full bg-[#0B1120] hover:bg-[#312E81] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-sm"
            >
              <ShoppingBag className="w-3.5 h-3.5 text-[#D4A853]" /> Add to Bag
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
