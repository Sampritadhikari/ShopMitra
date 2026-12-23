"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { OnboardingGuide } from "@/components/OnboardingGuide";
import { OffersPopup } from "@/components/OffersPopup";
import { WelcomeSplash } from "@/components/WelcomeSplash";
import type { AuthUser } from "@/lib/auth";

export interface CartItemUI {
  id: number;
  product_id: number;
  variant: string;
  quantity: number;
  slug: string;
  title: string;
  brand: string;
  price: number;
  mrp: number;
  discount_percent: number;
  image: string;
  stock: number;
  seller_name: string;
  delivery_days: number;
  is_assured: number;
  is_open_box_eligible: number;
}

export interface CartSummaryUI {
  count: number;
  mrpTotal: number;
  subtotal: number;
  productDiscount: number;
  deliveryFee: number;
  platformFee: number;
  totalPayable: number;
  totalSavings: number;
}

export interface AddressUI {
  id: number;
  user_id?: number;
  full_name: string;
  phone: string;
  pincode: string;
  locality: string;
  address_line: string;
  city: string;
  state: string;
  landmark: string;
  address_type: string;
  is_default: number;
  address_proof?: string;
}

interface ShopContextValue {
  user: AuthUser | null;
  addresses: AddressUI[];
  wishlistIds: number[];
  cartItems: CartItemUI[];
  cartSummary: CartSummaryUI;
  authModalOpen: boolean;
  setAuthModalOpen: (v: boolean) => void;
  loginPromptOpen: boolean;
  dismissLoginPrompt: () => void;
  openSiteGuide: () => void;
  toast: string | null;
  showToast: (msg: string) => void;
  applyAuthData: (data: {
    user?: AuthUser | null;
    addresses?: AddressUI[];
    wishlistIds?: number[];
  }) => void;
  upsertAddress: (addr: AddressUI) => void;
  refreshAll: () => Promise<void>;
  addToCart: (productId: number, variant?: string, qty?: number) => Promise<boolean>;
  updateCartQty: (productId: number, variant: string, quantity: number) => Promise<void>;
  removeCartItem: (id: number) => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
  logout: () => Promise<void>;
  pincode: string;
  setPincode: (pin: string) => void;
  deliveryLocation: { city: string; pincode: string } | null;
  setDeliveryLocation: (loc: { city: string; pincode: string } | null) => void;
}

const EMPTY_SUMMARY: CartSummaryUI = {
  count: 0,
  mrpTotal: 0,
  subtotal: 0,
  productDiscount: 0,
  deliveryFee: 0,
  platformFee: 0,
  totalPayable: 0,
  totalSavings: 0,
};

const ShopContext = createContext<ShopContextValue | null>(null);

export function ShopProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [addresses, setAddresses] = useState<AddressUI[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [cartItems, setCartItems] = useState<CartItemUI[]>([]);
  const [cartSummary, setCartSummary] = useState<CartSummaryUI>(EMPTY_SUMMARY);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [loginPromptOpen, setLoginPromptOpen] = useState(false);
  const [offersOpen, setOffersOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [welcomeName, setWelcomeName] = useState<string | null>(null);
  const hasInitializedAuthRef = useRef(false);
  const [toast, setToast] = useState<string | null>(null);
  const [pincode, setPincode] = useState("560038");
  const [deliveryLocation, setDeliveryLocationState] = useState<{ city: string; pincode: string } | null>(null);

  const setDeliveryLocation = useCallback((loc: { city: string; pincode: string } | null) => {
    setDeliveryLocationState(loc);
    if (typeof window !== "undefined") {
      if (loc) {
        localStorage.setItem("shopmitra_location", JSON.stringify(loc));
      } else {
        localStorage.removeItem("shopmitra_location");
      }
    }
  }, []);

  const clearWelcome = useCallback(() => {
    setWelcomeName(null);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const applyAuthData = useCallback(
    (authData: { user?: AuthUser | null; addresses?: AddressUI[]; wishlistIds?: number[] }) => {
      if (authData.user !== undefined) {
        if (hasInitializedAuthRef.current && !user && authData.user) {
          setWelcomeName(authData.user.name);
        }
        setUser(authData.user || null);
      }
      const effectiveUserId = authData.user !== undefined ? authData.user?.id : user?.id;

      if (authData.user === null) {
        setAddresses([]);
      } else if (Array.isArray(authData.addresses)) {
        let merged = [...authData.addresses];
        if (typeof window !== "undefined" && effectiveUserId) {
          try {
            const rawCached = localStorage.getItem(`shopmitra_addrs_${effectiveUserId}`);
            if (rawCached) {
              const cached: AddressUI[] = JSON.parse(rawCached);
              if (Array.isArray(cached)) {
                const seenIds = new Set(merged.map((a) => a.id));
                for (const c of cached) {
                  if (c && c.id && c.address_proof && !seenIds.has(c.id)) {
                    merged.unshift(c);
                    seenIds.add(c.id);
                  }
                }
              }
            }
          } catch {
            /* ignore */
          }
        }
        setAddresses(merged);
        if (
          merged.length > 0 &&
          typeof window !== "undefined" &&
          !localStorage.getItem("shopmitra_location")
        ) {
          setPincode(merged[0].pincode);
          setDeliveryLocationState({
            city: merged[0].city,
            pincode: merged[0].pincode,
          });
        }
      }
      if (Array.isArray(authData.wishlistIds)) setWishlistIds(authData.wishlistIds);
    },
    [user]
  );

  const upsertAddress = useCallback(
    (addr: AddressUI) => {
      const uid = addr.user_id || user?.id;
      setAddresses((prev) => {
        const next = [addr, ...prev.filter((a) => a.id !== addr.id)];
        if (typeof window !== "undefined" && uid) {
          try {
            const withProof = next.filter((a) => a.address_proof).slice(0, 10);
            localStorage.setItem(`shopmitra_addrs_${uid}`, JSON.stringify(withProof));
          } catch {
            /* ignore */
          }
        }
        return next;
      });
    },
    [user]
  );

  const refreshAll = useCallback(async () => {
    try {
      const [authRes, cartRes] = await Promise.all([
        fetch("/api/auth", { cache: "no-store" }),
        fetch("/api/cart", { cache: "no-store" }),
      ]);
      if (authRes.ok) {
        const authData = await authRes.json();
        applyAuthData(authData);
      }
      if (cartRes.ok) {
        const cartData = await cartRes.json();
        setCartItems(cartData.items || []);
        setCartSummary(cartData.summary || EMPTY_SUMMARY);
      }
    } catch (e) {
      console.error("Failed refreshing shop state", e);
    } finally {
      hasInitializedAuthRef.current = true;
      setAuthChecked(true);
    }
  }, [applyAuthData]);

  useEffect(() => {
    if (!authChecked || typeof window === "undefined") return;
    try {
      if (sessionStorage.getItem("shopmitra_offers_seen") !== "1") {
        setOffersOpen(true);
        return;
      }
      if (!user && sessionStorage.getItem("shopmitra_guest_guide_seen") !== "1") {
        const t = setTimeout(() => setGuideOpen(true), 600);
        return () => clearTimeout(t);
      }
    } catch {
      /* ignore */
    }
  }, [authChecked, user]);

  const closeOffersPopup = useCallback(() => {
    setOffersOpen(false);
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("shopmitra_offers_seen", "1");
        if (!user && sessionStorage.getItem("shopmitra_guest_guide_seen") !== "1") {
          setTimeout(() => setGuideOpen(true), 350);
        }
      } catch {
        /* ignore */
      }
    }
  }, [user]);

  const closeSiteGuide = useCallback(() => {
    setGuideOpen(false);
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("shopmitra_guest_guide_seen", "1");
      } catch {
        /* ignore */
      }
    }
  }, []);

  const openSiteGuide = useCallback(() => {
    setGuideOpen(true);
  }, []);

  useEffect(() => {
    if (!authChecked) return;
    if (user || authModalOpen || guideOpen || offersOpen) {
      setLoginPromptOpen(false);
      return;
    }
    if (typeof window !== "undefined") {
      try {
        if (sessionStorage.getItem("shopmitra_login_prompt_dismissed") === "1") {
          return;
        }
      } catch {
        /* ignore */
      }
    }
    const timer = setTimeout(() => {
      setLoginPromptOpen(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [authChecked, user, authModalOpen, guideOpen, offersOpen]);

  const dismissLoginPrompt = useCallback(() => {
    setLoginPromptOpen(false);
    if (typeof window !== "undefined") {
      try {
        sessionStorage.setItem("shopmitra_login_prompt_dismissed", "1");
      } catch {
        /* ignore */
      }
    }
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("shopmitra_location");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed?.pincode) {
            setDeliveryLocationState(parsed);
            setPincode(parsed.pincode);
          }
        }
      } catch {}
    }
    refreshAll();
  }, [refreshAll]);

  const addToCart = useCallback(
    async (productId: number, variant = "Standard", qty = 1) => {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, variant, add: qty }),
      });
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items || []);
        setCartSummary(data.summary || EMPTY_SUMMARY);
        showToast("Added to your ShopMitra Cart");
        return true;
      }
      return false;
    },
    [showToast]
  );

  const updateCartQty = useCallback(
    async (productId: number, variant: string, quantity: number) => {
      const res = await fetch("/api/cart", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId, variant, quantity }),
      });
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items || []);
        setCartSummary(data.summary || EMPTY_SUMMARY);
      }
    },
    []
  );

  const removeCartItem = useCallback(
    async (id: number) => {
      const res = await fetch(`/api/cart?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        const data = await res.json();
        setCartItems(data.items || []);
        setCartSummary(data.summary || EMPTY_SUMMARY);
        showToast("Item removed from cart");
      }
    },
    [showToast]
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!user) {
        setAuthModalOpen(true);
        showToast("Log in to save items to your Wishlist");
        return;
      }
      const res = await fetch("/api/wishlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId }),
      });
      if (res.ok) {
        const data = await res.json();
        setWishlistIds((prev) =>
          data.wishlisted ? [...prev, productId] : prev.filter((id) => id !== productId)
        );
        showToast(data.wishlisted ? "Saved to your Wishlist" : "Removed from Wishlist");
      }
    },
    [user, showToast]
  );

  const logout = useCallback(async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    await refreshAll();
    showToast("Logged out successfully");
    router.push("/");
  }, [refreshAll, showToast, router]);

  return (
    <ShopContext.Provider
      value={{
        user,
        addresses,
        wishlistIds,
        cartItems,
        cartSummary,
        authModalOpen,
        setAuthModalOpen,
        loginPromptOpen,
        dismissLoginPrompt,
        openSiteGuide,
        toast,
        showToast,
        applyAuthData,
        upsertAddress,
        refreshAll,
        addToCart,
        updateCartQty,
        removeCartItem,
        toggleWishlist,
        logout,
        pincode,
        setPincode,
        deliveryLocation,
        setDeliveryLocation,
      }}
    >
      {children}
      <OffersPopup open={offersOpen} onClose={closeOffersPopup} />
      <OnboardingGuide open={guideOpen} onClose={closeSiteGuide} />
      <WelcomeSplash userName={welcomeName} onDone={clearWelcome} />
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-[100] bg-[#0B1120] text-white border border-[#D4A853]/40 px-5 py-2.5 rounded-md shadow-2xl text-sm font-medium flex items-center gap-2.5 animate-fade-in">
          <span className="w-2 h-2 rounded-full bg-[#D4A853]" />
          {toast}
        </div>
      )}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error("useShop must be used inside ShopProvider");
  return ctx;
}
