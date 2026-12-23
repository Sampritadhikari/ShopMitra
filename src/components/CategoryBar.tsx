"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronDown, Sparkles } from "lucide-react";
import type { CategoryRow } from "@/lib/catalog";

interface NavItem {
  key: string;
  label: string;
  href: string;
  categorySlug?: string;
}

const PRIMARY_NAV: NavItem[] = [
  { key: "curated", label: "The Edit", href: "/" },
  { key: "mobiles", label: "Mobiles", href: "/category/mobiles", categorySlug: "mobiles" },
  { key: "electronics", label: "Electronics", href: "/category/electronics", categorySlug: "electronics" },
  { key: "fashion", label: "Fashion", href: "/category/fashion", categorySlug: "fashion" },
  { key: "home", label: "Home & Living", href: "/category/home-furniture", categorySlug: "home-furniture" },
  { key: "appliances", label: "Appliances", href: "/category/appliances", categorySlug: "appliances" },
  { key: "beauty", label: "Beauty", href: "/subcategory/makeup-fragrances", categorySlug: "beauty-toys" },
];

export function CategoryBar({ categories }: { categories: CategoryRow[] }) {
  const pathname = usePathname();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [allOpen, setAllOpen] = useState(false);
  const [glowPos, setGlowPos] = useState<{ x: number; y: number; visible: boolean }>({
    x: 0,
    y: 0,
    visible: false,
  });

  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    setGlowPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      visible: true,
    });
  };

  return (
    <nav
      data-tour="categories"
      onMouseMove={handleMouseMove}
      onMouseLeave={() => setGlowPos((prev) => ({ ...prev, visible: false }))}
      className="bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E7E2DA] relative z-30"
    >
      {/* Interactive Cursor-Following Golden Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-300"
        style={{ opacity: glowPos.visible ? 1 : 0 }}
      >
        <div
          className="absolute w-56 h-24 -translate-x-1/2 -translate-y-1/2 rounded-full blur-xl"
          style={{
            left: `${glowPos.x}px`,
            top: `${glowPos.y}px`,
            background:
              "radial-gradient(circle, rgba(212,168,83,0.45) 0%, rgba(197,155,73,0.22) 45%, rgba(212,168,83,0) 75%)",
          }}
        />
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 relative">
        <div className="flex items-center justify-between gap-6 h-11">
          {/* Clean, Airy Editorial Links */}
          <div className="flex items-center gap-5 sm:gap-8 overflow-x-auto no-scrollbar">
            {PRIMARY_NAV.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href || pathname.startsWith(item.href + "/");
              const matchedCat = item.categorySlug
                ? categories.find((c) => c.slug === item.categorySlug)
                : undefined;
              const isHovered = hoveredKey === item.key && matchedCat?.subcategories?.length;

              return (
                <div
                  key={item.key}
                  onMouseEnter={() => setHoveredKey(item.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className="relative shrink-0 h-11 flex items-center"
                >
                  <Link
                    href={item.href}
                    className={`relative text-[12px] sm:text-[13px] tracking-[0.04em] whitespace-nowrap transition-all duration-200 px-2.5 py-1.5 rounded-full ${
                      isActive
                        ? "font-bold text-[#0B1120] shadow-[0_0_16px_rgba(212,168,83,0.4)] bg-[#D4A853]/15"
                        : "font-medium text-[#475569] hover:text-[#8B651B] hover:bg-[#D4A853]/15 hover:shadow-[0_0_18px_rgba(212,168,83,0.55)]"
                    }`}
                  >
                    {item.label}
                    {isActive && (
                      <span className="absolute left-0 right-0 -bottom-[11px] h-[2px] bg-[#C59B49] rounded-full" />
                    )}
                  </Link>

                  {/* Luxury Mega-Menu Dropdown */}
                  {isHovered && matchedCat && (
                    <div className="hidden lg:block absolute top-full left-0 pt-1 w-[310px] z-50">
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

          {/* Right: Clean "All Collections" Mega-Dropdown */}
          <div
            className="relative shrink-0 h-11 flex items-center"
            onMouseEnter={() => setAllOpen(true)}
            onMouseLeave={() => setAllOpen(false)}
          >
            <button
              type="button"
              onClick={() => setAllOpen((prev) => !prev)}
              className="inline-flex items-center gap-1.5 text-[12px] font-semibold tracking-wide text-[#0B1120] hover:text-[#8B651B] hover:bg-[#D4A853]/15 hover:shadow-[0_0_18px_rgba(212,168,83,0.55)] px-3 py-1.5 rounded-full transition-all duration-200 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#C59B49]" />
              <span>All Collections</span>
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            </button>

            {allOpen && (
              <div className="absolute right-0 top-full pt-1 w-[340px] sm:w-[460px] z-50">
                <div className="bg-white rounded-2xl shadow-2xl border border-[#E7E2DA] p-4">
                  <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-[#E7E2DA]">
                    <span className="font-display text-xs font-bold uppercase tracking-wider text-[#0B1120]">
                      Explore Every Department
                    </span>
                    <Link
                      href="/search"
                      onClick={() => setAllOpen(false)}
                      className="text-xs font-bold text-[#312E81] hover:underline"
                    >
                      Full Catalog →
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {categories.map((cat) => (
                      <Link
                        key={cat.slug}
                        href={`/category/${cat.slug}`}
                        onClick={() => setAllOpen(false)}
                        className="flex items-center gap-2.5 p-2 rounded-xl hover:bg-[#FAF8F5] border border-transparent hover:border-[#E7E2DA] transition-all"
                      >
                        <img
                          src={cat.image}
                          alt={cat.name}
                          className="w-9 h-9 rounded-lg object-contain bg-white border border-[#E7E2DA] p-1 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#0F172A] truncate">
                            {cat.name}
                          </div>
                          <div className="text-[10.5px] text-[#0F766E] font-medium">
                            {cat.product_count}+ Pieces
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
