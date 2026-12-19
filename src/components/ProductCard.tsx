"use client";

import React from "react";
import Link from "next/link";
import { Heart, Star, ShieldCheck, PackageCheck, ShoppingCart } from "lucide-react";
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
      className={`group bg-white border border-[#E2E8E5] rounded-[4px] hover:shadow-lg transition-all duration-200 flex flex-col relative overflow-hidden ${
        compact ? "w-[195px] sm:w-[215px] shrink-0" : "w-full"
      }`}
    >
      {/* Wishlist Heart */}
      <button
        type="button"
        onClick={(e) => {
          e.preventDefault();
          toggleWishlist(product.id);
        }}
        aria-label="Toggle wishlist"
        className="absolute top-2.5 right-2.5 z-10 w-8 h-8 rounded-full bg-white/90 border border-gray-100 shadow-sm flex items-center justify-center hover:scale-110 transition-transform cursor-pointer"
      >
        <Heart
          className={`w-4 h-4 ${isWished ? "fill-rose-600 text-rose-600" : "text-gray-400"}`}
        />
      </button>

      {/* Open-Box Delivery micro-pill */}
      {product.is_open_box_eligible === 1 && !compact && (
        <span className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#064E3B]/90 text-white text-[10px] font-semibold">
          <PackageCheck className="w-3 h-3 text-[#E5C158]" /> Open-Box
        </span>
      )}

      {/* Image */}
      <Link href={`/product/${product.slug}`} className="block p-3 pb-2 bg-white">
        <div className="aspect-square w-full flex items-center justify-center overflow-hidden rounded bg-white">
          <img
            src={product.image}
            alt={product.title}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
          />
        </div>
      </Link>

      {/* Body */}
      <div className="p-3 pt-1 flex-1 flex flex-col justify-between gap-2">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5">
            {product.brand}
          </div>
          <Link
            href={`/product/${product.slug}`}
            className="text-[13px] font-medium text-gray-900 hover:text-[#064E3B] line-clamp-2 leading-snug block"
          >
            {product.title}
          </Link>

          {/* Rating + MitraAssured */}
          <div className="flex items-center flex-wrap gap-1.5 mt-1.5">
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-[3px] bg-[#047857] text-white text-[11px] font-bold">
              {product.rating.toFixed(1)} <Star className="w-2.5 h-2.5 fill-white" />
            </span>
            <span className="text-[11.5px] text-gray-500">
              ({formatIndianCount(product.rating_count)})
            </span>
            {product.is_assured === 1 && (
              <span className="inline-flex items-center gap-0.5 text-[10.5px] font-bold text-[#064E3B] bg-amber-50 border border-[#C68B28]/40 px-1.5 py-0.5 rounded">
                <ShieldCheck className="w-3 h-3 text-[#C68B28]" /> Assured
              </span>
            )}
          </div>
        </div>

        <div>
          {/* Price row */}
          <div className="flex items-baseline flex-wrap gap-1.5">
            <span className="text-[16px] font-bold text-gray-950">{formatINR(product.price)}</span>
            {product.mrp > product.price && (
              <>
                <span className="text-xs text-gray-400 line-through">{formatINR(product.mrp)}</span>
                <span className="text-xs font-bold text-[#047857]">
                  {product.discount_percent}% off
                </span>
              </>
            )}
          </div>

          {!compact && (
            <div className="mt-1 text-[11px] text-emerald-800 font-medium">
              {product.price >= 499 ? "Free delivery" : "Delivery ₹40"} • By {product.delivery_days}d
            </div>
          )}

          {!compact && (
            <button
              type="button"
              onClick={() => addToCart(product.id, "Standard", 1)}
              className="mt-2.5 w-full py-1.5 rounded-[3px] border border-[#064E3B]/30 text-[#064E3B] hover:bg-[#064E3B] hover:text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <ShoppingCart className="w-3.5 h-3.5" /> Add to Cart
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
