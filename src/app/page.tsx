import React from "react";
import Link from "next/link";
import {
  ChevronRight,
  ShieldCheck,
  CreditCard,
  PackageCheck,
  Truck,
  Sparkles,
} from "lucide-react";
import { getActiveBanners, getCategoriesWithSubs, queryProducts } from "@/lib/catalog";
import { HeroCarousel } from "@/components/HeroCarousel";
import { ProductCard } from "@/components/ProductCard";
import { formatINR } from "@/lib/format";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const banners = getActiveBanners();
  const categories = getCategoriesWithSubs();

  const smartphoneDeals = queryProducts({ subcategory: "smartphones", limit: 10 }).items;
  const electronicsDeals = queryProducts({ category: "electronics", limit: 10 }).items;
  const topDiscountDeals = queryProducts({ sort: "discount", limit: 10 }).items;
  const fashionPicks = queryProducts({ category: "fashion", limit: 4 }).items;
  const homePicks = queryProducts({ category: "home-furniture", limit: 4 }).items;
  const appliancePicks = queryProducts({ category: "appliances", limit: 4 }).items;

  return (
    <div className="max-w-[1440px] mx-auto px-2 sm:px-4 py-3 space-y-4">
      {/* Hero Carousel */}
      <HeroCarousel banners={banners} />

      {/* Flipkart-style Bank Offer & Trust Bar */}
      <div className="bg-white rounded-[4px] border border-[#E2E8E5] px-4 py-3 grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#064E3B] flex items-center justify-center shrink-0">
            <CreditCard className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-gray-900">10% Instant Bank Discount</div>
            <div className="text-[11px] text-gray-500">HDFC, ICICI, SBI & Axis Cards</div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-amber-50 text-[#C68B28] flex items-center justify-center shrink-0">
            <PackageCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-gray-900">Open-Box Delivery</div>
            <div className="text-[11px] text-gray-500">Inspect at doorstep before OTP</div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-emerald-50 text-[#064E3B] flex items-center justify-center shrink-0">
            <Truck className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-gray-900">MitraKart Express</div>
            <div className="text-[11px] text-gray-500">Free Delivery on orders ₹499+</div>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-full bg-amber-50 text-[#C68B28] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <div className="font-bold text-gray-900">MitraAssured Quality</div>
            <div className="text-[11px] text-gray-500">3,360+ Genuine Branded Products</div>
          </div>
        </div>
      </div>

      {/* Shelf 1: Best Deals on Smartphones */}
      <section className="bg-white rounded-[4px] border border-[#E2E8E5] p-4">
        <div className="flex items-center justify-between mb-3.5">
          <div>
            <h2 className="text-base sm:text-xl font-bold text-gray-900">
              Top Deals on 5G Smartphones
            </h2>
            <p className="text-xs text-gray-500">
              Open-Box Delivery Verification • Starting {formatINR(13999)}
            </p>
          </div>
          <Link
            href="/subcategory/smartphones"
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white text-xs font-semibold transition-colors"
          >
            View All (105+) <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {smartphoneDeals.map((p) => (
            <ProductCard key={p.id} product={p} compact />
          ))}
        </div>
      </section>

      {/* Flipkart-style 3-Column Mosaic Blocks (Fashion / Appliances / Home) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Mosaic 1 */}
        <div className="bg-white rounded-[4px] border border-[#E2E8E5] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-gray-900 text-base">Festive Fashion &amp; Style</h3>
            <Link href="/category/fashion" className="w-7 h-7 rounded-full bg-[#064E3B] text-white flex items-center justify-center">
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {fashionPicks.map((p) => (
              <Link
                key={p.id}
                href={`/product/${p.slug}`}
                className="border border-gray-100 rounded p-2 hover:shadow transition-shadow bg-white"
              >
                <div className="aspect-square flex items-center justify-center overflow-hidden mb-1.5">
                  <img src={p.image} alt={p.title} className="w-full h-full object-contain" />
                </div>
                <div className="text-xs font-medium text-gray-900 truncate">{p.brand}</div>
                <div className="text-xs font-bold text-[#047857]">Min. {p.discount_percent}% Off</div>
              </Link>
            ))}
          </div>
        </div>

        {/* Mosaic 2 */}
        <div className="bg-white rounded-[4px] border border-[#E2E8E5] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-gray-900 text-base">Smart TVs &amp; Appliances</h3>
            <Link href="/category/appliances" className="w-7 h-7 rounded-full bg-[#064E3B] text-white flex items-center justify-center">
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {appliancePicks.map((p) => (
              <Link
                key={p.id}
                href={`/product/${p.slug}`}
                className="border border-gray-100 rounded p-2 hover:shadow transition-shadow bg-white"
              >
                <div className="aspect-square flex items-center justify-center overflow-hidden mb-1.5">
                  <img src={p.image} alt={p.title} className="w-full h-full object-contain" />
                </div>
                <div className="text-xs font-medium text-gray-900 truncate">{p.brand}</div>
                <div className="text-xs font-bold text-[#047857]">From {formatINR(p.price)}</div>
              </Link>
            ))}
          </div>
        </div>

        {/* Mosaic 3 */}
        <div className="bg-white rounded-[4px] border border-[#E2E8E5] p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-bold text-gray-900 text-base">Home Decor &amp; Furniture</h3>
            <Link href="/category/home-furniture" className="w-7 h-7 rounded-full bg-[#064E3B] text-white flex items-center justify-center">
              <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {homePicks.map((p) => (
              <Link
                key={p.id}
                href={`/product/${p.slug}`}
                className="border border-gray-100 rounded p-2 hover:shadow transition-shadow bg-white"
              >
                <div className="aspect-square flex items-center justify-center overflow-hidden mb-1.5">
                  <img src={p.image} alt={p.title} className="w-full h-full object-contain" />
                </div>
                <div className="text-xs font-medium text-gray-900 truncate">{p.brand}</div>
                <div className="text-xs font-bold text-[#047857]">Up to {p.discount_percent}% Off</div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Shelf 2: Best of Electronics */}
      <section className="bg-white rounded-[4px] border border-[#E2E8E5] p-4">
        <div className="flex items-center justify-between mb-3.5">
          <div>
            <h2 className="text-base sm:text-xl font-bold text-gray-900">Best of Electronics</h2>
            <p className="text-xs text-gray-500">Laptops, ANC Audio, Smartwatches &amp; Cameras</p>
          </div>
          <Link
            href="/category/electronics"
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#064E3B] hover:bg-[#053E2F] text-white text-xs font-semibold transition-colors"
          >
            Explore All (420+) <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {electronicsDeals.map((p) => (
            <ProductCard key={p.id} product={p} compact />
          ))}
        </div>
      </section>

      {/* Full Subcategory Explorer Grid (guarantees instant access to all 8 categories & 32 subcategories!) */}
      <section className="bg-white rounded-[4px] border border-[#E2E8E5] p-4 sm:p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base sm:text-xl font-bold text-gray-900 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#C68B28]" /> Shop All Categories &amp; Subcategories
            </h2>
            <p className="text-xs text-gray-500">
              Every category &amp; subcategory stocked with 105+ curated INR products
            </p>
          </div>
          <Link href="/search" className="text-xs font-bold text-[#064E3B] hover:underline">
            Browse All 3,360+ Products →
          </Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((cat) => (
            <div
              key={cat.slug}
              className="border border-gray-200 rounded-md p-3.5 bg-[#FAFBFB] hover:border-[#064E3B]/40 transition-colors"
            >
              <Link href={`/category/${cat.slug}`} className="flex items-center gap-3 mb-3 group">
                <img
                  src={cat.image}
                  alt={cat.name}
                  className="w-12 h-12 rounded object-contain bg-white border border-gray-100 p-1 shrink-0"
                />
                <div>
                  <div className="text-sm font-bold text-gray-900 group-hover:text-[#064E3B]">
                    {cat.name}
                  </div>
                  <div className="text-[11px] font-semibold text-[#C68B28]">
                    {cat.product_count} Items
                  </div>
                </div>
              </Link>
              <div className="space-y-1.5">
                {cat.subcategories?.map((sub) => (
                  <Link
                    key={sub.slug}
                    href={`/subcategory/${sub.slug}`}
                    className="flex items-center justify-between text-xs px-2.5 py-1.5 rounded bg-white border border-gray-100 hover:border-[#064E3B]/40 hover:text-[#064E3B] transition-colors"
                  >
                    <span className="font-medium truncate">{sub.name}</span>
                    <span className="text-[10.5px] font-bold text-[#047857] shrink-0 ml-2">
                      {sub.product_count}+
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Shelf 3: Mega Savings */}
      <section className="bg-white rounded-[4px] border border-[#E2E8E5] p-4">
        <div className="flex items-center justify-between mb-3.5">
          <div>
            <h2 className="text-base sm:text-xl font-bold text-gray-900">
              Mega Savings • Biggest Discounts
            </h2>
            <p className="text-xs text-gray-500">Handpicked markdowns across top Indian &amp; global brands</p>
          </div>
          <Link
            href="/search?sort=discount"
            className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#C68B28] hover:bg-[#B0791E] text-white text-xs font-semibold transition-colors"
          >
            Grab Offers <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
          {topDiscountDeals.map((p) => (
            <ProductCard key={p.id} product={p} compact />
          ))}
        </div>
      </section>
    </div>
  );
}
