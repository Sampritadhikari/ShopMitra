"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  Sparkles,
  Shirt,
  Smartphone,
  Laptop,
  Gem,
  Sofa,
  Tv,
  Baby,
  ShoppingBasket,
  Car,
  Dumbbell,
  BookOpen,
  Bike,
} from "lucide-react";
import type { CategoryRow } from "@/lib/catalog";

interface StripItem {
  key: string;
  label: string;
  href: string;
  categorySlug?: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const STRIP_ITEMS: StripItem[] = [
  { key: "for-you", label: "Curated", href: "/", Icon: Sparkles },
  { key: "fashion", label: "Fashion", href: "/category/fashion", categorySlug: "fashion", Icon: Shirt },
  { key: "mobiles", label: "Mobiles", href: "/category/mobiles", categorySlug: "mobiles", Icon: Smartphone },
  { key: "electronics", label: "Electronics", href: "/category/electronics", categorySlug: "electronics", Icon: Laptop },
  { key: "beauty", label: "Beauty", href: "/subcategory/makeup-fragrances", categorySlug: "beauty-toys", Icon: Gem },
  { key: "home", label: "Home", href: "/category/home-furniture", categorySlug: "home-furniture", Icon: Sofa },
  { key: "appliances", label: "Appliances", href: "/category/appliances", categorySlug: "appliances", Icon: Tv },
  { key: "toys", label: "Kids & Baby", href: "/subcategory/toys-baby", Icon: Baby },
  { key: "grocery", label: "Gourmet", href: "/category/grocery", categorySlug: "grocery", Icon: ShoppingBasket },
  { key: "auto", label: "Auto", href: "/subcategory/auto-accessories", categorySlug: "auto", Icon: Car },
  { key: "sports", label: "Fitness", href: "/subcategory/sports-fitness", Icon: Dumbbell },
  { key: "books", label: "Books", href: "/category/books-stationery", categorySlug: "books-stationery", Icon: BookOpen },
  { key: "two-wheelers", label: "EV & Rides", href: "/subcategory/two-wheelers", Icon: Bike },
];

export function CategoryBar({ categories }: { categories: CategoryRow[] }) {
  const pathname = usePathname();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  return (
    <nav className="bg-white/95 backdrop-blur-md border-b border-[#E7E2DA] relative z-30">
      <div className="max-w-[1440px] mx-auto px-3 sm:px-6">
        <div className="flex items-center justify-between overflow-x-auto no-scrollbar gap-1.5 py-2">
          {STRIP_ITEMS.map((item) => {
            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname === item.href || pathname.startsWith(item.href + "/");
            const matchedCat = item.categorySlug
              ? categories.find((c) => c.slug === item.categorySlug)
              : undefined;
            const isHovered = hoveredKey === item.key && matchedCat?.subcategories?.length;
            const Icon = item.Icon;

            return (
              <div
                key={item.key}
                onMouseEnter={() => setHoveredKey(item.key)}
                onMouseLeave={() => setHoveredKey(null)}
                className="relative shrink-0"
              >
                <Link
                  href={item.href}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold transition-all whitespace-nowrap ${
                    isActive
                      ? "bg-[#0B1120] text-[#D4A853] shadow-sm"
                      : "text-[#0F172A] hover:bg-[#FAF8F5] hover:text-[#312E81]"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? "text-[#D4A853]" : "text-[#C59B49]"}`} />
                  <span>{item.label}</span>
                </Link>

                {/* Mega-Menu Subcategory Preview on Hover */}
                {isHovered && matchedCat && (
                  <div className="hidden lg:block absolute top-full left-0 pt-2 w-[300px] z-50">
                    <div className="bg-white rounded-2xl shadow-2xl border border-[#E7E2DA] overflow-hidden">
                      <div className="px-4 py-3 bg-[#0B1120] text-white flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold font-display">{matchedCat.name}</div>
                          <div className="text-[10px] text-slate-300">
                            {matchedCat.product_count}+ Curated Pieces
                          </div>
                        </div>
                        <Link
                          href={`/category/${matchedCat.slug}`}
                          className="text-[11px] font-semibold text-[#D4A853] hover:underline flex items-center gap-0.5"
                        >
                          View All <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                      <div className="p-2 divide-y divide-[#F1ECE4]">
                        {matchedCat.subcategories?.map((sub) => (
                          <Link
                            key={sub.slug}
                            href={`/subcategory/${sub.slug}`}
                            className="flex items-center gap-3 p-2 rounded-xl hover:bg-[#FAF8F5] transition-colors"
                          >
                            <img
                              src={sub.image}
                              alt={sub.name}
                              className="w-10 h-10 object-contain rounded-lg border border-[#E7E2DA] bg-white shrink-0 p-1"
                            />
                            <div className="min-w-0 flex-1 text-left">
                              <div className="text-xs font-semibold text-[#0F172A] truncate">
                                {sub.name}
                              </div>
                              <div className="text-[11px] text-[#0F766E] font-medium">
                                {sub.product_count || 105}+ Items
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
