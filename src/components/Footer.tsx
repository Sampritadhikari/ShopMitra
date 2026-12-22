import React from "react";
import Link from "next/link";
import { ShieldCheck, Store, Truck, HelpCircle, Award, Crown } from "lucide-react";
import type { CategoryRow } from "@/lib/catalog";

export function Footer({ categories = [] }: { categories?: CategoryRow[] }) {
  const topCats = categories.slice(0, 5);
  return (
    <footer className="bg-[#0B1120] text-slate-300 mt-16 border-t border-[#D4A853]/30">
      <div className="max-w-[1440px] mx-auto px-6 py-12 grid grid-cols-2 md:grid-cols-6 gap-8 text-xs">
        <div className="col-span-2 md:col-span-1">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#D4A853] to-[#9A7228] text-[#0B1120] font-display font-extrabold text-sm flex items-center justify-center">
              S
            </span>
            <span className="font-display font-bold text-base text-white">
              Shop<span className="text-[#D4A853]">Mitra</span>
            </span>
          </div>
          <p className="text-[11.5px] leading-relaxed text-slate-400">
            India&apos;s curated luxury &amp; flagship marketplace with Open-Box Delivery verification.
          </p>
        </div>

        <div>
          <h4 className="text-[#D4A853] font-bold uppercase tracking-wider mb-3 text-[11px]">
            Collections
          </h4>
          <ul className="space-y-2.5 text-slate-300">
            {topCats.length > 0 ? (
              topCats.map((cat) => (
                <li key={cat.slug}>
                  <Link href={`/category/${cat.slug}`} className="hover:text-white transition-colors">
                    {cat.name}
                  </Link>
                </li>
              ))
            ) : (
              <li><Link href="/search" className="hover:text-white">All Categories</Link></li>
            )}
          </ul>
        </div>

        <div>
          <h4 className="text-[#D4A853] font-bold uppercase tracking-wider mb-3 text-[11px]">
            Ecosystem
          </h4>
          <ul className="space-y-2.5 text-slate-300">
            <li><Link href="/orders" className="hover:text-white">Track Orders &amp; AWB</Link></li>
            <li><Link href="/delivery" className="hover:text-[#D4A853]">MitraKart Logistics</Link></li>
            <li><Link href="/admin" className="hover:text-white">Admin Console</Link></li>
            <li><Link href="/wishlist" className="hover:text-white">My Wishlist</Link></li>
            <li><Link href="/cart" className="hover:text-white">Shopping Bag</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-[#D4A853] font-bold uppercase tracking-wider mb-3 text-[11px]">
            Concierge
          </h4>
          <ul className="space-y-2.5 text-slate-300">
            <li><Link href="/orders" className="hover:text-white">Payments &amp; UPI</Link></li>
            <li><Link href="/orders" className="hover:text-white">Open-Box Delivery</Link></li>
            <li><Link href="/orders" className="hover:text-white">Returns &amp; Refunds</Link></li>
            <li><Link href="/search" className="hover:text-white">Warranty Support</Link></li>
          </ul>
        </div>

        <div className="col-span-2 border-t md:border-t-0 md:border-l border-white/10 pt-6 md:pt-0 md:pl-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <h4 className="text-slate-400 font-semibold uppercase tracking-wider mb-2.5 text-[11px]">
              Headquarters
            </h4>
            <p className="text-[11.5px] leading-relaxed text-slate-300">
              ShopMitra Commerce Pvt. Ltd.,<br />
              Obsidian Tech Park, Outer Ring Road,<br />
              Bengaluru, 560103, Karnataka, India
            </p>
          </div>
          <div>
            <h4 className="text-slate-400 font-semibold uppercase tracking-wider mb-2.5 text-[11px]">
              Registered Office
            </h4>
            <p className="text-[11.5px] leading-relaxed text-slate-300">
              CIN: U51109KA2026PTC098211<br />
              Concierge: <span className="text-[#D4A853] font-semibold">1800-202-9898</span><br />
              Email: care@shopmitra.in
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Luxury Assurance Strip */}
      <div className="border-t border-white/10 bg-[#070B14]">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-6 text-slate-300">
            <Link href="/admin" className="flex items-center gap-1.5 hover:text-[#D4A853]">
              <Store className="w-4 h-4 text-[#D4A853]" /> Seller Atelier
            </Link>
            <Link href="/delivery" className="flex items-center gap-1.5 hover:text-[#D4A853]">
              <Truck className="w-4 h-4 text-[#D4A853]" /> MitraKart Express
            </Link>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#D4A853]" /> Open-Box Verified
            </span>
            <span className="flex items-center gap-1.5">
              <Crown className="w-4 h-4 text-[#D4A853]" /> MitraCrown Privilege
            </span>
            <span className="flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-[#D4A853]" /> 24×7 Concierge
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="text-slate-400">&copy; 2026 ShopMitra</span>
            <div className="flex items-center gap-1.5">
              {["Razorpay", "SecurePay", "UPI", "RuPay", "VISA", "MasterCard", "COD"].map((badge) => (
                <span
                  key={badge}
                  className="px-2 py-0.5 rounded-md bg-white/5 border border-white/10 text-[10px] font-semibold text-slate-200"
                >
                  {badge}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
