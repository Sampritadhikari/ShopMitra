"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  ShoppingCart,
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
      <header className="sticky top-0 z-40 bg-white text-[#111827] border-b border-gray-200">
        {/* ROW 1: Brand Switcher Pills + Delivery Location Prompt */}
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 pt-2.5 pb-1.5 flex items-center justify-between gap-3">
          {/* Left: Rounded Pills (ShopMitra + Travel) */}
          <div className="flex items-center gap-2.5">
            <Link
              href="/"
              className={`inline-flex items-center gap-2 px-4 sm:px-5 py-1.5 rounded-xl font-extrabold italic text-sm sm:text-[15px] tracking-tight transition-all shadow-xs ${
                !isTravel
                  ? "bg-[#064E3B] text-white ring-1 ring-[#D4AF37]/40"
                  : "bg-[#F1F4F3] text-gray-800 hover:bg-emerald-50"
              }`}
            >
              <span className="w-5 h-5 rounded-md bg-[#D4AF37] text-[#053E2F] font-black not-italic text-xs flex items-center justify-center shadow-xs">
                S
              </span>
              <span>
                Shop<span className={!isTravel ? "text-[#E5C158]" : "text-[#064E3B]"}>Mitra</span>
              </span>
            </Link>

            <Link
              href="/travel"
              className={`inline-flex items-center gap-2 px-4 sm:px-5 py-1.5 rounded-xl font-bold italic text-sm sm:text-[15px] transition-all ${
                isTravel
                  ? "bg-[#064E3B] text-white shadow-xs"
                  : "bg-[#F2F4F3] hover:bg-emerald-50 text-gray-800"
              }`}
            >
              <Plane
                className={`w-4 h-4 -rotate-12 ${
                  isTravel ? "text-[#E5C158]" : "text-[#C68B28]"
                }`}
              />
              <span>Travel</span>
            </Link>
          </div>

          {/* Right: Location Prompt */}
          <button
            type="button"
            onClick={() => setLocModalOpen(true)}
            className="flex items-center gap-1.5 text-xs sm:text-[13px] hover:bg-gray-50 px-2 py-1 rounded cursor-pointer transition-colors"
          >
            <MapPin className="w-3.5 h-3.5 text-gray-900 fill-gray-900 shrink-0" />
            {deliveryLocation ? (
              <>
                <span className="text-gray-700 font-medium hidden sm:inline">
                  Delivering to <strong className="text-gray-900">{deliveryLocation.city}</strong>
                </span>
                <span className="font-bold text-[#064E3B] inline-flex items-center">
                  {deliveryLocation.pincode} <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </>
            ) : (
              <>
                <span className="text-gray-800 font-medium hidden sm:inline">Location not set</span>
                <span className="font-semibold text-[#064E3B] hover:underline inline-flex items-center">
                  Select delivery location <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </>
            )}
          </button>
        </div>

        {/* ROW 2: Wide Outlined Search Input + Login + More + Cart */}
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 flex items-center gap-3 md:gap-7">
          {/* Wide Rounded Search Bar (Emerald Outline replacing Flipkart Blue) */}
          <div ref={searchRef} className="relative flex-1">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center bg-white rounded-xl border-[1.5px] border-[#064E3B]/55 focus-within:border-[#064E3B] focus-within:ring-2 focus-within:ring-[#064E3B]/15 px-3.5 py-2 transition-all"
            >
              <button type="submit" aria-label="Search" className="mr-2.5 text-gray-500 hover:text-[#064E3B] cursor-pointer">
                <Search className="w-5 h-5" />
              </button>
              <input
                type="text"
                value={query}
                onFocus={() => setShowSuggest(true)}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setShowSuggest(true);
                }}
                placeholder="Search for Products, Brands and More"
                className="w-full text-sm text-gray-900 placeholder:text-gray-500 outline-none bg-transparent"
              />
            </form>

            {showSuggest && suggestions.length > 0 && (
              <div className="absolute left-0 right-0 top-full mt-1.5 bg-white text-gray-900 rounded-xl shadow-2xl border border-gray-200 overflow-hidden z-50">
                <div className="px-4 py-1.5 bg-[#F7FAF9] border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-[#064E3B]">
                  {query.trim() ? "Matching Products" : "Trending Across India"}
                </div>
                <div className="divide-y divide-gray-100 max-h-[380px] overflow-y-auto">
                  {suggestions.map((item) => (
                    <Link
                      key={item.slug}
                      href={`/product/${item.slug}`}
                      onClick={() => setShowSuggest(false)}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-emerald-50/70 transition-colors"
                    >
                      <img
                        src={item.image}
                        alt={item.title}
                        className="w-9 h-9 object-contain bg-white rounded border border-gray-100 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-xs font-medium text-gray-900 truncate">{item.title}</div>
                        <div className="text-[11px] text-[#047857] font-medium">
                          in {item.subcategory_slug.replace(/-/g, " ")}
                        </div>
                      </div>
                      <div className="text-xs font-bold text-gray-900 shrink-0">{formatINR(item.price)}</div>
                    </Link>
                  ))}
                </div>
                {query.trim() && (
                  <button
                    onClick={handleSearchSubmit}
                    className="w-full py-2 text-xs font-semibold text-[#064E3B] bg-emerald-50 hover:bg-emerald-100 text-center cursor-pointer"
                  >
                    View all results for &ldquo;{query}&rdquo;
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right Action Cluster: Login v | More v | Cart */}
          <div className="flex items-center gap-3 sm:gap-6 shrink-0 text-[14px] font-medium text-gray-900">
            {/* Login Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setUserMenuOpen(true)}
              onMouseLeave={() => setUserMenuOpen(false)}
            >
              {user ? (
                <Link
                  href="/orders"
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 hover:text-[#064E3B] transition-colors"
                >
                  <UserCircle2 className="w-5 h-5 text-[#064E3B]" />
                  <span className="max-w-[90px] truncate font-semibold">{user.name.split(" ")[0]}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 hover:text-[#064E3B] transition-colors cursor-pointer"
                >
                  <UserCircle2 className="w-5 h-5 text-gray-700" />
                  <span>Login</span>
                  <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
                </button>
              )}

              {userMenuOpen && (
                <div className="absolute right-0 top-full pt-1 w-60 z-50">
                  <div className="bg-white rounded-lg shadow-2xl border border-gray-200 overflow-hidden text-sm">
                    {!user ? (
                      <div className="px-4 py-3 bg-[#F7FAF9] border-b border-gray-100 flex items-center justify-between">
                        <span className="text-xs font-medium text-gray-600">New customer?</span>
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            setAuthModalOpen(true);
                          }}
                          className="text-xs font-bold text-[#064E3B] hover:underline cursor-pointer"
                        >
                          Sign Up
                        </button>
                      </div>
                    ) : (
                      <div className="px-4 py-2.5 bg-emerald-50 border-b border-emerald-100">
                        <div className="font-bold text-[#064E3B] text-xs">{user.name}</div>
                        <div className="text-[11px] text-emerald-800 flex items-center gap-1 mt-0.5">
                          <Coins className="w-3 h-3 text-[#C68B28]" /> {user.mitra_coins} MitraCoins
                        </div>
                      </div>
                    )}
                    <div className="py-1 text-xs font-medium">
                      <Link href="/orders" className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50/70">
                        <Package className="w-4 h-4 text-[#064E3B]" /> My Orders &amp; Tracking
                      </Link>
                      <Link href="/wishlist" className="flex items-center justify-between px-4 py-2 hover:bg-emerald-50/70">
                        <span className="flex items-center gap-2.5">
                          <Heart className="w-4 h-4 text-[#064E3B]" /> Wishlist
                        </span>
                        {wishlistIds.length > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-emerald-100 text-[#064E3B] text-[10px] font-bold">
                            {wishlistIds.length}
                          </span>
                        )}
                      </Link>
                      <Link href="/orders" className="flex items-center gap-2.5 px-4 py-2 hover:bg-emerald-50/70">
                        <Sparkles className="w-4 h-4 text-[#C68B28]" /> MitraCrown Zone
                      </Link>
                      {user && (
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            logout();
                          }}
                          className="w-full flex items-center gap-2.5 px-4 py-2 hover:bg-rose-50 text-rose-700 border-t border-gray-100 mt-1 cursor-pointer"
                        >
                          <LogOut className="w-4 h-4" /> Logout
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* More Dropdown (Seller Hub / Admin, MitraKart Delivery, Track, Support) */}
            <div
              className="relative"
              onMouseEnter={() => setMoreMenuOpen(true)}
              onMouseLeave={() => setMoreMenuOpen(false)}
            >
              <button
                type="button"
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-emerald-50 hover:text-[#064E3B] transition-colors cursor-pointer"
              >
                <span>More</span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
              </button>

              {moreMenuOpen && (
                <div className="absolute right-0 top-full pt-1 w-64 z-50">
                  <div className="bg-white rounded-lg shadow-2xl border border-gray-200 py-1.5 text-xs font-medium">
                    <Link href="/admin" className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-emerald-50/70 text-gray-900">
                      <Store className="w-4 h-4 text-[#C68B28]" />
                      <div>
                        <div className="font-bold">Seller Hub &amp; Admin Portal</div>
                        <div className="text-[10.5px] text-gray-500">Manage catalog, orders &amp; coupons</div>
                      </div>
                    </Link>
                    <Link href="/delivery" className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-emerald-50/70 text-gray-900">
                      <Truck className="w-4 h-4 text-[#064E3B]" />
                      <div>
                        <div className="font-bold">MitraKart Delivery Portal</div>
                        <div className="text-[10.5px] text-gray-500">Wishmaster Field-X &amp; OBD OTP</div>
                      </div>
                    </Link>
                    <Link href="/orders" className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-emerald-50/70 text-gray-900">
                      <Package className="w-4 h-4 text-[#064E3B]" />
                      <span>Track Any AWB / Order</span>
                    </Link>
                    <Link href="/travel" className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-emerald-50/70 text-gray-900">
                      <Plane className="w-4 h-4 text-[#C68B28]" />
                      <span>ShopMitra Travel &amp; Flights</span>
                    </Link>
                    <div className="border-t border-gray-100 mt-1 pt-1 px-4 py-2 flex items-center gap-2 text-gray-600">
                      <Headphones className="w-4 h-4 text-[#064E3B]" />
                      <span>24x7 Care: 1800-202-9898</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Cart */}
            <Link
              href="/cart"
              className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-emerald-50 hover:text-[#064E3B] transition-colors"
            >
              <div className="relative">
                <ShoppingCart className="w-5 h-5 text-gray-800" />
                {cartSummary.count > 0 && (
                  <span className="absolute -top-2 -right-2 min-w-[17px] h-[17px] px-1 rounded-full bg-[#C68B28] text-white text-[10px] font-extrabold flex items-center justify-center shadow">
                    {cartSummary.count}
                  </span>
                )}
              </div>
              <span className="hidden sm:inline font-medium">Cart</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Delivery Location Pincode Selector Modal */}
      {locModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg shadow-2xl max-w-md w-full overflow-hidden border border-gray-200">
            <div className="px-5 py-3.5 bg-[#064E3B] text-white flex items-center justify-between">
              <div className="font-bold text-sm flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#E5C158]" /> Select Delivery Location
              </div>
              <button onClick={() => setLocModalOpen(false)} className="p-1 hover:bg-white/10 rounded cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <p className="text-gray-600">
                Enter your Indian 6-digit pincode or use GPS to see accurate delivery timelines &amp; Open-Box serviceability.
              </p>

              {/* Current Location GPS Button & Accept Confirmation */}
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={detectingLoc}
                  onClick={handleDetectCurrentLocation}
                  className="w-full py-2.5 px-4 rounded-md border border-[#064E3B]/35 bg-emerald-50/70 hover:bg-emerald-100/80 text-[#064E3B] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  {detectingLoc ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Detecting your current location...
                    </>
                  ) : (
                    <>
                      <LocateFixed className="w-4 h-4 text-[#C68B28]" /> Use My Current Location (GPS)
                    </>
                  )}
                </button>

                {locErr && (
                  <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-medium">
                    {locErr}
                  </div>
                )}

                {detectedLoc && (
                  <div className="p-3 rounded-md bg-emerald-50 border border-emerald-300 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-bold text-[#064E3B] flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-[#047857]" /> Detected: {detectedLoc.city} ({detectedLoc.pincode})
                      </div>
                      {detectedLoc.locality && (
                        <div className="text-[11px] text-emerald-800 mt-0.5">{detectedLoc.locality}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => applyLocation(detectedLoc.city, detectedLoc.pincode)}
                      className="px-3.5 py-1.5 rounded bg-[#064E3B] hover:bg-[#053E2F] text-white font-bold shrink-0 cursor-pointer"
                    >
                      Accept Location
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
                  className="flex-1 border border-gray-300 rounded px-3 py-2 outline-none focus:border-[#064E3B]"
                />
                <input
                  type="text"
                  value={cityDraft}
                  onChange={(e) => setCityDraft(e.target.value)}
                  placeholder="City (optional)"
                  className="w-28 border border-gray-300 rounded px-3 py-2 outline-none focus:border-[#064E3B]"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-[#064E3B] text-white font-bold cursor-pointer"
                >
                  Apply
                </button>
              </form>
              <div>
                <div className="text-[11px] font-bold uppercase text-gray-500 mb-2">
                  Popular Delivery Hubs (Live DB)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {popularCities.map((c) => (
                    <button
                      key={c.pincode}
                      type="button"
                      onClick={() => applyLocation(c.city, c.pincode)}
                      className="p-2.5 rounded border border-gray-200 hover:border-[#064E3B] hover:bg-emerald-50/60 text-left flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-bold text-gray-800">{c.city}</span>
                      <span className="text-[#064E3B] font-mono">{c.pincode}</span>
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
