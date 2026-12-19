"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, Trash2, ShoppingCart } from "lucide-react";
import { useShop } from "@/context/ShopContext";
import { formatINR } from "@/lib/format";
import type { ProductRow } from "@/lib/catalog";

export default function WishlistPage() {
  const { user, setAuthModalOpen, toggleWishlist, addToCart } = useShop();
  const [items, setItems] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadWishlist = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/wishlist", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWishlist();
  }, [user]);

  if (!user) {
    return (
      <div className="max-w-[900px] mx-auto px-4 py-12">
        <div className="bg-white rounded-md border border-[#E2E8E5] p-10 text-center space-y-3">
          <Heart className="w-12 h-12 text-[#C68B28] mx-auto" />
          <h1 className="text-xl font-bold">Sign in to view your Wishlist</h1>
          <p className="text-sm text-gray-500">Save your favorite picks and track price drops in INR.</p>
          <button
            onClick={() => setAuthModalOpen(true)}
            className="px-6 py-2.5 rounded bg-[#064E3B] text-white font-bold text-sm cursor-pointer"
          >
            Login Now
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1140px] mx-auto px-3 sm:px-4 py-4">
      <div className="bg-white rounded-[4px] border border-[#E2E8E5] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
          <h1 className="text-base font-bold text-gray-900">
            My Wishlist ({items.length})
          </h1>
        </div>
        {loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading saved items...</div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-gray-500">Your Wishlist is empty. Start exploring ShopMitra!</p>
            <Link href="/" className="inline-block px-5 py-2 rounded bg-[#064E3B] text-white text-xs font-bold">
              Explore Catalog
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {items.map((p) => (
              <div key={p.id} className="p-4 flex items-center gap-4">
                <Link href={`/product/${p.slug}`} className="w-20 h-20 shrink-0 border border-gray-100 rounded p-1">
                  <img src={p.image} alt={p.title} className="w-full h-full object-contain" />
                </Link>
                <div className="flex-1 min-w-0">
                  <Link href={`/product/${p.slug}`} className="text-sm font-semibold text-gray-900 hover:text-[#064E3B]">
                    {p.title}
                  </Link>
                  <div className="flex items-baseline gap-2 mt-1">
                    <span className="text-base font-bold">{formatINR(p.price)}</span>
                    <span className="text-xs text-gray-400 line-through">{formatINR(p.mrp)}</span>
                    <span className="text-xs font-bold text-[#047857]">{p.discount_percent}% off</span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => addToCart(p.id, "Standard", 1)}
                    className="px-3.5 py-2 rounded bg-[#C68B28] hover:bg-[#B0791E] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" /> Move to Cart
                  </button>
                  <button
                    onClick={async () => {
                      await toggleWishlist(p.id);
                      loadWishlist();
                    }}
                    className="p-2 text-gray-400 hover:text-rose-600 cursor-pointer"
                    aria-label="Remove from wishlist"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
