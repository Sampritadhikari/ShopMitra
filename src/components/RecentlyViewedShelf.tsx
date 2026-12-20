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
    <section className="bg-white rounded-[4px] border border-[#E2E8E5] p-4">
      <div className="flex items-center justify-between mb-3.5">
        <div>
          <h2 className="text-base sm:text-xl font-bold text-gray-900 flex items-center gap-2">
            {isRecent ? (
              <>
                <History className="w-5 h-5 text-[#064E3B]" /> Recently Viewed Items
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 text-[#C68B28]" /> Top Rated Crown Picks For You
              </>
            )}
          </h2>
          <p className="text-xs text-gray-500">
            {isRecent
              ? "Live pricing & stock refreshed from our marketplace catalog"
              : "Customer-favourite products with 4.5+ verified ratings"}
          </p>
        </div>
        <Link
          href="/search?sort=rating"
          className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white text-xs font-semibold transition-colors"
        >
          View All <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>
      <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
        {items.map((p) => (
          <ProductCard key={p.id} product={p} compact />
        ))}
      </div>
    </section>
  );
}
