import React from "react";
import Link from "next/link";
import { ShieldCheck, Store, Truck, HelpCircle, Award } from "lucide-react";
import type { CategoryRow } from "@/lib/catalog";

export function Footer({ categories = [] }: { categories?: CategoryRow[] }) {
  const topCats = categories.slice(0, 5);
  return (
    <footer className="bg-[#0B1A16] text-gray-300 mt-12 border-t-2 border-[#C68B28]/40">
      <div className="max-w-[1440px] mx-auto px-6 py-11 grid grid-cols-2 md:grid-cols-6 gap-8 text-xs">
        <div>
          <h4 className="text-[#9CA3AF] font-semibold uppercase tracking-wider mb-3 text-[11px]">
            Shop Categories
          </h4>
          <ul className="space-y-2 text-gray-200">
            {topCats.length > 0 ? (
              topCats.map((cat) => (
                <li key={cat.slug}>
                  <Link href={`/category/${cat.slug}`} className="hover:underline">
                    {cat.name}
                  </Link>
                </li>
              ))
            ) : (
              <li><Link href="/search" className="hover:underline">All Categories</Link></li>
            )}
          </ul>
        </div>

        <div>
          <h4 className="text-[#9CA3AF] font-semibold uppercase tracking-wider mb-3 text-[11px]">
            Ecosystem Portals
          </h4>
          <ul className="space-y-2 text-gray-200">
            <li><Link href="/orders" className="hover:underline">Track Orders & AWB</Link></li>
            <li><Link href="/delivery" className="hover:underline text-[#E5C158]">MitraKart Logistics</Link></li>
            <li><Link href="/admin" className="hover:underline">Admin Console</Link></li>
            <li><Link href="/wishlist" className="hover:underline">My Wishlist</Link></li>
            <li><Link href="/cart" className="hover:underline">Shopping Cart</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-[#9CA3AF] font-semibold uppercase tracking-wider mb-3 text-[11px]">
            Help
          </h4>
          <ul className="space-y-2 text-gray-200">
            <li><Link href="/orders" className="hover:underline">Payments & UPI</Link></li>
            <li><Link href="/orders" className="hover:underline">Open-Box Delivery</Link></li>
            <li><Link href="/orders" className="hover:underline">Cancellation & Returns</Link></li>
            <li><Link href="/search" className="hover:underline">Warranty Support</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-[#9CA3AF] font-semibold uppercase tracking-wider mb-3 text-[11px]">
            Consumer Policy
          </h4>
          <ul className="space-y-2 text-gray-200">
            <li><span className="text-gray-300">Cancellation & Returns</span></li>
            <li><span className="text-gray-300">Terms of Use</span></li>
            <li><span className="text-gray-300">Security & RBI Tokenization</span></li>
            <li><span className="text-gray-300">Privacy Policy</span></li>
            <li><span className="text-gray-300">Grievance Redressal</span></li>
          </ul>
        </div>

        <div className="col-span-2 border-t md:border-t-0 md:border-l border-white/10 pt-6 md:pt-0 md:pl-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
          <div>
            <h4 className="text-[#9CA3AF] font-semibold uppercase tracking-wider mb-2.5 text-[11px]">
              Mail Us:
            </h4>
            <p className="text-[11.5px] leading-relaxed text-gray-300">
              ShopMitra Internet Private Limited,<br />
              Emerald Tech Park, Outer Ring Road,<br />
              Devarabeesanahalli Village,<br />
              Bengaluru, 560103, Karnataka, India
            </p>
          </div>
          <div>
            <h4 className="text-[#9CA3AF] font-semibold uppercase tracking-wider mb-2.5 text-[11px]">
              Registered Office:
            </h4>
            <p className="text-[11.5px] leading-relaxed text-gray-300">
              ShopMitra Commerce Ltd.,<br />
              CIN: U51109KA2026PTC098211<br />
              Telephone: <span className="text-[#E5C158]">1800-202-9898</span><br />
              Support: care@shopmitra.in
            </p>
          </div>
        </div>
      </div>

      {/* Bottom Flipkart-style Assurance Bar */}
      <div className="border-t border-white/10 bg-[#07120F]">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-6">
            <Link href="/admin" className="flex items-center gap-1.5 hover:text-[#E5C158]">
              <Store className="w-4 h-4 text-[#D4AF37]" /> Become a Seller
            </Link>
            <Link href="/delivery" className="flex items-center gap-1.5 hover:text-[#E5C158]">
              <Truck className="w-4 h-4 text-[#D4AF37]" /> MitraKart Delivery
            </Link>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#D4AF37]" /> Open-Box Verified
            </span>
            <span className="flex items-center gap-1.5">
              <Award className="w-4 h-4 text-[#D4AF37]" /> MitraCrown Rewards
            </span>
            <span className="flex items-center gap-1.5">
              <HelpCircle className="w-4 h-4 text-[#D4AF37]" /> 24x7 Help Center
            </span>
          </div>

          <div className="flex items-center gap-3 text-[11px]">
            <span className="text-gray-400">&copy; 2026 ShopMitra.in</span>
            <div className="flex items-center gap-1.5">
              {["Razorpay", "SecurePay", "UPI", "RuPay", "VISA", "MasterCard", "COD"].map((badge) => (
                <span
                  key={badge}
                  className="px-2 py-0.5 rounded bg-white/10 text-gray-200 font-semibold border border-white/10"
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
