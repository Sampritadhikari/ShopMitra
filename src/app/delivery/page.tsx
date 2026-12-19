"use client";

import React, { useEffect, useState } from "react";
import {
  Truck,
  PackageCheck,
  MapPin,
  Phone,
  CheckCircle2,
  ScanBarcode,
  ShieldCheck,
  RotateCcw,
  ArrowRight,
  Lock,
} from "lucide-react";
import { useShop } from "@/context/ShopContext";
import { formatDateTimeIST, formatINR } from "@/lib/format";

interface DeliveryOrder {
  id: number;
  order_number: string;
  awb_number: string;
  customer_name: string;
  customer_phone: string;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  delivery_status: string;
  is_open_box: number;
  obd_otp: string;
  obd_verified: number;
  current_hub: string;
  shipping_address: {
    full_name?: string;
    phone?: string;
    address_line?: string;
    locality?: string;
    city?: string;
    pincode?: string;
  };
  items: Array<{ id: number; title: string; image: string; variant: string; quantity: number }>;
}

const NEXT_STAGE: Record<string, { next: string; label: string; hub: string }> = {
  PACKED: { next: "PICKED_UP", label: "Confirm Pickup from Seller", hub: "Origin Sortation Hub" },
  PICKED_UP: { next: "IN_TRANSIT", label: "Dispatch to Mother Hub", hub: "Bengaluru Mother Hub (BLR-01)" },
  IN_TRANSIT: { next: "NEAREST_HUB", label: "Receive at Last-Mile Hub", hub: "Indiranagar Delivery Station (BLR-IND)" },
  NEAREST_HUB: { next: "OUT_FOR_DELIVERY", label: "Start Out-for-Delivery Run", hub: "Last-Mile Route #14" },
};

export default function DeliveryPortalPage() {
  const { user, refreshAll, showToast } = useShop();
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanInput, setScanInput] = useState("");
  const [tab, setTab] = useState<"ofd" | "pipeline" | "returns" | "completed">("ofd");

  // OBD OTP Verification Modal
  const [obdModal, setObdModal] = useState<DeliveryOrder | null>(null);
  const [otpInput, setOtpInput] = useState("");
  const [checkSeal, setCheckSeal] = useState(true);
  const [checkContent, setCheckContent] = useState(true);
  const [checkCod, setCheckCod] = useState(true);
  const [obdNotes, setObdNotes] = useState("Seal opened in front of customer; hardware & accessories verified intact.");
  const [obdErr, setObdErr] = useState("");

  const hasAccess = user && (user.role === "delivery" || user.role === "admin");

  const loadDeliveryOrders = async () => {
    if (!hasAccess) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/orders?scope=delivery", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setOrders(data.orders || []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDeliveryOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const quickLoginRider = async () => {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "password_login",
        identifier: "delivery@shopmitra.in",
        password: "delivery123",
      }),
    });
    if (res.ok) {
      await refreshAll();
      showToast("Signed in as Wishmaster Rajesh Kumar");
    }
  };

  const advanceStatus = async (order: DeliveryOrder, nextStatus: string, hubLocation: string) => {
    const res = await fetch(`/api/orders/${order.order_number}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ delivery_status: nextStatus, hub_location: hubLocation }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Update failed");
      return;
    }
    showToast(`AWB ${order.awb_number} updated to ${nextStatus.replace(/_/g, " ")}`);
    await loadDeliveryOrders();
  };

  const submitDeliveryCompletion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!obdModal) return;
    setObdErr("");
    if (obdModal.is_open_box === 1 && (!checkSeal || !checkContent)) {
      setObdErr("Complete all Open-Box physical inspection checks before proceeding.");
      return;
    }
    if (obdModal.payment_method === "COD" && !checkCod) {
      setObdErr("Confirm Cash/UPI COD collection before closing delivery.");
      return;
    }

    const res = await fetch(`/api/orders/${obdModal.order_number}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        delivery_status: "DELIVERED",
        obd_otp: otpInput.trim(),
        obd_notes: obdNotes,
        hub_location: `${obdModal.shipping_address.city || "Customer"} Doorstep`,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setObdErr(data.error || "Verification failed");
      return;
    }
    showToast(`Order ${obdModal.order_number} marked DELIVERED!`);
    setObdModal(null);
    setOtpInput("");
    await loadDeliveryOrders();
  };

  if (!hasAccess) {
    return (
      <div className="max-w-[760px] mx-auto px-4 py-12">
        <div className="bg-white rounded-md border border-[#E2E8E5] p-8 sm:p-10 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-[#064E3B] mx-auto flex items-center justify-center border border-[#D4AF37]/40">
            <Truck className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900">
            MitraKart Field-X Delivery Partner Portal
          </h1>
          <p className="text-sm text-gray-600 max-w-lg mx-auto">
            Sign in as a MitraKart Logistics Executive (Wishmaster) to manage pickups, mother-hub
            scans, Open-Box Delivery OTP verification &amp; COD collections.
          </p>
          <button
            onClick={quickLoginRider}
            className="px-7 py-3 rounded-[3px] bg-[#064E3B] hover:bg-[#053E2F] text-white font-bold text-sm shadow cursor-pointer"
          >
            1-Click Login as Wishmaster (Rajesh Kumar)
          </button>
          <div className="text-xs text-gray-400">
            Credentials: delivery@shopmitra.in / delivery123
          </div>
        </div>
      </div>
    );
  }

  const filtered = orders.filter((o) => {
    const matchesScan =
      !scanInput.trim() ||
      o.awb_number.toLowerCase().includes(scanInput.toLowerCase()) ||
      o.order_number.toLowerCase().includes(scanInput.toLowerCase());
    if (!matchesScan) return false;
    if (tab === "ofd") return o.delivery_status === "OUT_FOR_DELIVERY";
    if (tab === "pipeline") return ["PACKED", "PICKED_UP", "IN_TRANSIT", "NEAREST_HUB"].includes(o.delivery_status);
    if (tab === "returns") return o.delivery_status.startsWith("RETURN");
    return o.delivery_status === "DELIVERED";
  });

  const ofdCount = orders.filter((o) => o.delivery_status === "OUT_FOR_DELIVERY").length;
  const pipeCount = orders.filter((o) => ["PACKED", "PICKED_UP", "IN_TRANSIT", "NEAREST_HUB"].includes(o.delivery_status)).length;
  const retCount = orders.filter((o) => o.delivery_status.startsWith("RETURN")).length;
  const delivCount = orders.filter((o) => o.delivery_status === "DELIVERED").length;

  return (
    <div className="max-w-[1320px] mx-auto px-2 sm:px-4 py-4 space-y-4">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#053E2F] to-[#064E3B] text-white rounded-md p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#E5C158]">
            MitraKart Field-X Logistics Console
          </div>
          <h1 className="text-xl font-extrabold flex items-center gap-2 mt-0.5">
            <Truck className="w-5 h-5 text-[#E5C158]" /> Wishmaster Operations — {user.name}
          </h1>
          <p className="text-xs text-emerald-100 mt-0.5">
            Hub: Indiranagar Delivery Station (BLR-IND) • Open-Box Delivery Protocol Active
          </p>
        </div>

        <div className="flex items-center gap-2 bg-white rounded px-3 py-1.5 w-full md:w-80">
          <ScanBarcode className="w-4 h-4 text-[#064E3B]" />
          <input
            type="text"
            value={scanInput}
            onChange={(e) => setScanInput(e.target.value)}
            placeholder="Scan / Filter AWB (MKPC...) or Order"
            className="flex-1 text-xs text-gray-900 outline-none"
          />
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { key: "ofd", label: "Out for Delivery", count: ofdCount, accent: "border-[#C68B28] text-[#9A6814]" },
          { key: "pipeline", label: "Hub & Transit Run", count: pipeCount, accent: "border-[#064E3B] text-[#064E3B]" },
          { key: "returns", label: "Return Pickups", count: retCount, accent: "border-amber-500 text-amber-700" },
          { key: "completed", label: "Delivered Today", count: delivCount, accent: "border-[#047857] text-[#047857]" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key as typeof tab)}
            className={`bg-white p-4 rounded-[4px] border-l-4 ${t.accent} border border-gray-200 text-left transition-all cursor-pointer ${
              tab === t.key ? "ring-2 ring-[#064E3B]/30 shadow-md" : "opacity-85 hover:opacity-100"
            }`}
          >
            <div className="text-xs font-semibold text-gray-500">{t.label}</div>
            <div className="text-2xl font-extrabold mt-1">{t.count}</div>
          </button>
        ))}
      </div>

      {/* Shipments Queue */}
      <div className="space-y-3">
        {loading ? (
          <div className="bg-white p-10 text-center text-sm text-gray-500 rounded">Loading route manifest...</div>
        ) : filtered.length === 0 ? (
          <div className="bg-white p-10 text-center text-sm text-gray-500 rounded border border-gray-200">
            No shipments in this queue.
          </div>
        ) : (
          filtered.map((ord) => {
            const nextMeta = NEXT_STAGE[ord.delivery_status];
            return (
              <div
                key={ord.id}
                className="bg-white rounded-[4px] border border-[#E2E8E5] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-xs"
              >
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs">
                    <span className="px-2 py-0.5 rounded bg-[#064E3B] text-white font-mono font-bold">
                      {ord.awb_number}
                    </span>
                    <span className="font-bold text-gray-700">Order #{ord.order_number}</span>
                    {ord.is_open_box === 1 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-bold">
                        <PackageCheck className="w-3.5 h-3.5" /> OPEN-BOX DELIVERY
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded font-bold ${
                        ord.payment_method === "COD" && ord.payment_status !== "PAID"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-emerald-100 text-[#047857]"
                      }`}
                    >
                      {ord.payment_method === "COD" && ord.payment_status !== "PAID"
                        ? `COLLECT COD: ${formatINR(ord.total_amount)}`
                        : `PREPAID (${formatINR(ord.total_amount)})`}
                    </span>
                  </div>

                  <div className="text-xs text-gray-700 flex flex-wrap gap-4">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#064E3B]" />
                      <strong>{ord.shipping_address.full_name}</strong> —{" "}
                      {ord.shipping_address.address_line}, {ord.shipping_address.city} (
                      {ord.shipping_address.pincode})
                    </span>
                    <span className="flex items-center gap-1 text-[#064E3B] font-semibold">
                      <Phone className="w-3.5 h-3.5" /> {ord.shipping_address.phone || ord.customer_phone}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {ord.items.map((it) => (
                      <div key={it.id} className="flex items-center gap-2 bg-gray-50 border border-gray-200 rounded px-2.5 py-1 text-xs">
                        <img src={it.image} alt="" className="w-7 h-7 object-contain" />
                        <span className="font-medium max-w-[260px] truncate">{it.title}</span>
                        <span className="text-gray-500">×{it.quantity}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {nextMeta && (
                    <button
                      type="button"
                      onClick={() => advanceStatus(ord, nextMeta.next, nextMeta.hub)}
                      className="px-4 py-2.5 rounded-[3px] bg-[#064E3B] hover:bg-[#053E2F] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {nextMeta.label} <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {ord.delivery_status === "OUT_FOR_DELIVERY" && (
                    <button
                      type="button"
                      onClick={() => {
                        setObdModal(ord);
                        setOtpInput("");
                        setObdErr("");
                      }}
                      className="px-5 py-2.5 rounded-[3px] bg-[#C68B28] hover:bg-[#B0791E] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      {ord.is_open_box === 1 ? "Perform Open-Box & Verify OTP" : "Complete Delivery"}
                    </button>
                  )}

                  {ord.delivery_status === "RETURN_REQUESTED" && (
                    <button
                      type="button"
                      onClick={() =>
                        advanceStatus(ord, "RETURN_PICKED_UP", "Customer Doorstep Return Scan")
                      }
                      className="px-4 py-2.5 rounded bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Verify &amp; Complete Return Pickup
                    </button>
                  )}

                  {ord.delivery_status === "DELIVERED" && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#047857]">
                      <CheckCircle2 className="w-4 h-4" /> Closed {ord.obd_verified ? "(OBD Verified)" : ""}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Open-Box Delivery Verification Modal */}
      {obdModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
          <form
            onSubmit={submitDeliveryCompletion}
            className="bg-white rounded-md shadow-2xl max-w-md w-full overflow-hidden border border-gray-200"
          >
            <div className="bg-[#064E3B] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-[#E5C158] font-bold">
                  Field-X Doorstep Closure
                </div>
                <div className="text-sm font-bold">
                  {obdModal.awb_number} • {obdModal.shipping_address.full_name}
                </div>
              </div>
              <Lock className="w-5 h-5 text-[#E5C158]" />
            </div>

            <div className="p-5 space-y-4 text-xs">
              {obdModal.payment_method === "COD" && (
                <label className="p-3 rounded bg-rose-50 border border-rose-200 flex items-center gap-2.5 font-bold text-rose-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checkCod}
                    onChange={(e) => setCheckCod(e.target.checked)}
                    className="accent-rose-700 w-4 h-4"
                  />
                  Collected {formatINR(obdModal.total_amount)} Cash / Dynamic UPI before opening box
                </label>
              )}

              {obdModal.is_open_box === 1 && (
                <>
                  <div className="space-y-2 p-3 rounded bg-emerald-50 border border-emerald-200">
                    <div className="font-bold text-[#064E3B]">Open-Box Inspection Checklist</div>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checkSeal}
                        onChange={(e) => setCheckSeal(e.target.checked)}
                        className="accent-[#064E3B]"
                      />
                      Opened outer &amp; brand packaging in customer&apos;s presence
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={checkContent}
                        onChange={(e) => setCheckContent(e.target.checked)}
                        className="accent-[#064E3B]"
                      />
                      Verified zero physical damage &amp; complete accessories
                    </label>
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Enter Customer&apos;s 4-Digit OBD OTP
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={4}
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="Ask customer (shown on their My Orders page)"
                      className="w-full border-2 border-[#064E3B] rounded px-3 py-2.5 text-center text-lg font-extrabold tracking-[0.35em] outline-none"
                    />
                    <div className="text-[11px] text-gray-500 mt-1">
                      Ask the customer for the 4-digit OBD OTP shown in their <strong>My Orders</strong> portal after inspecting the box.
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block font-semibold text-gray-600 mb-1">Delivery Inspection Notes</label>
                <textarea
                  rows={2}
                  value={obdNotes}
                  onChange={(e) => setObdNotes(e.target.value)}
                  className="w-full border border-gray-300 rounded px-3 py-1.5 outline-none"
                />
              </div>

              {obdErr && (
                <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
                  {obdErr}
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => setObdModal(null)}
                  className="flex-1 py-2.5 rounded border border-gray-300 font-bold text-gray-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded bg-[#064E3B] hover:bg-[#053E2F] text-white font-bold cursor-pointer"
                >
                  Verify &amp; Mark Delivered
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
