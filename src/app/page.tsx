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
  Crown,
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

  const smartphoneDeals = queryProducts({ subcategory: "smartphones", limit: 8 }).items;
  const electronicsDeals = queryProducts({ category: "electronics", limit: 8 }).items;
  const topDiscountDeals = queryProducts({ sort: "discount", limit: 8 }).items;
  const fashionPicks = queryProducts({ category: "fashion", limit: 4 }).items;
  const homePicks = queryProducts({ category: "home-furniture", limit: 4 }).items;
  const appliancePicks = queryProducts({ category: "appliances", limit: 4 }).items;

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-10">
      {/* Editorial Hero Carousel */}
      <HeroCarousel banners={banners} />

      {/* Minimalist Luxury Privilege Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {highlights.map((h, idx) => (
          <div
            key={h.id}
            className="group relative overflow-hidden luxury-card rounded-2xl px-4 py-4 flex items-center gap-3.5 transition-all duration-300 hover:-translate-y-1.5 hover:border-[#D4A853] hover:shadow-[0_14px_34px_-10px_rgba(212,168,83,0.45)] cursor-default"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#D4A853]/10 via-transparent to-[#312E81]/5 opacity-0 group-hover:opacity-100 transition-opacity duration-300"
            />
            <div
              className={`relative w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 group-hover:scale-110 group-hover:shadow-[0_0_16px_rgba(212,168,83,0.5)] ${
                idx % 2 === 0
                  ? "bg-[#0B1120] text-[#D4A853]"
                  : "bg-[#FBF5E6] text-[#C59B49] border border-[#C59B49]/30 group-hover:bg-[#0B1120] group-hover:text-[#D4A853]"
              }`}
            >
              {renderHighlightIcon(h.icon_name)}
            </div>
            <div className="relative">
              <div className="font-display font-bold text-xs sm:text-sm text-[#0F172A] group-hover:text-[#8B651B] transition-colors">
                {h.title}
              </div>
              <div className="text-[11px] sm:text-xs text-slate-600">{h.subtitle}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Signature Departments — Large Visual Editorial Tiles */}
      <section className="space-y-4">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#C59B49]">
              Signature Departments
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F172A] mt-0.5">
              Curated Worlds
            </h2>
          </div>
          <Link
            href="/search"
            className="text-xs font-bold text-[#312E81] hover:underline inline-flex items-center gap-1"
          >
            View All {catalogStats.totalProducts.toLocaleString("en-IN")}+ Pieces{" "}
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {categories.slice(0, 8).map((cat) => (
            <Link
              key={cat.slug}
              href={`/category/${cat.slug}`}
              className="group luxury-card rounded-2xl p-3 flex flex-col items-center text-center transition-all duration-300 hover:-translate-y-1.5 hover:border-[#D4A853] hover:shadow-[0_14px_34px_-10px_rgba(212,168,83,0.45)]"
            >
              <div className="w-full aspect-square rounded-xl bg-[#FAF8F5] flex items-center justify-center p-3 mb-2.5 overflow-hidden">
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="font-display text-xs font-bold text-[#0F172A] group-hover:text-[#8B651B] transition-colors line-clamp-1">
                {cat.name}
              </div>
              <div className="text-[10.5px] font-semibold text-[#C59B49] mt-0.5">
                {cat.product_count}+ Items
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Flagship 5G Smartphones — Clean 4-Col Editorial Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#C59B49]">
              Flagship Tech
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F172A] mt-0.5">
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
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {smartphoneDeals.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Luxury Concierge Dark Feature Banner */}
      <section className="rounded-3xl bg-gradient-to-r from-[#0B1120] via-[#131C33] to-[#1E1B4B] text-white p-6 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 border border-[#D4A853]/25 shadow-xl">
        <div className="space-y-2 max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4A853]/15 border border-[#D4A853]/40 text-[#E7C677] text-[10.5px] font-bold uppercase tracking-[0.15em]">
            <Crown className="w-3.5 h-3.5" /> MitraCrown Privilege
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
            Protected by Open-Box Verification &amp; Instant UPI Settlement
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Inspect every flagship device at your doorstep before sharing your 4-digit OTP. Earn MitraCoins on every order.
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <Link
            href="/search?sort=rating"
            className="px-6 py-3 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#E1BA68] hover:to-[#CFA34E] text-[#0B1120] font-bold text-xs sm:text-sm shadow-lg transition-all"
          >
            Shop Top Rated
          </Link>
          <Link
            href="/orders"
            className="px-6 py-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs sm:text-sm transition-all"
          >
            Track Orders
          </Link>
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
          <div
            key={col.title}
            className="luxury-card rounded-3xl p-5 sm:p-6 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:border-[#D4A853] hover:shadow-[0_16px_38px_-12px_rgba(212,168,83,0.4)]"
          >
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
                className="w-9 h-9 rounded-full bg-[#0B1120] hover:bg-[#312E81] text-[#D4A853] flex items-center justify-center transition-all hover:scale-110 hover:shadow-[0_0_16px_rgba(212,168,83,0.5)] shrink-0"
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
                  className="group border border-[#E7E2DA] rounded-2xl p-2.5 bg-[#FAF8F5]/60 transition-all duration-300 hover:-translate-y-1 hover:bg-white hover:border-[#D4A853] hover:shadow-[0_10px_24px_-6px_rgba(212,168,83,0.45)]"
                >
                  <div className="aspect-square flex items-center justify-center overflow-hidden rounded-xl bg-white p-2 mb-2">
                    <img
                      src={p.image}
                      alt={p.title}
                      className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="text-xs font-semibold text-[#0F172A] group-hover:text-[#8B651B] transition-colors truncate">{p.brand}</div>
                  <div className="text-xs font-bold text-[#0F766E] tabular-nums">{col.labelFn(p)}</div>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </section>

      {/* Best of Electronics — Clean 4-Col Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.18em] text-[#C59B49]">
              Audio &amp; Computing
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F172A] mt-0.5">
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
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
          {electronicsDeals.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* Dynamic Recently Viewed / Crown Picks Shelf */}
      <RecentlyViewedShelf />

      {/* Private Sale: Mega Savings */}
      <section className="luxury-card rounded-3xl p-5 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <span className="text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#C59B49]">
              Private Sale
            </span>
            <h2 className="font-display text-lg sm:text-2xl font-extrabold text-[#0F172A] mt-0.5 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#C59B49]" /> Mega Savings • Biggest Markdowns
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
