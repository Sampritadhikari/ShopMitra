"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Plane,
  Search,
  ShieldCheck,
  TicketCheck,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { useShop } from "@/context/ShopContext";
import {
  PaymentGatewayModal,
  type GatewaySessionData,
  type VerifiedPaymentResult,
} from "@/components/PaymentGatewayModal";

interface TravelRouteItem {
  id: number;
  code: string;
  origin: string;
  destination: string;
  airline: string;
  departure_time: string;
  arrival_time: string;
  cabin: string;
  price_inr: number;
  discount_text: string;
  seats_left: number;
}

interface TravelBookingItem {
  id: number;
  pnr: string;
  flight_code: string;
  origin: string;
  destination: string;
  airline: string;
  departure_time: string;
  arrival_time: string;
  cabin: string;
  traveller_name: string;
  traveller_count: number;
  total_inr: number;
  payment_ref: string;
  status: string;
  created_at: string;
}

export default function TravelPage() {
  const { user, setAuthModalOpen, showToast } = useShop();

  const [routes, setRoutes] = useState<TravelRouteItem[]>([]);
  const [bookings, setBookings] = useState<TravelBookingItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [fromCity, setFromCity] = useState("");
  const [toCity, setToCity] = useState("");
  const [cabin, setCabin] = useState("all");
  const [paxCount, setPaxCount] = useState(1);

  const [selectedRoute, setSelectedRoute] = useState<TravelRouteItem | null>(null);
  const [gatewayModalOpen, setGatewayModalOpen] = useState(false);
  const [gatewaySession, setGatewaySession] = useState<GatewaySessionData | null>(null);

  const loadTravelData = useCallback(async (originFilter = "", destFilter = "", cabinFilter = "all") => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (originFilter.trim()) qs.set("origin", originFilter.trim());
      if (destFilter.trim()) qs.set("destination", destFilter.trim());
      if (cabinFilter && cabinFilter !== "all") qs.set("cabin", cabinFilter);

      const res = await fetch(`/api/travel?${qs.toString()}`, { cache: "no-store" });
      const data = await res.json();
      if (res.ok) {
        setRoutes(data.routes || []);
        setBookings(data.bookings || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTravelData("", "", "all");
  }, [loadTravelData, user]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    loadTravelData(fromCity, toCity, cabin);
  };

  const handleBookFare = async (route: TravelRouteItem) => {
    if (!user) {
      showToast("Please sign in first to book flights and receive a confirmed PNR");
      setAuthModalOpen(true);
      return;
    }
    if (route.seats_left < paxCount) {
      showToast(`Only ${route.seats_left} seats remaining on ${route.code}`);
      return;
    }

    const res = await fetch("/api/payments/create-order", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "travel",
        method: "UPI",
        routeId: route.id,
        travellerCount: paxCount,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Unable to initiate flight payment gateway");
      return;
    }
    setSelectedRoute(route);
    setGatewaySession(data);
    setGatewayModalOpen(true);
  };

  const handlePaymentConfirmed = async (verified: VerifiedPaymentResult) => {
    if (!selectedRoute || !user) return;
    const res = await fetch("/api/travel", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        routeId: selectedRoute.id,
        travellerName: user.name,
        travellerCount: paxCount,
        gatewayOrderId: verified.gatewayOrderId,
        gatewayPaymentId: verified.gatewayPaymentId,
        verificationProof: verified.verificationProof || "",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Booking failed after payment capture");
      return;
    }
    setGatewayModalOpen(false);
    setGatewaySession(null);
    setSelectedRoute(null);
    showToast(`Confirmed! PNR ${data.booking.pnr} booked via Payment Gateway`);
    await loadTravelData(fromCity, toCity, cabin);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-5 space-y-5">
      <div className="bg-gradient-to-r from-[#1E293B] via-[#0B1120] to-[#0F766E] text-white rounded-md p-6 sm:p-8 shadow-md space-y-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#D4A853]/20 border border-[#D4A853]/50 text-[#E7C677] text-xs font-bold">
          <Plane className="w-3.5 h-3.5" /> ShopMitra Travel • Live Fares &amp; PNR Inventory (DB-Backed)
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">
          Book Domestic Flights &amp; Luxury Stays in ₹ INR
        </h1>

        <form onSubmit={handleSearch} className="bg-white text-gray-900 rounded-md p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block font-bold text-gray-500 mb-1">From City / Code</label>
            <input
              value={fromCity}
              onChange={(e) => setFromCity(e.target.value)}
              placeholder="e.g. Kolkata or CCU"
              className="w-full border border-gray-300 rounded px-3 py-2 font-semibold outline-none focus:border-[#0B1120]"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-500 mb-1">To City / Code</label>
            <input
              value={toCity}
              onChange={(e) => setToCity(e.target.value)}
              placeholder="e.g. Bengaluru or BOM"
              className="w-full border border-gray-300 rounded px-3 py-2 font-semibold outline-none focus:border-[#0B1120]"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-500 mb-1">Cabin Class</label>
            <select
              value={cabin}
              onChange={(e) => setCabin(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 font-semibold bg-white outline-none"
            >
              <option value="all">All Classes</option>
              <option value="Economy">Economy</option>
              <option value="Premium Economy">Premium Economy</option>
            </select>
          </div>
          <div>
            <label className="block font-bold text-gray-500 mb-1">Travellers</label>
            <select
              value={paxCount}
              onChange={(e) => setPaxCount(Number(e.target.value))}
              className="w-full border border-gray-300 rounded px-3 py-2 font-semibold bg-white outline-none"
            >
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n} Adult{n > 1 ? "s" : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-1.5">
            <button
              type="submit"
              className="flex-1 py-2.5 rounded bg-[#C59B49] hover:bg-[#B0883A] text-white font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" /> SEARCH
            </button>
            {(fromCity || toCity || cabin !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setFromCity("");
                  setToCity("");
                  setCabin("all");
                  loadTravelData("", "", "all");
                }}
                className="px-2.5 py-2.5 rounded border border-gray-300 text-gray-600 font-bold cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Live Flight Routes Inventory */}
      <div className="bg-white rounded-md border border-[#E7E2DA] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-bold text-base text-gray-900">
            Live Indian Flight Routes ({routes.length})
          </h2>
          <Link href="/" className="text-xs font-bold text-[#0B1120] hover:underline flex items-center gap-1">
            Back to Marketplace <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-gray-500">Loading live fares from flight inventory...</div>
        ) : routes.length === 0 ? (
          <div className="p-8 text-center text-xs text-gray-500">
            No matching flight routes found. Try clearing your filter above.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {routes.map((f) => (
              <div key={f.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm text-gray-900 flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-[#0B1120] font-mono text-[11px]">
                      {f.code}
                    </span>
                    <span>
                      {f.origin} → {f.destination}
                    </span>
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {f.airline} • {f.departure_time} – {f.arrival_time} • {f.cabin} •{" "}
                    <span className={f.seats_left <= 8 ? "text-rose-600 font-bold" : "text-[#0F766E] font-semibold"}>
                      {f.seats_left} seats left
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-lg font-extrabold text-gray-950">
                      {formatINR(f.price_inr * paxCount)}
                    </div>
                    <div className="text-[11px] text-[#0F766E] font-semibold">{f.discount_text}</div>
                  </div>
                  <button
                    type="button"
                    disabled={f.seats_left < paxCount}
                    onClick={() => handleBookFare(f)}
                    className="px-5 py-2 rounded bg-[#0B1120] hover:bg-[#1E293B] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
                  >
                    Book &amp; Pay
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Persistent Confirmed Bookings / PNRs */}
      {bookings.length > 0 && (
        <div className="bg-white rounded-md border border-[#E7E2DA] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200 flex items-center gap-2">
            <TicketCheck className="w-4 h-4 text-[#0F766E]" />
            <h2 className="font-bold text-base text-gray-900">
              My Confirmed E-Tickets &amp; PNRs ({bookings.length})
            </h2>
          </div>
          <div className="divide-y divide-gray-100 text-xs">
            {bookings.map((b) => (
              <div key={b.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-extrabold text-sm text-[#0B1120]">PNR: {b.pnr}</span>
                    <span className="px-2 py-0.5 rounded bg-emerald-100 text-[#0F766E] font-bold inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> {b.status}
                    </span>
                  </div>
                  <div className="text-gray-700 font-semibold mt-0.5">
                    {b.flight_code} • {b.origin} → {b.destination} ({b.departure_time} – {b.arrival_time})
                  </div>
                  <div className="text-gray-500 mt-0.5">
                    Passenger: {b.traveller_name} ({b.traveller_count} Adult{b.traveller_count > 1 ? "s" : ""}) • Payment Ref:{" "}
                    <span className="font-mono">{b.payment_ref}</span>
                  </div>
                </div>
                <div className="text-right font-extrabold text-base text-gray-950">
                  {formatINR(b.total_inr)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="bg-white p-4 rounded border border-[#E7E2DA] flex items-center gap-3">
          <Building2 className="w-8 h-8 text-[#C59B49]" />
          <div>
            <div className="font-bold text-sm">Crown Partner Hotels</div>
            <div className="text-gray-500">Save up to 25% using MitraCoins across 4,500+ Indian stays.</div>
          </div>
        </div>
        <div className="bg-white p-4 rounded border border-[#E7E2DA] flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-[#0B1120]" />
          <div>
            <div className="font-bold text-sm">Instant Full Refund Guarantee</div>
            <div className="text-gray-500">Zero cancellation penalties on ShopMitra Travel Flex bookings.</div>
          </div>
        </div>
      </div>

      <PaymentGatewayModal
        open={gatewayModalOpen}
        session={gatewaySession}
        method="UPI"
        onClose={() => {
          setGatewayModalOpen(false);
          setGatewaySession(null);
        }}
        onSuccess={handlePaymentConfirmed}
      />
    </div>
  );
}
