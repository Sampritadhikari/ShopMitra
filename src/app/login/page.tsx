"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useShop } from "@/context/ShopContext";

export default function LoginPage() {
  const { user, setAuthModalOpen } = useShop();
  const router = useRouter();

  useEffect(() => {
    if (user) {
      router.replace("/");
    } else {
      setAuthModalOpen(true);
    }
  }, [user, setAuthModalOpen, router]);

  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center px-4 text-center">
      <div className="inline-flex items-center gap-2.5 px-5 py-3 rounded-full bg-white border border-[#E7E2DA] shadow-sm text-sm font-semibold text-[#0B1120]">
        <Loader2 className="w-4 h-4 animate-spin text-[#C59B49]" />
        <span>{user ? "Redirecting to Home..." : "Opening Sign In..."}</span>
      </div>
      {!user && (
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="mt-4 text-xs font-semibold text-[#312E81] hover:underline cursor-pointer"
        >
          Click here if the login window did not open
        </button>
      )}
    </div>
  );
}
