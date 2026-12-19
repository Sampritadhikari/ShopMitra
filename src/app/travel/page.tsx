"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plane, Building2, ShieldCheck, ArrowRight, CheckCircle2 } from "lucide-react";
import { formatINR } from "@/lib/format";
import { useShop } from "@/context/ShopContext";

const FLIGHTS = [
  { id: "SM-FL-101", route: "Bengaluru (BLR) → New Delhi (DEL)", airline: "IndiGo Non-Stop", time: "07:15 – 10:05", price: 5499 },
  { id: "SM-FL-102", route: "Mumbai (BOM) → Bengaluru (BLR)", airline: "Air India Express", time: "11:40 – 13:20", price: 4299 },
  { id: "SM-FL-103", route: "New Delhi (DEL) → Goa (GOX)", airline: "Vistara / Air India", time: "14:10 – 16:45", price: 6150 },
  { id: "SM-FL-104", route: "Hyderabad (HYD) → Mumbai (BOM)", airline: "Akasa Air", time: "19:30 – 21:00", price: 3899 },
];

export default function TravelPage() {
  const { showToast } = useShop();
  const [fromCity, setFromCity] = useState("Bengaluru (BLR)");
  const [toCity, setToCity] = useState("New Delhi (DEL)");
  const [bookedId, setBookedId] = useState<string | null>(null);

  return (
    <div className="max-w-[1280px] mx-auto px-3 sm:px-6 py-5 space-y-5">
      <div className="bg-gradient-to-r from-[#053E2F] via-[#064E3B] to-[#047857] text-white rounded-md p-6 sm:p-8 shadow-md space-y-4">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-[#D4AF37]/20 border border-[#D4AF37]/50 text-[#E5C158] text-xs font-bold">
          <Plane className="w-3.5 h-3.5" /> ShopMitra Travel • Zero Convenience Fee with Crown
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">
          Book Domestic Flights &amp; Luxury Stays in ₹ INR
        </h1>

        <div className="bg-white text-gray-900 rounded-md p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-bold text-gray-500 mb-1">From</label>
            <input
              value={fromCity}
              onChange={(e) => setFromCity(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 font-semibold outline-none"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-500 mb-1">To</label>
            <input
              value={toCity}
              onChange={(e) => setToCity(e.target.value)}
              className="w-full border border-gray-300 rounded px-3 py-2 font-semibold outline-none"
            />
          </div>
          <div>
            <label className="block font-bold text-gray-500 mb-1">Class</label>
            <select className="w-full border border-gray-300 rounded px-3 py-2 font-semibold bg-white outline-none">
              <option>Economy (1 Traveller)</option>
              <option>Premium Economy</option>
              <option>Business Class</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => showToast(`Showing lowest fares for ${fromCity} → ${toCity}`)}
              className="w-full py-2.5 rounded bg-[#C68B28] hover:bg-[#B0791E] text-white font-bold cursor-pointer"
            >
              SEARCH FLIGHTS
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-md border border-[#E2E8E5] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
          <h2 className="font-bold text-base text-gray-900">Popular Indian Flight Deals</h2>
          <Link href="/" className="text-xs font-bold text-[#064E3B] hover:underline flex items-center gap-1">
            Back to Marketplace <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        <div className="divide-y divide-gray-100">
          {FLIGHTS.map((f) => (
            <div key={f.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-bold text-sm text-gray-900">{f.route}</div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {f.airline} • {f.time} • Free Meal &amp; Zero Cancel Fee
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-lg font-extrabold text-gray-950">{formatINR(f.price)}</div>
                  <div className="text-[11px] text-[#047857] font-semibold">Instant 10% HDFC Off</div>
                </div>
                {bookedId === f.id ? (
                  <span className="px-4 py-2 rounded bg-emerald-100 text-[#047857] text-xs font-bold inline-flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" /> Reserved
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setBookedId(f.id);
                      showToast(`Flight ${f.id} reserved! Use UPI or MitraCoins at check-in.`);
                    }}
                    className="px-5 py-2 rounded bg-[#064E3B] hover:bg-[#053E2F] text-white text-xs font-bold cursor-pointer"
                  >
                    Book Fare
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
        <div className="bg-white p-4 rounded border border-[#E2E8E5] flex items-center gap-3">
          <Building2 className="w-8 h-8 text-[#C68B28]" />
          <div>
            <div className="font-bold text-sm">Crown Partner Hotels</div>
            <div className="text-gray-500">Save up to 25% using MitraCoins across 4,500+ Indian stays.</div>
          </div>
        </div>
        <div className="bg-white p-4 rounded border border-[#E2E8E5] flex items-center gap-3">
          <ShieldCheck className="w-8 h-8 text-[#064E3B]" />
          <div>
            <div className="font-bold text-sm">Instant Full Refund Guarantee</div>
            <div className="text-gray-500">Zero cancellation penalties on ShopMitra Travel Flex bookings.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
