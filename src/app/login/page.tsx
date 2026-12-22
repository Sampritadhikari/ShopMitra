"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Crown, ShieldCheck, PackageCheck, Truck } from "lucide-react";
import { useShop } from "@/context/ShopContext";

export default function LoginPage() {
  const { user, setAuthModalOpen } = useShop();
  const router = useRouter();

  useEffect(() => {
    if (!user) {
      setAuthModalOpen(true);
    } else {
      router.replace("/");
    }
  }, [user, setAuthModalOpen, router]);

  return (
    <div className="max-w-[960px] mx-auto px-4 py-12">
      <div className="bg-white rounded-md border border-[#E7E2DA] p-8 sm:p-12 text-center space-y-5">
        <div className="w-16 h-16 rounded-full bg-emerald-50 text-[#0B1120] mx-auto flex items-center justify-center border border-[#D4A853]/40">
          <Crown className="w-8 h-8 text-[#C59B49]" />
        </div>
        <h1 className="text-2xl font-bold text-gray-900">Sign in to ShopMitra</h1>
        <p className="text-sm text-gray-600 max-w-md mx-auto">
          Access your orders, live MitraKart Open-Box Delivery OTPs, saved addresses, Wishlist &amp; MitraCoins.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs text-left max-w-2xl mx-auto pt-2">
          <div className="p-3.5 rounded bg-[#FAF8F5] border border-[#E7E2DA]">
            <ShieldCheck className="w-5 h-5 text-[#0B1120] mb-1.5" />
            <div className="font-bold">OTP &amp; Role Login</div>
            <div className="text-gray-500 mt-0.5">Instant mobile/email OTP or 1-click demo switcher</div>
          </div>
          <div className="p-3.5 rounded bg-[#FAF8F5] border border-[#E7E2DA]">
            <PackageCheck className="w-5 h-5 text-[#C59B49] mb-1.5" />
            <div className="font-bold">Open-Box Security</div>
            <div className="text-gray-500 mt-0.5">Inspect electronics at doorstep before OTP</div>
          </div>
          <div className="p-3.5 rounded bg-[#FAF8F5] border border-[#E7E2DA]">
            <Truck className="w-5 h-5 text-[#0B1120] mb-1.5" />
            <div className="font-bold">MitraKart Tracking</div>
            <div className="text-gray-500 mt-0.5">Real-time hub-to-doorstep tracking</div>
          </div>
        </div>
        <button
          onClick={() => setAuthModalOpen(true)}
          className="px-8 py-3 rounded-xl bg-[#0B1120] hover:bg-[#1E293B] text-white font-bold text-sm shadow cursor-pointer"
        >
          Open Login Window
        </button>
      </div>
    </div>
  );
}
