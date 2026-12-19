"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import type { CategoryRow } from "@/lib/catalog";

interface StripItem {
  key: string;
  label: string;
  href: string;
  categorySlug?: string;
  renderIcon: (active: boolean) => React.ReactNode;
}

const STRIP_ITEMS: StripItem[] = [
  {
    key: "for-you",
    label: "For You",
    href: "/",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <path d="M12 12V10a6 6 0 0 1 12 0v2" stroke="#111827" strokeWidth="1.9" strokeLinecap="round" />
        <rect x="7" y="12" width="22" height="18" rx="3" fill="#fff" stroke="#111827" strokeWidth="1.9" />
        <path d="M13 17a5 5 0 0 0 10 0" stroke="#D4AF37" strokeWidth="2.3" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    key: "fashion",
    label: "Fashion",
    href: "/category/fashion",
    categorySlug: "fashion",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <path
          d="M12 8l6 3 6-3 5 4-3 6-3-1.5V28H13V16.5L10 18l-3-6 5-4z"
          fill="#fff"
          stroke="#111827"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M14.5 9.2a3.5 3.5 0 0 0 7 0" stroke="#D4AF37" strokeWidth="2" />
        <path d="M23 16.5l3 1.5 1.8-3.5-2.8-2.3" fill="#D4AF37" fillOpacity="0.45" />
      </svg>
    ),
  },
  {
    key: "mobiles",
    label: "Mobiles",
    href: "/category/mobiles",
    categorySlug: "mobiles",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <rect x="11" y="5" width="14" height="26" rx="2.5" fill="#fff" stroke="#111827" strokeWidth="1.8" />
        <rect x="13" y="8.5" width="10" height="17.5" rx="1" fill="#D4AF37" fillOpacity="0.3" />
        <circle cx="18" cy="28.5" r="1" fill="#064E3B" />
      </svg>
    ),
  },
  {
    key: "electronics",
    label: "Electronics",
    href: "/category/electronics",
    categorySlug: "electronics",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <rect x="8" y="8" width="20" height="14" rx="2" fill="#fff" stroke="#111827" strokeWidth="1.8" />
        <rect x="10.5" y="10.5" width="15" height="9" fill="#D4AF37" fillOpacity="0.28" />
        <path d="M5 25h26l-2 3H7l-2-3z" fill="#fff" stroke="#111827" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    ),
  },
  {
    key: "beauty",
    label: "Beauty",
    href: "/subcategory/makeup-fragrances",
    categorySlug: "beauty-toys",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <path d="M15 11l4-4v8h-4v-4z" fill="#D4AF37" stroke="#111827" strokeWidth="1.6" strokeLinejoin="round" />
        <rect x="13.5" y="15" width="7" height="5" stroke="#111827" strokeWidth="1.8" />
        <rect x="12.5" y="20" width="9" height="10" rx="1.5" fill="#fff" stroke="#111827" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    key: "home",
    label: "Home",
    href: "/category/home-furniture",
    categorySlug: "home-furniture",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <path d="M12 8h12l3 10H9l3-10z" fill="#D4AF37" fillOpacity="0.6" stroke="#111827" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M18 18v10M13 28h10" stroke="#111827" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    key: "appliances",
    label: "Appliances",
    href: "/category/appliances",
    categorySlug: "appliances",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <rect x="6" y="8" width="24" height="16" rx="2" fill="#fff" stroke="#111827" strokeWidth="1.8" />
        <path d="M8 21h20" stroke="#D4AF37" strokeWidth="2.4" />
        <path d="M14 28h8M18 24v4" stroke="#111827" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    key: "toys",
    label: "Toys, ba...",
    href: "/subcategory/toys-baby",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <circle cx="12" cy="11" r="2.8" fill="#D4AF37" fillOpacity="0.5" stroke="#111827" strokeWidth="1.7" />
        <circle cx="24" cy="11" r="2.8" fill="#D4AF37" fillOpacity="0.5" stroke="#111827" strokeWidth="1.7" />
        <circle cx="18" cy="15" r="5.5" fill="#fff" stroke="#111827" strokeWidth="1.7" />
        <path d="M11 26c0-4 3-6.5 7-6.5s7 2.5 7 6.5v2H11v-2z" fill="#fff" stroke="#111827" strokeWidth="1.7" />
        <circle cx="18" cy="16.2" r="1.2" fill="#064E3B" />
      </svg>
    ),
  },
  {
    key: "grocery",
    label: "Food and...",
    href: "/category/grocery",
    categorySlug: "grocery",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <rect x="13" y="6" width="10" height="4" rx="1" stroke="#111827" strokeWidth="1.7" />
        <rect x="11" y="10" width="14" height="19" rx="3" fill="#fff" stroke="#111827" strokeWidth="1.8" />
        <rect x="12" y="15" width="12" height="8" fill="#D4AF37" fillOpacity="0.65" />
      </svg>
    ),
  },
  {
    key: "auto",
    label: "Auto acc...",
    href: "/subcategory/auto-accessories",
    categorySlug: "auto",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <path d="M8 20a10 10 0 0 1 20 0v6H8v-6z" fill="#fff" stroke="#111827" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M18 14h9.5v6H18a3 3 0 0 1 0-6z" fill="#D4AF37" fillOpacity="0.55" stroke="#111827" strokeWidth="1.6" />
      </svg>
    ),
  },
  {
    key: "sports",
    label: "Sports & ...",
    href: "/subcategory/sports-fitness",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <rect x="19" y="6" width="6" height="17" rx="1.5" transform="rotate(35 19 6)" fill="#fff" stroke="#111827" strokeWidth="1.7" />
        <circle cx="24" cy="24" r="3.5" fill="#D4AF37" fillOpacity="0.7" stroke="#111827" strokeWidth="1.6" />
      </svg>
    ),
  },
  {
    key: "furniture",
    label: "Furniture",
    href: "/subcategory/living-room",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <path d="M9 12a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v8H9v-8z" fill="#D4AF37" fillOpacity="0.65" stroke="#111827" strokeWidth="1.8" />
        <path d="M6 18h4v7h16v-7h4v8H6v-8z" fill="#fff" stroke="#111827" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M10 26v3M26 26v3" stroke="#111827" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    key: "books",
    label: "Books",
    href: "/category/books-stationery",
    categorySlug: "books-stationery",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <rect x="10" y="7" width="16" height="22" rx="2" fill="#fff" stroke="#111827" strokeWidth="1.8" />
        <path d="M14 7v22" stroke="#D4AF37" strokeWidth="2.5" />
        <path d="M18 13h5M18 17h5" stroke="#111827" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    key: "two-wheelers",
    label: "2 Wheele...",
    href: "/subcategory/two-wheelers",
    renderIcon: () => (
      <svg viewBox="0 0 36 36" className="w-7 h-7" fill="none">
        <circle cx="10.5" cy="24" r="4" stroke="#111827" strokeWidth="1.8" />
        <circle cx="25.5" cy="24" r="4" stroke="#111827" strokeWidth="1.8" />
        <path d="M10.5 24h7l4-10h3M14 17h7" stroke="#064E3B" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M11 19c3 0 6 1.5 7 5" stroke="#D4AF37" strokeWidth="2" />
      </svg>
    ),
  },
];

export function CategoryBar({ categories }: { categories: CategoryRow[] }) {
  const pathname = usePathname();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  return (
    <div className="bg-white border-b border-gray-200 relative z-30">
      <div className="max-w-[1440px] mx-auto px-2 sm:px-6">
        <div className="flex items-stretch justify-between overflow-x-auto no-scrollbar gap-1 sm:gap-2">
          {STRIP_ITEMS.map((item) => {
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
                className="relative flex-1 min-w-[74px] flex flex-col items-center"
              >
                <Link
                  href={item.href}
                  className={`flex flex-col items-center text-center px-1.5 pt-2 pb-2 w-full border-b-[3px] transition-colors ${
                    isActive
                      ? "border-[#064E3B] text-[#064E3B]"
                      : "border-transparent text-gray-800 hover:text-[#064E3B]"
                  }`}
                >
                  <div
                    className={`w-11 h-10 rounded-xl flex items-center justify-center mb-1 transition-colors ${
                      isActive ? "bg-emerald-50/90" : "hover:bg-gray-50"
                    }`}
                  >
                    {item.renderIcon(isActive)}
                  </div>
                  <span
                    className={`text-[11.5px] whitespace-nowrap leading-tight ${
                      isActive ? "font-bold text-gray-950" : "font-medium text-gray-800"
                    }`}
                  >
                    {item.label}
                  </span>
                </Link>

                {/* Mega-Menu Subcategory Preview on Hover */}
                {isHovered && matchedCat && (
                  <div className="hidden lg:block absolute top-full left-1/2 -translate-x-1/2 pt-0.5 w-[290px] z-50">
                    <div className="bg-white rounded-md shadow-2xl border border-gray-200 overflow-hidden">
                      <div className="px-4 py-2.5 bg-[#064E3B] text-white flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold">{matchedCat.name}</div>
                          <div className="text-[10px] text-emerald-100">
                            {matchedCat.product_count}+ INR Products
                          </div>
                        </div>
                        <Link
                          href={`/category/${matchedCat.slug}`}
                          className="text-[11px] font-semibold text-[#E5C158] hover:underline flex items-center gap-0.5"
                        >
                          All <ArrowRight className="w-3 h-3" />
                        </Link>
                      </div>
                      <div className="p-2 divide-y divide-gray-100">
                        {matchedCat.subcategories?.map((sub) => (
                          <Link
                            key={sub.slug}
                            href={`/subcategory/${sub.slug}`}
                            className="flex items-center gap-3 p-2 rounded hover:bg-emerald-50/70 transition-colors"
                          >
                            <img
                              src={sub.image}
                              alt={sub.name}
                              className="w-9 h-9 object-contain rounded border border-gray-100 bg-white shrink-0"
                            />
                            <div className="min-w-0 flex-1 text-left">
                              <div className="text-xs font-semibold text-gray-900 truncate">
                                {sub.name}
                              </div>
                              <div className="text-[11px] text-[#047857] font-medium">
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
    </div>
  );
}
