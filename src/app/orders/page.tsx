"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Package,
  Truck,
  CheckCircle2,
  MapPin,
  Search,
  PackageCheck,
  ShieldCheck,
  Phone,
  Clock,
  RotateCcw,
  XCircle,
  FileText,
  Mail,
} from "lucide-react";
import { useShop } from "@/context/ShopContext";
import { DELIVERY_STEPS, formatDateTimeIST, formatINR } from "@/lib/format";

interface OrderEvent {
  id: number;
  status: string;
  title: string;
  description: string;
  hub_location: string;
  actor_name: string;
  created_at: string;
}

interface OrderNotificationLog {
  id: number;
  channel: string;
  recipient: string;
  subject: string;
  body_text: string;
  provider: string;
  status: string;
  created_at: string;
}

interface OrderItem {
  id: number;
  product_slug: string;
  title: string;
  brand: string;
  image: string;
  variant: string;
  quantity: number;
  unit_price: number;
  mrp: number;
  seller_name: string;
}

interface OrderRecord {
  id: number;
  order_number: string;
  awb_number: string;
  total_amount: number;
  subtotal: number;
  discount_total: number;
  delivery_fee: number;
  platform_fee: number;
  coins_used: number;
  payment_method: string;
  payment_status: string;
  delivery_status: string;
  is_open_box: number;
  obd_otp: string;
  obd_verified: number;
  obd_notes: string;
  assigned_agent_name: string;
  assigned_agent_phone: string;
  current_hub: string;
  estimated_delivery: string;
  created_at: string;
  shipping_address: {
    full_name?: string;
    phone?: string;
    address_line?: string;
    locality?: string;
    city?: string;
    state?: string;
    pincode?: string;
  };
  items: OrderItem[];
  events: OrderEvent[];
}

function OrdersContent() {
  const { user, setAuthModalOpen, showToast } = useShop();
  const searchParams = useSearchParams();
  const initialTrack = searchParams.get("track") || "";

  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [trackQuery, setTrackQuery] = useState(initialTrack);
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);
  const [trackErr, setTrackErr] = useState("");
  const [invoiceOrder, setInvoiceOrder] = useState<OrderRecord | null>(null);
  const [notifModalOrder, setNotifModalOrder] = useState<OrderRecord | null>(null);
  const [notifLogs, setNotifLogs] = useState<OrderNotificationLog[]>([]);
  const [notifLoading, setNotifLoading] = useState(false);
  const [resendTarget, setResendTarget] = useState("");
  const [sendingAlert, setSendingAlert] = useState(false);

  const openNotificationsModal = async (ord: OrderRecord) => {
    setNotifModalOrder(ord);
    setNotifLoading(true);
    setNotifLogs([]);
    setResendTarget(user?.email || (user?.phone ? user.phone : ""));
    try {
      const res = await fetch(`/api/notifications?orderNumber=${encodeURIComponent(ord.order_number)}`, {
        cache: "no-store",
      });
      if (res.ok) {
        const d = await res.json();
        setNotifLogs(d.notifications || []);
      }
    } finally {
      setNotifLoading(false);
    }
  };

  const getCachedOrders = (uid?: number): OrderRecord[] => {
    if (typeof window === "undefined") return [];
    try {
      if (uid) {
        const raw = localStorage.getItem(`shopmitra_orders_${uid}`);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
      }
      const all: OrderRecord[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith("shopmitra_orders_")) {
          const parsed = JSON.parse(localStorage.getItem(k) || "[]");
          if (Array.isArray(parsed)) all.push(...parsed);
        }
      }
      return all;
    } catch {
      return [];
    }
  };

  const loadOrders = async () => {
    if (!user) {
      setOrders([]);
      setLoading(false);
      return;
    }
    const cached = getCachedOrders(user.id);
    if (cached.length > 0) {
      setOrders(cached);
    }
    setLoading(cached.length === 0);
    const ctrl = new AbortController();
    const timeoutId = setTimeout(() => ctrl.abort(), 6000);
    try {
      const res = await fetch("/api/orders?scope=mine", {
        cache: "no-store",
        signal: ctrl.signal,
      });
      if (res.ok) {
        const data = await res.json();
        const serverOrders: OrderRecord[] = Array.isArray(data.orders) ? data.orders : [];
        const seen = new Set(serverOrders.map((o) => o.order_number));
        const merged = [...serverOrders, ...cached.filter((c) => c?.order_number && !seen.has(c.order_number))];
        setOrders(merged);
      }
    } catch {
      /* keep cached orders on transient failure or timeout */
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (initialTrack) {
      lookupOrder(initialTrack);
    }
  }, [initialTrack]);

  async function lookupOrder(code: string) {
    setTrackErr("");
    const clean = code.trim();
    if (!clean) return;
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(clean)}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        if (data.order) {
          setTrackedOrder(data.order);
          if (typeof window !== "undefined" && user?.id) {
            try {
              const key = `shopmitra_orders_${user.id}`;
              const prev = getCachedOrders(user.id);
              const next = [
                data.order,
                ...prev.filter((o) => o.order_number !== data.order.order_number),
              ].slice(0, 20);
              localStorage.setItem(key, JSON.stringify(next));
            } catch {
              /* ignore */
            }
          }
          setOrders((prev) =>
            prev.some((o) => o.order_number === data.order.order_number)
              ? prev
              : [data.order, ...prev]
          );
          return;
        }
      }
    } catch {
      /* fallback to local cache */
    }
    const needle = clean.toUpperCase();
    const localPool = [...orders, ...getCachedOrders(user?.id)];
    const matched = localPool.find(
      (o) =>
        String(o.order_number || "").toUpperCase() === needle ||
        String(o.awb_number || "").toUpperCase() === needle
    );
    if (matched) {
      setTrackedOrder(matched);
      return;
    }
    setTrackedOrder(null);
    setTrackErr("No shipment found with that Order ID or MitraKart AWB number.");
  }

  async function updateCustomerAction(orderNumber: string, action: "CANCELLED" | "RETURN_REQUESTED") {
    const res = await fetch(`/api/orders/${orderNumber}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        delivery_status: action,
        reason: action === "CANCELLED" ? "Customer requested cancellation" : "Size/Expectation mismatch",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Action unavailable");
      return;
    }
    showToast(action === "CANCELLED" ? "Order cancelled & refund triggered" : "Return pickup scheduled");
    await loadOrders();
    if (trackedOrder?.order_number === orderNumber) {
      lookupOrder(orderNumber);
    }
  }

  const renderTrackingCard = (ord: OrderRecord) => {
    const stepIdx = DELIVERY_STEPS.findIndex((s) => s.key === ord.delivery_status);
    const isCancelled = ord.delivery_status === "CANCELLED";
    const isReturn = ord.delivery_status.startsWith("RETURN");

    return (
      <div key={ord.id} className="bg-white rounded-2xl border border-[#E7E2DA] overflow-hidden shadow-xs">
        {/* Top Bar */}
        <div className="px-5 py-3.5 bg-[#FAF8F5] border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4">
            <div>
              <span className="text-gray-500">Order ID:</span>{" "}
              <strong className="text-gray-900">{ord.order_number}</strong>
            </div>
            <div>
              <span className="text-gray-500">MitraKart AWB:</span>{" "}
              <strong className="text-[#0B1120] font-mono">{ord.awb_number}</strong>
            </div>
            <div>
              <span className="text-gray-500">Payment:</span>{" "}
              <span className="font-bold text-gray-800">
                {ord.payment_method} ({ord.payment_status})
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setInvoiceOrder(ord)}
              className="px-2.5 py-1 rounded border border-gray-300 bg-white hover:bg-gray-50 font-semibold text-gray-700 inline-flex items-center gap-1 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[#0B1120]" /> Tax Invoice
            </button>
            <button
              type="button"
              onClick={() => openNotificationsModal(ord)}
              className="px-2.5 py-1 rounded border border-[#0B1120]/30 bg-emerald-50/70 hover:bg-emerald-100 font-semibold text-[#0B1120] inline-flex items-center gap-1 cursor-pointer"
            >
              <Mail className="w-3.5 h-3.5" /> Mail &amp; SMS Alerts
            </button>
            <span
              className={`px-2.5 py-1 rounded-full font-bold text-[11px] ${
                ord.delivery_status === "DELIVERED"
                  ? "bg-emerald-100 text-[#0F766E]"
                  : isCancelled
                  ? "bg-rose-100 text-rose-700"
                  : isReturn
                  ? "bg-amber-100 text-amber-800"
                  : "bg-[#0B1120] text-white"
              }`}
            >
              {ord.delivery_status.replace(/_/g, " ")}
            </span>
          </div>
        </div>

        {/* Items & Summary */}
        <div className="p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-3 flex-1">
              {ord.items.map((it) => (
                <div key={it.id} className="flex items-center gap-3.5">
                  <Link href={`/product/${it.product_slug}`} className="w-16 h-16 border border-gray-100 rounded p-1 shrink-0">
                    <img src={it.image} alt={it.title} className="w-full h-full object-contain" />
                  </Link>
                  <div className="text-xs space-y-0.5 min-w-0">
                    <Link href={`/product/${it.product_slug}`} className="font-semibold text-sm text-gray-900 hover:text-[#0B1120] block truncate">
                      {it.title}
                    </Link>
                    <div className="text-gray-500">
                      {it.variant} • Qty: {it.quantity} • Seller: {it.seller_name}
                    </div>
                    <div className="font-bold text-gray-950">{formatINR(it.unit_price * it.quantity)}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="md:w-72 p-3.5 rounded bg-[#FAFBFB] border border-gray-200 text-xs space-y-1.5">
              <div className="font-bold text-gray-900 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#0B1120]" /> Delivery Address
              </div>
              <div className="text-gray-700">
                <strong>{ord.shipping_address.full_name}</strong> ({ord.shipping_address.phone})
                <br />
                {ord.shipping_address.address_line}, {ord.shipping_address.city} -{" "}
                <strong>{ord.shipping_address.pincode}</strong>
              </div>
              <div className="pt-1 border-t border-gray-200 flex justify-between font-bold text-sm text-gray-950">
                <span>Order Total</span>
                <span>{formatINR(ord.total_amount)}</span>
              </div>
            </div>
          </div>

          {/* Open-Box Delivery OTP Box (Live when Out for Delivery or Delivered) */}
          {ord.is_open_box === 1 && !isCancelled && (
            <div
              className={`p-4 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                ord.obd_verified
                  ? "bg-emerald-50 border-emerald-200"
                  : "bg-amber-50 border-amber-300"
              }`}
            >
              <div className="flex items-start gap-3">
                <PackageCheck
                  className={`w-6 h-6 shrink-0 mt-0.5 ${
                    ord.obd_verified ? "text-[#0F766E]" : "text-[#C59B49]"
                  }`}
                />
                <div className="text-xs">
                  <div className="font-bold text-gray-900 text-sm">
                    {ord.obd_verified
                      ? "Doorstep Delivery Verified & Completed"
                      : "Doorstep Delivery OTP Protection Active"}
                  </div>
                  <p className="text-gray-700 mt-0.5">
                    {ord.obd_verified
                      ? ord.obd_notes || "Product delivered and customer OTP verified."
                      : "Share this 4-digit delivery OTP with the MitraKart agent at your doorstep."}
                  </p>
                  {ord.assigned_agent_name && (
                    <div className="mt-1 font-semibold text-[#0B1120] flex items-center gap-2">
                      <Phone className="w-3.5 h-3.5" /> Wishmaster: {ord.assigned_agent_name} (
                      {ord.assigned_agent_phone})
                    </div>
                  )}
                </div>
              </div>
              {!ord.obd_verified && ord.obd_otp && (
                <div className="bg-white border-2 border-[#0B1120] rounded px-4 py-2 text-center shrink-0">
                  <div className="text-[10px] font-bold uppercase text-gray-500">Your OBD OTP</div>
                  <div className="text-xl font-extrabold tracking-[0.25em] text-[#0B1120]">
                    {ord.obd_otp}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Ekart-Style 8-Stage Progress Stepper */}
          {!isCancelled && !isReturn && (
            <div className="pt-2">
              <div className="text-xs font-bold text-gray-700 mb-3 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-[#0B1120]" /> Live MitraKart Shipment Journey •{" "}
                  <span className="text-[#0F766E]">{ord.current_hub}</span>
                </span>
                <span className="text-gray-500">ETA: {ord.estimated_delivery}</span>
              </div>

              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2">
                {DELIVERY_STEPS.map((st, idx) => {
                  const done = stepIdx >= idx;
                  const current = stepIdx === idx;
                  return (
                    <div key={st.key} className="flex flex-col items-center text-center">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold border-2 transition-all ${
                          done
                            ? "bg-[#0F766E] border-[#0F766E] text-white"
                            : "bg-white border-gray-300 text-gray-400"
                        } ${current ? "ring-4 ring-emerald-200" : ""}`}
                      >
                        {done ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                      </div>
                      <span
                        className={`mt-1.5 text-[10.5px] leading-tight ${
                          done ? "font-bold text-gray-900" : "text-gray-400"
                        }`}
                      >
                        {st.short}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Chronological Hub Scan Log */}
          <div className="border-t border-gray-100 pt-4">
            <div className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2.5 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#0B1120]" /> Detailed Hub &amp; Courier Scan Log
            </div>
            <div className="space-y-2.5 pl-3 border-l-2 border-emerald-200">
              {ord.events.map((ev) => (
                <div key={ev.id} className="relative pl-3 text-xs">
                  <span className="absolute -left-[19px] top-1 w-2.5 h-2.5 rounded-full bg-[#0B1120] ring-2 ring-white" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-gray-900">{ev.title}</span>
                    <span className="text-[11px] text-gray-500">{formatDateTimeIST(ev.created_at)}</span>
                  </div>
                  <div className="text-gray-600">{ev.description}</div>
                  <div className="text-[11px] text-[#0F766E] font-medium">
                    {ev.hub_location} • {ev.actor_name}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Customer Action Controls */}
          {user && (
            <div className="pt-2 border-t border-gray-100 flex flex-wrap gap-3 justify-end">
              {["ORDER_PLACED", "CONFIRMED", "PACKED"].includes(ord.delivery_status) && (
                <button
                  type="button"
                  onClick={() => updateCustomerAction(ord.order_number, "CANCELLED")}
                  className="px-4 py-1.5 rounded border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <XCircle className="w-3.5 h-3.5" /> Cancel Order
                </button>
              )}
              {ord.delivery_status === "DELIVERED" && (
                <button
                  type="button"
                  onClick={() => updateCustomerAction(ord.order_number, "RETURN_REQUESTED")}
                  className="px-4 py-1.5 rounded border border-amber-400 text-amber-800 hover:bg-amber-50 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Request Return / Replacement
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-[1200px] mx-auto px-2 sm:px-4 py-4 space-y-4">
      {/* Ekart-Style Public Tracking Lookup Bar */}
      <div className="bg-gradient-to-r from-[#0B1120] to-[#1E293B] text-white rounded-md p-5 sm:p-6 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#E7C677]">
              MitraKart Logistics Tracking Portal
            </div>
            <h1 className="text-xl font-extrabold mt-0.5 flex items-center gap-2">
              <Package className="w-5 h-5 text-[#E7C677]" /> Track Any Order or AWB Shipment
            </h1>
            <p className="text-xs text-emerald-100 mt-1">
              Try sample AWB <code className="bg-white/15 px-1.5 py-0.5 rounded">MKPC00849201</code> or{" "}
              <code className="bg-white/15 px-1.5 py-0.5 rounded">SM202612190101</code>
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              lookupOrder(trackQuery);
            }}
            className="flex gap-2 w-full md:w-[420px]"
          >
            <input
              type="text"
              value={trackQuery}
              onChange={(e) => setTrackQuery(e.target.value)}
              placeholder="Enter Order ID (SM...) or AWB (MKPC...)"
              className="flex-1 bg-white text-gray-900 rounded px-3.5 py-2 text-xs font-medium outline-none"
            />
            <button
              type="submit"
              className="px-5 py-2 rounded bg-[#C59B49] hover:bg-[#B0883A] text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" /> Track
            </button>
          </form>
        </div>
      </div>

      {trackErr && (
        <div className="p-3.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
          {trackErr}
        </div>
      )}

      {trackedOrder && (
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0B1120]">
            Tracked Shipment Result
          </div>
          {renderTrackingCard(trackedOrder)}
        </div>
      )}

      {/* User's Order History */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-gray-900">My Orders &amp; Live Deliveries</h2>
          <Link href="/delivery" className="text-xs font-bold text-[#0B1120] hover:underline">
            Open Delivery Agent Portal →
          </Link>
        </div>

        {!user ? (
          <div className="bg-white rounded-md border border-[#E7E2DA] p-10 text-center space-y-3">
            <ShieldCheck className="w-10 h-10 text-[#0B1120] mx-auto" />
            <div className="font-bold text-gray-900">Sign in to view all your orders &amp; OBD OTPs</div>
            <button
              onClick={() => setAuthModalOpen(true)}
              className="px-6 py-2.5 rounded bg-[#0B1120] text-white text-xs font-bold cursor-pointer"
            >
              Login to My Orders
            </button>
          </div>
        ) : loading ? (
          <div className="p-8 text-center text-sm text-gray-500">Loading your orders...</div>
        ) : orders.length === 0 ? (
          <div className="bg-white rounded-md border border-[#E7E2DA] p-10 text-center space-y-3">
            <div className="font-bold text-gray-800">You haven&apos;t placed any orders yet</div>
            <Link href="/" className="inline-block px-6 py-2 rounded bg-[#0B1120] text-white text-xs font-bold">
              Start Shopping
            </Link>
          </div>
        ) : (
          <div className="space-y-4">{orders.map(renderTrackingCard)}</div>
        )}
      </div>

      {/* Printable GST Tax Invoice Modal */}
      {invoiceOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-md shadow-2xl max-w-2xl w-full p-6 space-y-4 text-xs">
            <div className="flex justify-between items-start border-b border-gray-200 pb-3">
              <div>
                <div className="text-lg font-extrabold text-[#0B1120]">ShopMitra Tax Invoice</div>
                <div className="text-gray-500">GSTIN: 29AABCS1429B1Z5 • Bengaluru, India</div>
              </div>
              <button
                onClick={() => setInvoiceOrder(null)}
                className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="font-bold text-gray-600">Billed / Shipped To:</div>
                <div className="font-bold text-gray-900 mt-0.5">{invoiceOrder.shipping_address.full_name}</div>
                <div>{invoiceOrder.shipping_address.address_line}</div>
                <div>
                  {invoiceOrder.shipping_address.city}, {invoiceOrder.shipping_address.state} -{" "}
                  {invoiceOrder.shipping_address.pincode}
                </div>
              </div>
              <div className="text-right">
                <div>Invoice No: <strong>INV-{invoiceOrder.order_number}</strong></div>
                <div>AWB: <strong>{invoiceOrder.awb_number}</strong></div>
                <div>Date: {formatDateTimeIST(invoiceOrder.created_at)}</div>
                <div>Payment: {invoiceOrder.payment_method} ({invoiceOrder.payment_status})</div>
              </div>
            </div>
            <table className="w-full border border-gray-200">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="p-2 text-left">Item</th>
                  <th className="p-2 text-center">Qty</th>
                  <th className="p-2 text-right">Taxable Value (18% incl.)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invoiceOrder.items.map((it) => (
                  <tr key={it.id}>
                    <td className="p-2">{it.title} ({it.variant})</td>
                    <td className="p-2 text-center">{it.quantity}</td>
                    <td className="p-2 text-right">{formatINR(it.unit_price * it.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-between font-extrabold text-sm pt-2 border-t border-gray-200">
              <span>Grand Total (INR)</span>
              <span>{formatINR(invoiceOrder.total_amount)}</span>
            </div>
          </div>
        </div>
      )}

      {/* Email & SMS Notification Dispatches Modal */}
      {notifModalOrder && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-md shadow-2xl max-w-2xl w-full p-6 space-y-4 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-gray-200 pb-3">
              <div>
                <div className="text-base font-extrabold text-[#0B1120] flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#C59B49]" /> Order Email &amp; Mobile Alerts — #{notifModalOrder.order_number}
                </div>
                <div className="text-gray-500 mt-0.5">
                  Dispatched order details, AWB ({notifModalOrder.awb_number}) &amp; customer delivery alerts
                </div>
              </div>
              <button
                type="button"
                onClick={() => setNotifModalOrder(null)}
                className="px-3 py-1 rounded bg-gray-100 hover:bg-gray-200 font-bold cursor-pointer"
              >
                Close
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!resendTarget.trim()) return;
                setSendingAlert(true);
                try {
                  const isEmail = resendTarget.includes("@");
                  const res = await fetch("/api/notifications", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      orderNumber: notifModalOrder.order_number,
                      ...(isEmail ? { email: resendTarget.trim() } : { phone: resendTarget.trim() }),
                    }),
                  });
                  const d = await res.json();
                  if (res.ok && Array.isArray(d.notifications)) {
                    setNotifLogs((prev) => [...d.notifications, ...prev]);
                    showToast("Order details sent to your Email / Mobile!");
                  } else {
                    showToast(d.error || "Failed to send notification");
                  }
                } finally {
                  setSendingAlert(false);
                }
              }}
              className="flex gap-2 bg-[#FAF8F5] p-3 rounded border border-[#E7E2DA]"
            >
              <input
                type="text"
                value={resendTarget}
                onChange={(e) => setResendTarget(e.target.value)}
                placeholder="Enter Email or 10-Digit Mobile to send receipt..."
                className="flex-1 border border-gray-300 rounded px-3 py-1.5 bg-white outline-none focus:border-[#0B1120]"
              />
              <button
                type="submit"
                disabled={sendingAlert}
                className="px-4 py-1.5 rounded bg-[#0B1120] text-white font-bold cursor-pointer disabled:opacity-60"
              >
                {sendingAlert ? "Sending..." : "Send / Resend Alert"}
              </button>
            </form>

            {notifLoading ? (
              <div className="p-6 text-center text-gray-500">Loading dispatched notifications...</div>
            ) : notifLogs.length === 0 ? (
              <div className="p-6 text-center text-gray-500 bg-gray-50 rounded border border-gray-200">
                No alerts logged yet for this order. Use the box above to dispatch an Email or SMS receipt now.
              </div>
            ) : (
              <div className="space-y-3">
                {notifLogs.map((nf) => (
                  <div key={nf.id} className="border border-gray-200 rounded p-3.5 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div>
                        <span className="px-2 py-0.5 rounded bg-[#0B1120] text-white font-bold text-[10px] mr-2">
                          {nf.channel}
                        </span>
                        <span className="font-mono font-bold text-gray-900">{nf.recipient}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                          nf.status === "SENT"
                            ? "bg-emerald-100 text-[#0F766E]"
                            : nf.status === "FAILED"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {nf.status} ({nf.provider})
                      </span>
                    </div>
                    {nf.subject && <div className="font-bold text-gray-800">{nf.subject}</div>}
                    <pre className="whitespace-pre-wrap font-mono text-[11px] bg-gray-50 p-2.5 rounded border border-gray-100 text-gray-700">
                      {nf.body_text}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="p-10 text-center text-sm">Loading Orders...</div>}>
      <OrdersContent />
    </Suspense>
  );
}
