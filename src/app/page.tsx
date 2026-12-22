import React from "react";
import Link from "next/link";
import {
  ChevronRight,
  ShieldCheck,
  CreditCard,
  Award,
  Coins,
  Sparkles,
  ArrowUpRight,
} from "lucide-react";
import {
  getActiveBanners,
  getActiveHighlights,
  getCatalogSummaryStats,
  getCategoriesWithSubs,
  queryProducts,
} from "@/lib/catalog";
import { HeroCarousel } from "@/components/HeroCarousel";
import { ProductCard } from "@/components/ProductCard";
import { RecentlyViewedShelf } from "@/components/RecentlyViewedShelf";
import { formatINR } from "@/lib/format";

export const dynamic = "force-dynamic";

function renderHighlightIcon(iconName: string) {
  switch (iconName) {
    case "credit-card":
      return <CreditCard className="w-4 h-4" />;
    case "award":
      return <Award className="w-4 h-4" />;
    case "coins":
      return <Coins className="w-4 h-4" />;
    default:
      return <ShieldCheck className="w-4 h-4" />;
  }
}

export default function HomePage() {
  const banners = getActiveBanners();
  const highlights = getActiveHighlights();
  const catalogStats = getCatalogSummaryStats();
  const categories = getCategoriesWithSubs();

  const smartphoneDeals = queryProducts({ subcategory: "smartphones", limit: 10 }).items;
  const electronicsDeals = queryProducts({ category: "electronics", limit: 10 }).items;
  const topDiscountDeals = queryProducts({ sort: "discount", limit: 10 }).items;
  const fashionPicks = queryProducts({ category: "fashion", limit: 4 }).items;
  const homePicks = queryProducts({ category: "home-furniture", limit: 4 }).items;
  const appliancePicks = queryProducts({ category: "appliances", limit: 4 }).items;

  return (
    <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-5 sm:py-7 space-y-8">
      {/* Editorial Hero Carousel */}
      <HeroCarousel banners={banners} />

      {/* Luxury Privilege & Trust Bento Strip */}
      <div className="luxury-card rounded-2xl px-5 py-4 grid grid-cols-2 lg:grid-cols-4 gap-4">
        {highlights.map((h, idx) => (
          <div key={h.id} className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                idx % 2 === 0
                  ? "bg-[#0B1120] text-[#D4A853]"
                  : "bg-[#FBF5E6] text-[#C59B49] border border-[#C59B49]/30"
              }`}
            >
              {renderHighlightIcon(h.icon_name)}
            </div>
            <div>
              <div className="font-display font-bold text-xs sm:text-sm text-[#0F172A]">{h.title}</div>
              <div className="text-[11px] sm:text-xs text-slate-600">{h.subtitle}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Shelf 1: Flagship 5G Smartphones */}
      <section className="luxury-card rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#C59B49]">
              Flagship Tech
            </span>
            <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0F172A] mt-0.5">
              Curated 5G Smartphones
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Open-Box Delivery Verification • Starting {formatINR(13999)}
            </p>
          </div>
          <Link
            href="/subcategory/smartphones"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B1120] hover:bg-[#312E81] text-white text-xs font-bold transition-colors"
          >
            Explore All (105+) <ChevronRight className="w-3.5 h-3.5 text-[#D4A853]" />
          </Link>
        </div>
        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
          {smartphoneDeals.map((p) => (
            <ProductCard key={p.id} product={p} compact />
          ))}
        </div>
      </section>

      {/* Editorial 3-Column Boutique Collections */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            eyebrow: "Atelier Edit",
            title: "Festive Fashion & Style",
            href: "/category/fashion",
            items: fashionPicks,
            labelFn: (p: typeof fashionPicks[number]) => `Min. ${p.discount_percent}% Off`,
          },
          {
            eyebrow: "Smart Living",
            title: "Smart TVs & Appliances",
            href: "/category/appliances",
            items: appliancePicks,
            labelFn: (p: typeof appliancePicks[number]) => `From ${formatINR(p.price)}`,
          },
          {
            eyebrow: "Modern Interiors",
            title: "Home Decor & Furniture",
            href: "/category/home-furniture",
            items: homePicks,
            labelFn: (p: typeof homePicks[number]) => `Up to ${p.discount_percent}% Off`,
          },
        ].map((col) => (
          <div key={col.title} className="luxury-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#C59B49]">
                  {col.eyebrow}
                </span>
                <h3 className="font-display font-extrabold text-[#0F172A] text-lg mt-0.5">
                  {col.title}
                </h3>
              </div>
              <Link
                href={col.href}
                className="w-9 h-9 rounded-full bg-[#0B1120] hover:bg-[#312E81] text-[#D4A853] flex items-center justify-center transition-colors shrink-0"
                aria-label={col.title}
              >
                <ArrowUpRight className="w-4 h-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {col.items.map((p) => (
                <Link
                  key={p.id}
                  href={`/product/${p.slug}`}
                  className="group border border-[#E7E2DA] rounded-2xl p-2.5 hover:border-[#C59B49] hover:shadow-md transition-all bg-[#FAF8F5]/60"
                >
                  <div className="aspect-square flex items-center justify-center overflow-hidden rounded-xl bg-white p-2 mb-2">
                    <img
                      src={p.image}
                      alt={p.title}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="text-xs font-semibold text-[#0F172A] truncate">{p.brand}</div>
                  <div className="text-xs font-bold text-[#0F766E] tabular-nums">{col.labelFn(p)}</div>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Shelf 2: Best of Electronics */}
      <section className="luxury-card rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#C59B49]">
              Audio &amp; Computing
            </span>
            <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0F172A] mt-0.5">
              Best of Electronics
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Laptops, ANC Audio, Smartwatches &amp; Cameras
            </p>
          </div>
          <Link
            href="/category/electronics"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#0B1120] hover:bg-[#312E81] text-white text-xs font-bold transition-colors"
          >
            Explore All (420+) <ChevronRight className="w-3.5 h-3.5 text-[#D4A853]" />
          </Link>
        </div>
        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
          {electronicsDeals.map((p) => (
            <ProductCard key={p.id} product={p} compact />
          ))}
        </div>
      </section>

      {/* Full Subcategory Explorer Grid */}
      <section className="luxury-card rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#C59B49]">
              Complete Directory
            </span>
            <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0F172A] flex items-center gap-2 mt-0.5">
              <Sparkles className="w-5 h-5 text-[#C59B49]" /> Shop All Categories &amp; Subcategories
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Every category &amp; subcategory stocked with {catalogStats.minSubcategoryCount}+ curated INR products
            </p>
          </div>
          <Link href="/search" className="text-xs font-bold text-[#312E81] hover:underline">
            Browse All {catalogStats.totalProducts.toLocaleString("en-IN")}+ Products →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.slug}
              className="border border-[#E7E2DA] rounded-2xl p-4 bg-[#FAF8F5] hover:border-[#C59B49] transition-colors"
            >
              <Link href={`/category/${cat.slug}`} className="flex items-center gap-3 mb-3.5 group">
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-12 h-12 rounded-xl object-contain bg-white border border-[#E7E2DA] p-1.5 shrink-0"
                />
                <div>
                  <div className="font-display text-sm font-bold text-[#0F172A] group-hover:text-[#312E81]">
                    {cat.name}
                  </div>
                  <div className="text-[11px] font-bold text-[#C59B49]">
                    {cat.product_count} Items
                  </div>
                </div>
              </Link>
              <div className="space-y-1.5">
                {cat.subcategories?.map((sub) => (
                  <Link
                    key={sub.slug}
                    href={`/subcategory/${sub.slug}`}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-white border border-[#E7E2DA] hover:border-[#312E81]/40 hover:text-[#312E81] transition-colors"
                  >
                    <span className="font-semibold text-[#0F172A] truncate">{sub.name}</span>
                    <span className="text-[10.5px] font-bold text-[#0F766E] shrink-0 ml-2 tabular-nums">
                      {sub.product_count}+
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Dynamic Recently Viewed / Crown Picks Shelf */}
      <RecentlyViewedShelf />

      {/* Shelf 3: Mega Savings */}
      <section className="luxury-card rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#C59B49]">
              Private Sale
            </span>
            <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0F172A] mt-0.5">
              Mega Savings • Biggest Markdowns
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              Handpicked offers across top Indian &amp; global brands
            </p>
          </div>
          <Link
            href="/search?sort=discount"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#E1BA68] hover:to-[#CFA34E] text-[#0B1120] text-xs font-bold transition-all shadow-sm"
          >
            Grab Offers <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2">
          {topDiscountDeals.map((p) => (
            <ProductCard key={p.id} product={p} compact />
          ))}
        </div>
      </section>
    </div>
  );
}
