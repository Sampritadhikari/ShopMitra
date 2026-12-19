"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Trash2,
  ShieldCheck,
  PackageCheck,
  ShoppingBag,
  ArrowRight,
  Plus,
  Minus,
} from "lucide-react";
import { useShop } from "@/context/ShopContext";
import { formatINR } from "@/lib/format";

export default function CartPage() {
  const {
    cartItems,
    cartSummary,
    updateCartQty,
    removeCartItem,
    user,
    setAuthModalOpen,
  } = useShop();
  const router = useRouter();

  const handlePlaceOrder = () => {
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    router.push("/checkout");
  };

  if (cartItems.length === 0) {
    return (
      <div className="max-w-[1100px] mx-auto px-4 py-10">
        <div className="bg-white rounded-md border border-[#E2E8E5] p-12 text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-emerald-50 text-[#064E3B] mx-auto flex items-center justify-center">
            <ShoppingBag className="w-10 h-10" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">Your ShopMitra Cart is empty!</h1>
          <p className="text-sm text-gray-500">
            Explore 3,360+ products in Mobiles, Electronics, Fashion, Home &amp; Grocery.
          </p>
          <Link
            href="/"
            className="inline-flex items-center gap-2 px-7 py-2.5 rounded-[3px] bg-[#064E3B] hover:bg-[#053E2F] text-white font-bold text-sm"
          >
            Shop Now <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-2 sm:px-4 py-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left: Cart Items List */}
        <div className="lg:col-span-8 bg-white rounded-[4px] border border-[#E2E8E5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
            <h1 className="text-base font-bold text-gray-900">
              My Shopping Cart ({cartSummary.count} {cartSummary.count === 1 ? "Item" : "Items"})
            </h1>
            <span className="text-xs text-[#047857] font-semibold flex items-center gap-1">
              <ShieldCheck className="w-4 h-4 text-[#C68B28]" /> MitraAssured Checkout
            </span>
          </div>

          <div className="divide-y divide-gray-200">
            {cartItems.map((item) => (
              <div key={item.id} className="p-4 sm:p-5 flex flex-col sm:flex-row gap-4">
                <Link
                  href={`/product/${item.slug}`}
                  className="w-24 h-24 shrink-0 border border-gray-100 rounded p-1.5 bg-white mx-auto sm:mx-0"
                >
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-contain"
                  />
                </Link>

                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <Link
                        href={`/product/${item.slug}`}
                        className="text-sm font-semibold text-gray-900 hover:text-[#064E3B] line-clamp-2"
                      >
                        {item.title}
                      </Link>
                      <div className="text-xs text-gray-500 mt-0.5">
                        Edition: <strong>{item.variant}</strong> • Seller: {item.seller_name}
                      </div>
                    </div>
                    <div className="text-xs text-gray-600">
                      Delivery in {item.delivery_days} days •{" "}
                      <span className="text-[#047857] font-bold">
                        {item.price * item.quantity >= 499 ? "FREE" : "₹40"}
                      </span>
                    </div>
                  </div>

                  {item.is_open_box_eligible === 1 && (
                    <div className="inline-flex items-center gap-1 text-[11px] text-[#064E3B] bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded font-medium">
                      <PackageCheck className="w-3.5 h-3.5" /> Open-Box Delivery Verification Included
                    </div>
                  )}

                  <div className="flex items-baseline gap-2.5 pt-1">
                    <span className="text-lg font-extrabold text-gray-950">
                      {formatINR(item.price * item.quantity)}
                    </span>
                    {item.mrp > item.price && (
                      <>
                        <span className="text-xs text-gray-400 line-through">
                          {formatINR(item.mrp * item.quantity)}
                        </span>
                        <span className="text-xs font-bold text-[#047857]">
                          {item.discount_percent}% Off
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-5 pt-2">
                    <div className="inline-flex items-center border border-gray-300 rounded">
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(item.product_id, item.variant, item.quantity - 1)
                        }
                        className="w-7 h-7 flex items-center justify-center hover:bg-gray-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-xs font-bold">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateCartQty(item.product_id, item.variant, item.quantity + 1)
                        }
                        className="w-7 h-7 flex items-center justify-center hover:bg-gray-100 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="text-xs font-bold uppercase text-gray-600 hover:text-rose-600 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 bg-gray-50 border-t border-gray-200 flex justify-end sticky bottom-0">
            <button
              type="button"
              onClick={handlePlaceOrder}
              className="px-10 py-3.5 rounded-[3px] bg-[#064E3B] hover:bg-[#053E2F] text-white font-bold text-sm shadow-md transition-colors cursor-pointer"
            >
              {user ? "PLACE ORDER" : "LOGIN & PLACE ORDER"}
            </button>
          </div>
        </div>

        {/* Right: Flipkart-style Price Details Card */}
        <div className="lg:col-span-4 lg:sticky lg:top-20 bg-white rounded-[4px] border border-[#E2E8E5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200 text-xs font-bold uppercase tracking-wider text-gray-500">
            Price Details
          </div>
          <div className="p-5 space-y-3 text-sm">
            <div className="flex justify-between">
              <span>Price ({cartSummary.count} items)</span>
              <span>{formatINR(cartSummary.mrpTotal)}</span>
            </div>
            <div className="flex justify-between">
              <span>Discount</span>
              <span className="text-[#047857] font-semibold">
                − {formatINR(cartSummary.productDiscount)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Platform Fee</span>
              <span>{formatINR(cartSummary.platformFee)}</span>
            </div>
            <div className="flex justify-between">
              <span>Delivery Charges</span>
              {cartSummary.deliveryFee === 0 ? (
                <span>
                  <span className="line-through text-gray-400 mr-1">₹40</span>
                  <span className="text-[#047857] font-bold">FREE</span>
                </span>
              ) : (
                <span>{formatINR(cartSummary.deliveryFee)}</span>
              )}
            </div>

            <div className="pt-3 border-t border-dashed border-gray-300 flex justify-between text-base font-extrabold text-gray-950">
              <span>Total Amount</span>
              <span>{formatINR(cartSummary.totalPayable)}</span>
            </div>

            <div className="pt-2 border-t border-gray-100 text-xs font-bold text-[#047857]">
              You will save {formatINR(cartSummary.totalSavings)} on this order!
            </div>
          </div>

          <div className="px-5 py-3 bg-[#F7FAF9] border-t border-gray-200 text-[11.5px] text-gray-600 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#064E3B] shrink-0" />
            Safe and Secure Payments. Easy returns. 100% Authentic products.
          </div>
        </div>
      </div>
    </div>
  );
}
