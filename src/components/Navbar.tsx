"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  ShoppingBag,
  UserCircle2,
  ChevronDown,
  ChevronRight,
  MapPin,
  Package,
  Heart,
  LogOut,
  Store,
  Truck,
  Coins,
  Plane,
  Sparkles,
  Headphones,
  X,
  LocateFixed,
  CheckCircle2,
  Loader2,
  Crown,
} from "lucide-react";
import { useShop } from "@/context/ShopContext";
import { formatINR } from "@/lib/format";

interface SuggestionItem {
  slug: string;
  title: string;
  brand: string;
  price: number;
  image: string;
  subcategory_slug: string;
}

interface ServiceCityItem {
  city: string;
  pincode: string;
  hub_name?: string;
}

const DEFAULT_CITIES: ServiceCityItem[] = [
  { city: "Kolkata", pincode: "700001" },
  { city: "Bengaluru", pincode: "560038" },
  { city: "Mumbai", pincode: "400051" },
  { city: "New Delhi", pincode: "110001" },
  { city: "Hyderabad", pincode: "500081" },
  { city: "Pune", pincode: "411001" },
  { city: "Chennai", pincode: "600001" },
  { city: "Ahmedabad", pincode: "380001" },
];

export function Navbar() {
  const {
    user,
    cartSummary,
    wishlistIds,
    setAuthModalOpen,
    loginPromptOpen,
    dismissLoginPrompt,
    logout,
    deliveryLocation,
    setDeliveryLocation,
    setPincode,
    showToast,
  } = useShop();

  const pathname = usePathname();
  const router = useRouter();
  const isTravel = pathname.startsWith("/travel");

  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [showSuggest, setShowSuggest] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [locModalOpen, setLocModalOpen] = useState(false);
  const [pinDraft, setPinDraft] = useState("");
  const [cityDraft, setCityDraft] = useState("");
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [detectedLoc, setDetectedLoc] = useState<{ city: string; pincode: string; locality?: string } | null>(null);
  const [locErr, setLocErr] = useState("");
  const [popularCities, setPopularCities] = useState<ServiceCityItem[]>(DEFAULT_CITIES);

  useEffect(() => {
    if (!locModalOpen) return;
    fetch("/api/storefront")
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.popularCities) && d.popularCities.length > 0) {
          setPopularCities(d.popularCities);
        }
      })
      .catch(() => {});
  }, [locModalOpen]);

  const searchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setShowSuggest(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  useEffect(() => {
    if (!showSuggest) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/products?suggest=1&q=${encodeURIComponent(query)}`, {
          signal: ctrl.signal,
        });
        if (res.ok) {
          const data = await res.json();
          setSuggestions(data.suggestions || []);
        }
      } catch {
        /* aborted */
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [query, showSuggest]);

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setShowSuggest(false);
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  }

  function applyLocation(city: string, pin: string) {
    setDeliveryLocation({ city, pincode: pin });
    setPincode(pin);
    setDetectedLoc(null);
    setLocErr("");
    setLocModalOpen(false);
    showToast(`Delivery location set to ${city} (${pin})`);
  }

  function handleDetectCurrentLocation() {
    setLocErr("");
    setDetectedLoc(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocErr("Geolocation is not supported in this browser. Please enter your 6-digit pincode below.");
      return;
    }
    setDetectingLoc(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `/api/geocode?lat=${encodeURIComponent(pos.coords.latitude)}&lon=${encodeURIComponent(pos.coords.longitude)}`
          );
          if (!res.ok) throw new Error("Geocode lookup failed");
          const data = await res.json();
          setDetectedLoc({ city: data.city, pincode: data.pincode, locality: data.locality });
          setPinDraft(data.pincode);
          setCityDraft(data.city);
        } catch {
          setLocErr("Could not fetch pincode for your coordinates. Please pick a city or enter pincode manually.");
        } finally {
          setDetectingLoc(false);
        }
      },
      (err) => {
        setDetectingLoc(false);
        if (err.code === err.PERMISSION_DENIED) {
          setLocErr("Location access was denied. Allow location permission in browser settings or enter pincode manually.");
        } else {
          setLocErr("Unable to detect GPS location right now. Please enter pincode or choose a city below.");
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  }

  return (
    <>
      <header className="sticky top-0 z-40 bg-[#0B1120]/95 backdrop-blur-xl text-white border-b border-white/10 shadow-[0_8px_30px_rgba(11,17,32,0.18)]">
        {/* Luxury Top Announcement Bar */}
        <div className="bg-[#070B14] border-b border-white/10">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between text-[11px] text-slate-300">
            <div className="flex items-center gap-2 tracking-wide">
              <Crown className="w-3.5 h-3.5 text-[#D4A853]" />
              <span className="font-medium">
                Complimentary Express Delivery on ₹499+ <span className="hidden sm:inline text-slate-500 mx-1.5">•</span>{" "}
                <span className="hidden sm:inline">Open-Box Verified Authenticity</span>
              </span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setLocModalOpen(true)}
                className="flex items-center gap-1.5 text-slate-200 hover:text-[#D4A853] transition-colors cursor-pointer"
              >
                <MapPin className="w-3 h-3 text-[#D4A853]" />
                {deliveryLocation ? (
                  <span>
                    {deliveryLocation.city} <strong className="text-white font-mono">{deliveryLocation.pincode}</strong>
                  </span>
                ) : (
                  <span>Select Pincode</span>
                )}
              </button>
              <Link href="/orders" className="hidden md:inline hover:text-[#D4A853] transition-colors">
                Track Order
              </Link>
              <Link href="/travel" className="hidden md:inline-flex items-center gap-1 text-[#D4A853] hover:underline">
                <Plane className="w-3 h-3" /> Travel Concierge
              </Link>
            </div>
          </div>
        </div>

        {/* Main Navigation Row */}
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex items-center gap-4 md:gap-7">
          {/* Brand Logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link href="/" className="group flex items-center gap-2.5">
              <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#D4A853] via-[#C59B49] to-[#9A7228] text-[#0B1120] font-display font-extrabold text-base flex items-center justify-center shadow-md ring-1 ring-white/20 group-hover:scale-105 transition-transform">
                S
              </span>
              <div className="leading-none">
                <div className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-white">
                  Shop<span className="text-[#D4A853]">Mitra</span>
                </div>
              </div>
            </Link>

            <Link
              href="/travel"
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ml-1 border ${
                isTravel
                  ? "bg-[#D4A853] text-[#0B1120] border-[#D4A853]"
                  : "bg-white/5 text-slate-200 border-white/15 hover:bg-white/10"
              }`}
            >
              <Plane className="w-3.5 h-3.5 -rotate-12" />
              <span>Flights</span>
            </Link>
          </div>

          {/* Sleek Pill Search Bar */}
          <div ref={searchRef} className="relative flex-1 max-w-2xl mx-auto">
            <form
              onSubmit={handleSearchSubmit}
              className="group flex items-center bg-white/10 hover:bg-white/15 focus-within:bg-white rounded-full border border-white/15 focus-within:border-[#D4A853] px-4 py-2 transition-all"
            >
              <button
                type="submit"
                aria-label="Search"
                className="mr-2.5 text-slate-300 group-focus-within:text-[#312E81] cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
              <input
                type="text"
                value={query}
                onFocus={() => setShowSuggest(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggest(true);
                }}
                placeholder="Search flagship smartphones, designer wear, luxury home..."
                className="w-full text-sm text-white group-focus-within:text-[#0F172A] placeholder:text-slate-300 group-focus-within:placeholder:text-slate-400 outline-none bg-transparent"
              />
            </form>

            {showSuggest && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-2 bg-white text-[#0F172A] rounded-2xl shadow-2xl border border-[#E7E2DA] overflow-hidden z-50">
                <div className="px-4 py-2 bg-[#FAF8F5] border-b border-[#E7E2DA] text-[11px] font-bold uppercase tracking-wider text-[#312E81]">
                  {query.trim() ? "Curated Matches" : "Trending Flagships"}
                </div>
                <div className="divide-y divide-[#F1ECE4] max-h-[380px] overflow-y-auto">
                  {suggestions.map((item) => (
                    <Link
                      key={item.slug}
                      href={`/product/${item.slug}`}
                      onClick={() => setShowSuggest(false)}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#FAF8F5] transition-colors"
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-10 h-10 object-contain bg-white rounded-lg border border-[#E7E2DA] shrink-0 p-1"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-semibold text-[#0F172A] truncate">{item.title}</div>
                        <div className="text-[11px] text-[#0F766E] font-medium capitalize">
                          {item.subcategory_slug.replace(/-/g, " ")}
                        </div>
                      </div>
                      <div className="text-xs font-bold text-[#0F172A] tabular-nums shrink-0">
                        {formatINR(item.price)}
                      </div>
                    </Link>
                  ))}
                </div>
                {query.trim() && (
                  <button
                    onClick={handleSearchSubmit}
                    className="w-full py-2.5 text-xs font-bold text-[#312E81] bg-[#FAF8F5] hover:bg-indigo-50 text-center cursor-pointer border-t border-[#E7E2DA]"
                  >
                    Explore all results for &ldquo;{query}&rdquo; →
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Action Cluster */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 text-xs sm:text-[13px] font-semibold">
            {/* Account / Login */}
            <div
              className="relative"
              onMouseEnter={() => setUserMenuOpen(true)}
              onMouseLeave={() => setUserMenuOpen(false)}
            >
              {user ? (
                <Link
                  href="/orders"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/10 transition-colors"
                >
                  <UserCircle2 className="w-4 h-4 text-[#D4A853]" />
                  <span className="max-w-[90px] truncate">{user.name.split(" ")[0]}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-300" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    dismissLoginPrompt();
                    setAuthModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 transition-colors cursor-pointer"
                >
                  <UserCircle2 className="w-4 h-4 text-[#D4A853]" />
                  <span>Sign In</span>
                </button>
              )}

              {!user && loginPromptOpen && !userMenuOpen && (
                <div className="absolute right-0 top-full pt-3 w-72 z-50">
                  <div className="relative bg-[#0B1120]/95 backdrop-blur-xl text-white border border-[#D4A853]/55 rounded-2xl p-4 shadow-[0_20px_50px_-10px_rgba(11,17,32,0.65),0_0_24px_rgba(212,168,83,0.28)]">
                    <span
                      aria-hidden="true"
                      className="absolute -top-1.5 right-6 w-3 h-3 rotate-45 bg-[#0B1120] border-l border-t border-[#D4A853]/55"
                    />
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-display font-bold text-xs sm:text-sm text-white">
                          Sign in to Shop<span className="text-[#D4A853]">Mitra</span>
                        </div>
                        <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                          Unlock MitraCoins, faster checkout &amp; live order tracking.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={dismissLoginPrompt}
                        aria-label="Close login notification"
                        className="text-slate-400 hover:text-white text-xs px-1.5 py-0.5 rounded-full hover:bg-white/10 cursor-pointer"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="mt-3 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={dismissLoginPrompt}
                        className="px-3 py-1 rounded-full text-[11px] font-semibold text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        Later
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          dismissLoginPrompt();
                          setAuthModalOpen(true);
                        }}
                        className="px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#E1BA68] hover:to-[#CFA34E] text-[#0B1120] text-[11px] font-bold shadow-md transition-all cursor-pointer"
                      >
                        Sign In / Join
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {userMenuOpen && (
                <div className="absolute right-0 top-full pt-2 w-64 z-50">
                  <div className="bg-white text-[#0F172A] rounded-2xl shadow-2xl border border-[#E7E2DA] overflow-hidden text-sm">
                    {!user ? (
                      <div className="px-4 py-3 bg-[#FAF8F5] border-b border-[#E7E2DA] flex items-center justify-between">
                        <span className="text-xs font-medium text-slate-600">New to ShopMitra?</span>
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setAuthModalOpen(true);
                          }}
                          className="text-xs font-bold text-[#312E81] hover:underline cursor-pointer"
                        >
                          Create Account
                        </button>
                      </div>
                    ) : (
                      <div className="px-4 py-3 bg-[#0B1120] text-white border-b border-white/10">
                        <div className="font-bold text-xs">{user.name}</div>
                        <div className="text-[11px] text-[#D4A853] flex items-center gap-1 mt-0.5">
                          <Coins className="w-3 h-3" /> {user.mitra_coins} MitraCoins
                        </div>
                      </div>
                    )}
                    <div className="py-1.5 text-xs font-medium">
                      <Link href="/orders" className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-[#FAF8F5]">
                        <Package className="w-4 h-4 text-[#312E81]" /> My Orders &amp; Tracking
                      </Link>
                      <Link href="/wishlist" className="flex items-center justify-between px-4 py-2.5 hover:bg-[#FAF8F5]">
                        <span className="flex items-center gap-2.5">
                          <Heart className="w-4 h-4 text-[#312E81]" /> Wishlist
                        </span>
                        {wishlistIds.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-[#312E81] text-[10px] font-bold">
                            {wishlistIds.length}
                          </span>
                        )}
                      </Link>
                      <Link href="/orders" className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-[#FAF8F5]">
                        <Sparkles className="w-4 h-4 text-[#C59B49]" /> MitraCrown Privilege
                      </Link>
                      {user && (
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            logout();
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2.5 hover:bg-rose-50 text-rose-700 border-t border-[#E7E2DA] mt-1 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" /> Sign Out
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* More Dropdown */}
            <div
              className="relative hidden md:block"
              onMouseEnter={() => setMoreMenuOpen(true)}
              onMouseLeave={() => setMoreMenuOpen(false)}
            >
              <button
                type="button"
                className="flex items-center gap-1 px-3 py-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer text-slate-200"
              >
                <span>Portals</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {moreMenuOpen && (
                <div className="absolute right-0 top-full pt-2 w-68 z-50">
                  <div className="bg-white text-[#0F172A] rounded-2xl shadow-2xl border border-[#E7E2DA] py-2 text-xs font-medium">
                    <Link href="/admin" className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#FAF8F5]">
                      <Store className="w-4 h-4 text-[#C59B49]" />
                      <div>
                        <div className="font-bold">Seller Hub &amp; Admin</div>
                        <div className="text-[10.5px] text-slate-500">Catalog, orders &amp; coupons</div>
                      </div>
                    </Link>
                    <Link href="/delivery" className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#FAF8F5]">
                      <Truck className="w-4 h-4 text-[#312E81]" />
                      <div>
                        <div className="font-bold">MitraKart Logistics</div>
                        <div className="text-[10.5px] text-slate-500">Field-X &amp; OBD OTP verification</div>
                      </div>
                    </Link>
                    <Link href="/orders" className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#FAF8F5]">
                      <Package className="w-4 h-4 text-[#312E81]" />
                      <span>Track Any AWB / Order</span>
                    </Link>
                    <Link href="/travel" className="flex items-center gap-3 px-4 py-2.5 hover:bg-[#FAF8F5]">
                      <Plane className="w-4 h-4 text-[#C59B49]" />
                      <span>ShopMitra Travel &amp; Flights</span>
                    </Link>
                    <div className="border-t border-[#E7E2DA] mt-1.5 pt-2 px-4 py-1.5 flex items-center gap-2 text-slate-600">
                      <Headphones className="w-4 h-4 text-[#312E81]" />
                      <span>Concierge: 1800-202-9898</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Shopping Bag */}
            <Link
              href="/cart"
              className="relative flex items-center gap-2 px-3.5 py-2 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#DFB664] hover:to-[#CE9F45] text-[#0B1120] font-bold shadow-md transition-all"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Bag</span>
              {cartSummary.count > 0 && (
                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#0B1120] text-[#D4A853] text-[10px] font-extrabold flex items-center justify-center tabular-nums">
                  {cartSummary.count}
                </span>
              )}
            </Link>
          </div>
        </div>
      </header>

      {/* Delivery Location Pincode Selector Modal */}
      {locModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0B1120]/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full overflow-hidden border border-[#E7E2DA]">
            <div className="px-5 py-4 bg-[#0B1120] text-white flex items-center justify-between">
              <div className="font-display font-bold text-sm flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#D4A853]" /> Select Delivery Location
              </div>
              <button onClick={() => setLocModalOpen(false)} className="p-1 hover:bg-white/10 rounded-full cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-slate-600">
                Enter your Indian 6-digit pincode or use GPS to see accurate delivery timelines &amp; Open-Box serviceability.
              </p>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={detectingLoc}
                  onClick={handleDetectCurrentLocation}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#312E81]/25 bg-[#FAF8F5] hover:bg-indigo-50/70 text-[#312E81] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {detectingLoc ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Detecting your current location...
                    </>
                  ) : (
                    <>
                      <LocateFixed className="w-4 h-4 text-[#C59B49]" /> Use My Current Location (GPS)
                    </>
                  )}
                </button>

                {locErr && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                    {locErr}
                  </div>
                )}

                {detectedLoc && (
                  <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-[#0F766E] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4" /> Detected: {detectedLoc.city} ({detectedLoc.pincode})
                      </div>
                      {detectedLoc.locality && (
                        <div className="text-[11px] text-teal-800 mt-0.5">{detectedLoc.locality}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => applyLocation(detectedLoc.city, detectedLoc.pincode)}
                      className="px-3.5 py-1.5 rounded-lg bg-[#0B1120] hover:bg-[#1E293B] text-white font-bold shrink-0 cursor-pointer"
                    >
                      Accept
                    </button>
                  </div>
                )}
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const clean = pinDraft.replace(/\D/g, "").slice(0, 6);
                  if (clean.length !== 6) {
                    showToast("Enter a valid 6-digit Indian pincode");
                    return;
                  }
                  if (cityDraft.trim()) {
                    applyLocation(cityDraft.trim(), clean);
                    return;
                  }
                  try {
                    const res = await fetch(`/api/serviceability?pincode=${clean}`);
                    const data = await res.json();
                    if (res.ok && data.serviceable) {
                      applyLocation(data.city || "India", clean);
                    } else {
                      applyLocation("India", clean);
                    }
                  } catch {
                    applyLocation("India", clean);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  maxLength={6}
                  value={pinDraft}
                  onChange={(e) => setPinDraft(e.target.value)}
                  placeholder="Enter Pincode (e.g. 700001)"
                  className="flex-1 border border-[#E7E2DA] rounded-xl px-3 py-2 outline-none focus:border-[#312E81]"
                />
                <input
                  type="text"
                  value={cityDraft}
                  onChange={(e) => setCityDraft(e.target.value)}
                  placeholder="City (optional)"
                  className="w-28 border border-[#E7E2DA] rounded-xl px-3 py-2 outline-none focus:border-[#312E81]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#0B1120] hover:bg-[#1E293B] text-white font-bold cursor-pointer"
                >
                  Apply
                </button>
              </form>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                  Popular Delivery Hubs
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {popularCities.map((c) => (
                    <button
                      key={c.pincode}
                      type="button"
                      onClick={() => applyLocation(c.city, c.pincode)}
                      className="p-2.5 rounded-xl border border-[#E7E2DA] hover:border-[#312E81] hover:bg-[#FAF8F5] text-left flex items-center justify-between cursor-pointer transition-colors"
                    >
                      <span className="font-bold text-[#0F172A]">{c.city}</span>
                      <span className="text-[#312E81] font-mono">{c.pincode}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
