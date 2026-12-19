"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { SlidersHorizontal, ShieldCheck, PackageCheck, Star, ChevronLeft, ChevronRight } from "lucide-react";
import type { CategoryRow, ProductRow } from "@/lib/catalog";
import { ProductCard } from "@/components/ProductCard";
import { formatIndianCount, formatINR } from "@/lib/format";

interface CatalogBrowserProps {
  title: string;
  subtitle?: string;
  categorySlug?: string;
  subcategorySlug?: string;
  initialQuery?: string;
  categories: CategoryRow[];
  initialData: {
    items: ProductRow[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    brands: { brand: string; cnt: number }[];
  };
}

const SORT_TABS = [
  { key: "relevance", label: "Popularity" },
  { key: "price_asc", label: "Price -- Low to High" },
  { key: "price_desc", label: "Price -- High to Low" },
  { key: "rating", label: "Customer Rating" },
  { key: "discount", label: "Best Discount" },
  { key: "newest", label: "Newest First" },
];

const PRICE_RANGES = [
  { label: "All Prices", min: "", max: "" },
  { label: "Under ₹1,000", min: "", max: "1000" },
  { label: "₹1,000 – ₹5,000", min: "1000", max: "5000" },
  { label: "₹5,000 – ₹20,000", min: "5000", max: "20000" },
  { label: "₹20,000 – ₹50,000", min: "20000", max: "50000" },
  { label: "Above ₹50,000", min: "50000", max: "" },
];

export function CatalogBrowser({
  title,
  subtitle,
  categorySlug,
  subcategorySlug,
  initialQuery = "",
  categories,
  initialData,
}: CatalogBrowserProps) {
  const [items, setItems] = useState<ProductRow[]>(initialData.items);
  const [total, setTotal] = useState(initialData.total);
  const [page, setPage] = useState(initialData.page);
  const [totalPages, setTotalPages] = useState(initialData.totalPages);
  const [brandsList, setBrandsList] = useState(initialData.brands);

  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minRating, setMinRating] = useState("");
  const [assuredOnly, setAssuredOnly] = useState(false);
  const [openBoxOnly, setOpenBoxOnly] = useState(false);
  const [sort, setSort] = useState("relevance");
  const [loading, setLoading] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const fetchFiltered = async (targetPage = 1) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (initialQuery) qs.set("q", initialQuery);
      if (categorySlug) qs.set("category", categorySlug);
      if (subcategorySlug) qs.set("subcategory", subcategorySlug);
      if (selectedBrands.length > 0) qs.set("brands", selectedBrands.join(","));
      if (minPrice) qs.set("minPrice", minPrice);
      if (maxPrice) qs.set("maxPrice", maxPrice);
      if (minRating) qs.set("minRating", minRating);
      if (assuredOnly) qs.set("assured", "1");
      if (openBoxOnly) qs.set("openBox", "1");
      qs.set("sort", sort);
      qs.set("page", String(targetPage));
      qs.set("limit", "24");

      const res = await fetch(`/api/products?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items);
        setTotal(data.total);
        setPage(data.page);
        setTotalPages(data.totalPages);
        if (data.brands) setBrandsList(data.brands);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiltered(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBrands, minPrice, maxPrice, minRating, assuredOnly, openBoxOnly, sort]);

  const activeCategory = categories.find((c) => c.slug === categorySlug);

  const clearFilters = () => {
    setSelectedBrands([]);
    setMinPrice("");
    setMaxPrice("");
    setMinRating("");
    setAssuredOnly(false);
    setOpenBoxOnly(false);
    setSort("relevance");
  };

  return (
    <div className="max-w-[1440px] mx-auto px-2 sm:px-4 py-3">
      {/* Breadcrumb */}
      <div className="text-xs text-gray-500 mb-2.5 flex items-center gap-1.5 flex-wrap">
        <Link href="/" className="hover:text-[#064E3B]">Home</Link>
        {activeCategory && (
          <>
            <span>/</span>
            <Link href={`/category/${activeCategory.slug}`} className="hover:text-[#064E3B]">
              {activeCategory.name}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="font-semibold text-gray-800">{title}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-start">
        {/* Left Flipkart-style Sidebar Filters */}
        <aside
          className={`lg:col-span-3 bg-white rounded-[4px] border border-[#E2E8E5] divide-y divide-gray-200 ${
            mobileFiltersOpen ? "block" : "hidden lg:block"
          }`}
        >
          <div className="p-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#064E3B]" /> Filters
            </h2>
            <button
              onClick={clearFilters}
              className="text-xs font-bold uppercase text-[#064E3B] hover:underline cursor-pointer"
            >
              Clear All
            </button>
          </div>

          {/* Categories & Subcategories Navigation */}
          <div className="p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">
              Categories
            </div>
            <div className="space-y-1 max-h-[240px] overflow-y-auto pr-1">
              {categories.map((cat) => (
                <div key={cat.slug}>
                  <Link
                    href={`/category/${cat.slug}`}
                    className={`block text-xs py-1 px-2 rounded ${
                      categorySlug === cat.slug && !subcategorySlug
                        ? "bg-emerald-50 text-[#064E3B] font-bold"
                        : "text-gray-700 hover:bg-gray-50 font-medium"
                    }`}
                  >
                    {cat.name} ({cat.product_count})
                  </Link>
                  {(categorySlug === cat.slug ||
                    cat.subcategories?.some((s) => s.slug === subcategorySlug)) && (
                    <div className="ml-3 mt-1 space-y-1 border-l border-emerald-200 pl-2">
                      {cat.subcategories?.map((sub) => (
                        <Link
                          key={sub.slug}
                          href={`/subcategory/${sub.slug}`}
                          className={`block text-xs py-1 px-2 rounded ${
                            subcategorySlug === sub.slug
                              ? "bg-[#064E3B] text-white font-semibold"
                              : "text-gray-600 hover:text-[#064E3B]"
                          }`}
                        >
                          {sub.name} ({sub.product_count})
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Price Ranges in INR */}
          <div className="p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2.5">
              Price (₹ INR)
            </div>
            <div className="space-y-1.5">
              {PRICE_RANGES.map((pr) => {
                const active = minPrice === pr.min && maxPrice === pr.max;
                return (
                  <button
                    key={pr.label}
                    type="button"
                    onClick={() => {
                      setMinPrice(pr.min);
                      setMaxPrice(pr.max);
                    }}
                    className={`w-full text-left text-xs px-2.5 py-1.5 rounded transition-colors cursor-pointer ${
                      active
                        ? "bg-emerald-50 text-[#064E3B] font-bold border border-emerald-200"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    {pr.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* MitraAssured & Open-Box Toggles */}
          <div className="p-4 space-y-2.5">
            <label className="flex items-center gap-2.5 text-xs font-semibold text-gray-800 cursor-pointer">
              <input
                type="checkbox"
                checked={assuredOnly}
                onChange={(e) => setAssuredOnly(e.target.checked)}
                className="accent-[#064E3B] w-4 h-4"
              />
              <ShieldCheck className="w-4 h-4 text-[#C68B28]" />
              <span>MitraAssured Only</span>
            </label>
            <label className="flex items-center gap-2.5 text-xs font-semibold text-gray-800 cursor-pointer">
              <input
                type="checkbox"
                checked={openBoxOnly}
                onChange={(e) => setOpenBoxOnly(e.target.checked)}
                className="accent-[#064E3B] w-4 h-4"
              />
              <PackageCheck className="w-4 h-4 text-[#064E3B]" />
              <span>Open-Box Delivery</span>
            </label>
          </div>

          {/* Brands */}
          {brandsList.length > 0 && (
            <div className="p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2.5">
                Brands
              </div>
              <div className="space-y-1.5 max-h-[210px] overflow-y-auto pr-1">
                {brandsList.map((b) => {
                  const checked = selectedBrands.includes(b.brand);
                  return (
                    <label
                      key={b.brand}
                      className="flex items-center justify-between text-xs text-gray-700 cursor-pointer hover:text-[#064E3B]"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedBrands((prev) =>
                              checked ? prev.filter((x) => x !== b.brand) : [...prev, b.brand]
                            )
                          }
                          className="accent-[#064E3B] w-3.5 h-3.5"
                        />
                        {b.brand}
                      </span>
                      <span className="text-[11px] text-gray-400">{b.cnt}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* Customer Rating */}
          <div className="p-4">
            <div className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mb-2">
              Customer Ratings
            </div>
            <div className="space-y-1.5">
              {["4.5", "4", "3.5"].map((r) => (
                <label key={r} className="flex items-center gap-2 text-xs text-gray-700 cursor-pointer">
                  <input
                    type="radio"
                    name="rating"
                    checked={minRating === r}
                    onChange={() => setMinRating(minRating === r ? "" : r)}
                    className="accent-[#064E3B]"
                  />
                  <span className="inline-flex items-center gap-0.5 font-medium">
                    {r} <Star className="w-3 h-3 fill-[#047857] text-[#047857]" /> &amp; above
                  </span>
                </label>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Product Grid Area */}
        <div className="lg:col-span-9 bg-white rounded-[4px] border border-[#E2E8E5] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-gray-200">
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-gray-900">{title}</h1>
              <p className="text-xs text-gray-500 mt-0.5">
                {subtitle && <span>{subtitle} • </span>}
                Showing{" "}
                <strong>
                  {total === 0 ? 0 : (page - 1) * 24 + 1} – {Math.min(page * 24, total)}
                </strong>{" "}
                of <strong>{formatIndianCount(total)}</strong> products
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-gray-300 text-xs font-semibold"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
            </button>
          </div>

          {/* Flipkart-style Sort Tabs */}
          <div className="flex items-center gap-4 overflow-x-auto no-scrollbar border-b border-gray-200 text-xs py-2.5 mb-4">
            <span className="font-bold text-gray-800 shrink-0">Sort By</span>
            {SORT_TABS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setSort(t.key)}
                className={`shrink-0 pb-1 border-b-2 transition-colors cursor-pointer ${
                  sort === t.key
                    ? "border-[#064E3B] text-[#064E3B] font-bold"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Active Filter Pills */}
          {(selectedBrands.length > 0 || minPrice || maxPrice || minRating || assuredOnly || openBoxOnly) && (
            <div className="flex flex-wrap items-center gap-2 mb-4">
              {selectedBrands.map((b) => (
                <button
                  key={b}
                  onClick={() => setSelectedBrands((prev) => prev.filter((x) => x !== b))}
                  className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-medium text-[#064E3B]"
                >
                  {b} ✕
                </button>
              ))}
              {(minPrice || maxPrice) && (
                <button
                  onClick={() => {
                    setMinPrice("");
                    setMaxPrice("");
                  }}
                  className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-medium text-[#064E3B]"
                >
                  {minPrice ? formatINR(Number(minPrice)) : "₹0"} –{" "}
                  {maxPrice ? formatINR(Number(maxPrice)) : "Any"} ✕
                </button>
              )}
              {assuredOnly && (
                <button
                  onClick={() => setAssuredOnly(false)}
                  className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-medium text-[#9A6814]"
                >
                  MitraAssured ✕
                </button>
              )}
            </div>
          )}

          {/* Grid */}
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-[320px] bg-gray-100 animate-pulse rounded" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <div className="text-lg font-bold text-gray-800">No matching products found</div>
              <p className="text-xs text-gray-500">
                Try clearing some filters or searching with different keywords.
              </p>
              <button
                onClick={clearFilters}
                className="px-4 py-2 rounded bg-[#064E3B] text-white text-xs font-semibold"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="mt-6 pt-4 border-t border-gray-200 flex items-center justify-between text-xs">
              <span className="text-gray-500">
                Page {page} of {totalPages}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  disabled={page <= 1}
                  onClick={() => {
                    fetchFiltered(page - 1);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="px-3 py-1.5 rounded border border-gray-300 disabled:opacity-40 hover:bg-gray-50 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </button>
                {Array.from({ length: Math.min(7, totalPages) }).map((_, i) => {
                  const pNum = i + 1;
                  return (
                    <button
                      key={pNum}
                      onClick={() => {
                        fetchFiltered(pNum);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className={`w-8 h-8 rounded font-bold cursor-pointer ${
                        page === pNum
                          ? "bg-[#064E3B] text-white"
                          : "hover:bg-gray-100 text-gray-700"
                      }`}
                    >
                      {pNum}
                    </button>
                  );
                })}
                <button
                  disabled={page >= totalPages}
                  onClick={() => {
                    fetchFiltered(page + 1);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="px-3 py-1.5 rounded border border-gray-300 disabled:opacity-40 hover:bg-gray-50 flex items-center gap-1 cursor-pointer"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
