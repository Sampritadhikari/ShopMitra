"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, History, Sparkles } from "lucide-react";
import { ProductCard } from "./ProductCard";
import type { ProductRow } from "@/lib/catalog";

export function RecentlyViewedShelf() {
  const [items, setItems] = useState<ProductRow[]>([]);
  const [isRecent, setIsRecent] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let slugs: string[] = [];
    try {
      const raw = localStorage.getItem("shopmitra_recent");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          slugs = parsed.filter((s): s is string => typeof s === "string").slice(0, 10);
        }
      }
    } catch {
      /* ignore localStorage read failure */
    }

    const url =
      slugs.length > 0
        ? `/api/products?slugs=${encodeURIComponent(slugs.join(","))}`
        : "/api/products?sort=rating&limit=10";

    fetch(url)
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.items) && d.items.length > 0) {
          setItems(d.items);
          setIsRecent(slugs.length > 0);
        } else if (slugs.length > 0) {
          return fetch("/api/products?sort=rating&limit=10")
            .then((r2) => r2.json())
            .then((d2) => {
              setItems(d2.items || []);
              setIsRecent(false);
            });
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  if (!loaded || items.length === 0) return null;

  return (
    <section className="luxury-card rounded-3xl p-5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#C59B49]">
            {isRecent ? "Continue Exploring" : "Editor's Choice"}
          </span>
          <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0F172A] flex items-center gap-2 mt-0.5">
            {isRecent ? (
              <>
                <History className="w-5 h-5 text-[#312E81]" /> Recently Viewed Pieces
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 text-[#C59B49]" /> Crown Rated Picks For You
              </>
            )}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            {isRecent
              ? "Live pricing & stock refreshed from our marketplace catalog"
              : "Customer-favourite products with 4.5+ verified ratings"}
          </p>
        </div>
        <Link
          href="/search?sort=rating"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B1120] hover:bg-[#312E81] text-white text-xs font-bold transition-colors"
        >
          View All <ChevronRight className="w-3.5 h-3.5 text-[#D4A853]" />
        </Link>
      </div>
      <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} compact />
        ))}
      </div>
    </section>
  );
}
