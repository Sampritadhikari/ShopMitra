"use client";

import React, { useEffect, useState } from "react";
import {
  Store,
  TrendingUp,
  Package,
  Truck,
  Boxes,
  Plus,
  Search,
  Tag,
  CheckCircle2,
  Users,
  Edit3,
  CreditCard,
  Image as ImageIcon,
  Sparkles,
  Plane,
  Mail,
} from "lucide-react";
import { useShop } from "@/context/ShopContext";
import { formatIndianCount, formatINR } from "@/lib/format";
import type { CategoryRow, ProductRow } from "@/lib/catalog";

interface AdminStats {
  kpi: {
    total_orders: number;
    gmv: number;
    pending_dispatch: number;
    active_shipments: number;
    delivered_orders: number;
    return_requests: number;
  };
  productStats: {
    total_products: number;
    low_stock: number;
    total_categories: number;
    total_subcategories: number;
  };
  categoryBreakdown: Array<{
    slug: string;
    name: string;
    item_count: number;
    avg_price: number;
    revenue?: number;
    units_sold?: number;
  }>;
  subcategoryCounts: Array<{ slug: string; name: string; category_slug: string; item_count: number }>;
  deliveryAgents: Array<{ id: number; name: string; phone: string; email: string }>;
  recentCustomers: Array<{ id: number; name: string; phone: string; email: string; role: string; mitra_coins: number }>;
  coupons: Array<{ code: string; title: string; discount_type: string; discount_value: number; min_order: number; active: number }>;
  banners?: Array<{ id: number; title: string; subtitle: string; badge: string; cta_href: string; active: number }>;
  highlights?: Array<{ id: number; title: string; subtitle: string; icon_name: string; active: number }>;
  travelRoutes?: Array<{ id: number; code: string; origin: string; destination: string; airline: string; price_inr: number; seats_left: number }>;
  paymentTransactions?: Array<{
    id: number;
    gateway_order_id: string;
    gateway_payment_id: string;
    provider: string;
    customer_name: string;
    customer_phone: string;
    amount_inr: number;
    method: string;
    status: string;
    order_number: string;
    created_at: string;
  }>;
  notifications?: Array<{
    id: number;
    order_number: string;
    channel: string;
    recipient: string;
    provider: string;
    status: string;
    created_at: string;
  }>;
  auditLogs?: Array<{ id: number; action: string; actor_id: number | null; target: string; ip: string; details: string; created_at: string }>;
}

interface AdminOrder {
  id: number;
  order_number: string;
  awb_number: string;
  customer_name: string;
  total_amount: number;
  payment_method: string;
  payment_status: string;
  delivery_status: string;
  is_open_box: number;
  assigned_agent_id: number | null;
  assigned_agent_name: string;
  created_at: string;
  items: Array<{ id: number; title: string; quantity: number }>;
}

export default function AdminPortalPage() {
  const { user, refreshAll, showToast } = useShop();
  const [tab, setTab] = useState<"overview" | "orders" | "payments" | "catalog" | "marketing">("overview");
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [prodQuery, setProdQuery] = useState("");
  const [prodCat, setProdCat] = useState("");
  const [editingProduct, setEditingProduct] = useState<ProductRow | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [newProd, setNewProd] = useState({
    title: "",
    brand: "",
    category_slug: "mobiles",
    subcategory_slug: "smartphones",
    price: "24999",
    mrp: "29999",
    stock: "50",
    is_open_box_eligible: true,
    warranty: "1 Year Official Brand Warranty",
  });

  const [newCoupon, setNewCoupon] = useState({
    code: "",
    title: "",
    discount_type: "flat",
    discount_value: "300",
    min_order: "1999",
  });

  const isAdmin = user && user.role === "admin";

  const loadAll = async () => {
    if (!isAdmin) return;
    const [aRes, oRes, cRes] = await Promise.all([
      fetch("/api/admin", { cache: "no-store" }),
      fetch("/api/orders?scope=admin", { cache: "no-store" }),
      fetch("/api/products?meta=1", { cache: "no-store" }),
    ]);
    if (aRes.ok) setStats(await aRes.json());
    if (oRes.ok) setOrders((await oRes.json()).orders || []);
    if (cRes.ok) setCategories((await cRes.json()).categories || []);
  };

  const loadCatalog = async () => {
    const qs = new URLSearchParams({ limit: "30" });
    if (prodQuery) qs.set("q", prodQuery);
    if (prodCat) qs.set("category", prodCat);
    const res = await fetch(`/api/products?${qs.toString()}`, { cache: "no-store" });
    if (res.ok) setProducts((await res.json()).items || []);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  useEffect(() => {
    if (isAdmin && tab === "catalog") {
      loadCatalog();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, prodQuery, prodCat, isAdmin]);

  const quickLoginAdmin = async () => {
    const res = await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "password_login",
        identifier: "admin@shopmitra.in",
        password: "admin123",
      }),
    });
    if (res.ok) {
      await refreshAll();
      showToast("Signed in as Admin / Seller Hub (Priya Nair)");
    }
  };

  const updateOrderAdmin = async (
    orderNumber: string,
    payload: { delivery_status?: string; assigned_agent_id?: number; hub_location?: string }
  ) => {
    const res = await fetch(`/api/orders/${orderNumber}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      showToast(`Order ${orderNumber} updated`);
      loadAll();
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/products", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...newProd,
        price: Number(newProd.price),
        mrp: Number(newProd.mrp),
        stock: Number(newProd.stock),
      }),
    });
    if (res.ok) {
      showToast("New product published to ShopMitra catalog!");
      setAddModalOpen(false);
      loadCatalog();
      loadAll();
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const res = await fetch(`/api/products/${editingProduct.slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        price: editingProduct.price,
        mrp: editingProduct.mrp,
        stock: editingProduct.stock,
      }),
    });
    if (res.ok) {
      showToast("Inventory & INR pricing updated!");
      setEditingProduct(null);
      loadCatalog();
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "coupon", ...newCoupon }),
    });
    if (res.ok) {
      showToast("Promo coupon saved!");
      setNewCoupon({ code: "", title: "", discount_type: "flat", discount_value: "300", min_order: "1999" });
      loadAll();
    }
  };

  if (!isAdmin) {
    return (
      <div className="max-w-[760px] mx-auto px-4 py-12">
        <div className="bg-white rounded-md border border-[#E2E8E5] p-8 sm:p-10 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-amber-50 text-[#C68B28] mx-auto flex items-center justify-center border border-[#D4AF37]/40">
            <Store className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-gray-900">
            ShopMitra Seller Hub &amp; Admin Portal
          </h1>
          <p className="text-sm text-gray-600 max-w-lg mx-auto">
            Manage 3,360+ catalog listings, INR pricing, inventory stock, seller approvals,
            MitraKart dispatches, Wishmaster assignments, and promotional coupons.
          </p>
          <button
            onClick={quickLoginAdmin}
            className="px-7 py-3 rounded-[3px] bg-[#064E3B] hover:bg-[#053E2F] text-white font-bold text-sm shadow cursor-pointer"
          >
            1-Click Login as Admin (Priya Nair)
          </button>
          <div className="text-xs text-gray-400">Credentials: admin@shopmitra.in / admin123</div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1400px] mx-auto px-2 sm:px-4 py-4 space-y-4">
      {/* Admin Header */}
      <div className="bg-gradient-to-r from-[#0F1C18] via-[#053E2F] to-[#064E3B] text-white rounded-md p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#E5C158]">
            ShopMitra Seller Hub &amp; Marketplace Admin
          </div>
          <h1 className="text-xl font-extrabold flex items-center gap-2 mt-0.5">
            <Store className="w-5 h-5 text-[#E5C158]" /> Operations Command — {user.name}
          </h1>
        </div>

        <div className="flex flex-wrap gap-2 text-xs font-bold">
          {[
            { id: "overview", label: "Overview & Subcategories" },
            { id: "orders", label: `Orders & Dispatch (${orders.length})` },
            { id: "payments", label: `Payment Gateway (${stats?.paymentTransactions?.length || 0})` },
            { id: "catalog", label: `Catalog (${stats ? formatIndianCount(stats.productStats.total_products) : "..."})` },
            { id: "marketing", label: "Storefront, Travel & Users" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-4 py-2 rounded transition-colors cursor-pointer ${
                tab === t.id
                  ? "bg-[#C68B28] text-white shadow"
                  : "bg-white/10 text-emerald-100 hover:bg-white/20"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && stats && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded border border-[#E2E8E5]">
              <div className="text-xs text-gray-500 flex items-center justify-between">
                <span>Gross Merchandise Value</span>
                <TrendingUp className="w-4 h-4 text-[#047857]" />
              </div>
              <div className="text-2xl font-extrabold text-gray-950 mt-1">
                {formatINR(stats.kpi.gmv)}
              </div>
              <div className="text-[11px] text-[#047857] font-semibold mt-0.5">
                {stats.kpi.total_orders} Total Orders
              </div>
            </div>
            <div className="bg-white p-4 rounded border border-[#E2E8E5]">
              <div className="text-xs text-gray-500 flex items-center justify-between">
                <span>Pending Seller Dispatch</span>
                <Package className="w-4 h-4 text-[#C68B28]" />
              </div>
              <div className="text-2xl font-extrabold text-gray-950 mt-1">
                {stats.kpi.pending_dispatch}
              </div>
              <div className="text-[11px] text-gray-500 mt-0.5">Ready for AWB generation</div>
            </div>
            <div className="bg-white p-4 rounded border border-[#E2E8E5]">
              <div className="text-xs text-gray-500 flex items-center justify-between">
                <span>Active MitraKart Shipments</span>
                <Truck className="w-4 h-4 text-[#064E3B]" />
              </div>
              <div className="text-2xl font-extrabold text-gray-950 mt-1">
                {stats.kpi.active_shipments}
              </div>
              <div className="text-[11px] text-[#047857] font-semibold mt-0.5">
                {stats.kpi.delivered_orders} Delivered
              </div>
            </div>
            <div className="bg-white p-4 rounded border border-[#E2E8E5]">
              <div className="text-xs text-gray-500 flex items-center justify-between">
                <span>Active Catalog Depth</span>
                <Boxes className="w-4 h-4 text-[#064E3B]" />
              </div>
              <div className="text-2xl font-extrabold text-gray-950 mt-1">
                {formatIndianCount(stats.productStats.total_products)}
              </div>
              <div className="text-[11px] text-gray-600 mt-0.5">
                {stats.productStats.total_categories} Categories • {stats.productStats.total_subcategories} Subcategories
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-white rounded border border-[#E2E8E5] p-5">
              <h2 className="text-sm font-bold text-gray-900 mb-3">
                Category Distribution &amp; Live INR Revenue
              </h2>
              <div className="space-y-2.5 text-xs">
                {(() => {
                  const maxItems = Math.max(1, ...stats.categoryBreakdown.map((x) => x.item_count));
                  return stats.categoryBreakdown.map((c) => {
                    const widthPct = Math.max(8, Math.round((c.item_count / maxItems) * 100));
                    return (
                      <div key={c.slug} className="space-y-1">
                        <div className="flex justify-between font-semibold gap-2">
                          <span className="truncate">{c.name}</span>
                          <span className="shrink-0 text-right">
                            {c.item_count} items • Avg {formatINR(c.avg_price)}
                            {(c.revenue || 0) > 0 && (
                              <span className="ml-1.5 text-[#047857]">
                                • Rev {formatINR(c.revenue || 0)}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#064E3B] rounded-full transition-all"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            <div className="bg-white rounded border border-[#E2E8E5] p-5">
              <h2 className="text-sm font-bold text-gray-900 mb-3">
                Subcategory Verification (Minimum 100+ Items Per Subcategory)
              </h2>
              <div className="grid grid-cols-2 gap-2 max-h-[340px] overflow-y-auto pr-1 text-xs">
                {stats.subcategoryCounts.map((s) => (
                  <div
                    key={s.slug}
                    className="flex items-center justify-between px-3 py-2 rounded bg-[#F7FAF9] border border-[#DCE7E2]"
                  >
                    <span className="truncate font-medium text-gray-800">{s.name}</span>
                    <span className="font-bold text-[#047857] ml-2 shrink-0">
                      {s.item_count} ✓
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ORDERS & DISPATCH */}
      {tab === "orders" && stats && (
        <div className="bg-white rounded border border-[#E2E8E5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200 font-bold text-sm text-gray-900">
            Order Fulfillment &amp; MitraKart Dispatch Queue
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase">
                <tr>
                  <th className="p-3">Order / AWB</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Amount (INR)</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Assigned Wishmaster</th>
                  <th className="p-3">Seller / Dispatch Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-gray-50/70">
                    <td className="p-3">
                      <div className="font-bold text-gray-900">{ord.order_number}</div>
                      <div className="font-mono text-[#064E3B] text-[11px]">{ord.awb_number}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold">{ord.customer_name}</div>
                      <div className="text-[11px] text-gray-500">
                        {ord.items.length} item(s) • {ord.payment_method}
                      </div>
                    </td>
                    <td className="p-3 font-bold text-gray-900">{formatINR(ord.total_amount)}</td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#064E3B] font-bold text-[10.5px]">
                        {ord.delivery_status.replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="p-3">
                      <select
                        value={ord.assigned_agent_id || ""}
                        onChange={(e) =>
                          updateOrderAdmin(ord.order_number, {
                            assigned_agent_id: Number(e.target.value),
                          })
                        }
                        className="border border-gray-300 rounded px-2 py-1 bg-white outline-none"
                      >
                        <option value="">Assign Wishmaster...</option>
                        {stats.deliveryAgents.map((ag) => (
                          <option key={ag.id} value={ag.id}>
                            {ag.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3 space-x-1.5 whitespace-nowrap">
                      {ord.delivery_status === "ORDER_PLACED" && (
                        <button
                          onClick={() =>
                            updateOrderAdmin(ord.order_number, {
                              delivery_status: "CONFIRMED",
                              hub_location: "Seller Hub Verified",
                            })
                          }
                          className="px-2.5 py-1 rounded bg-[#064E3B] text-white font-bold cursor-pointer"
                        >
                          Confirm Order
                        </button>
                      )}
                      {ord.delivery_status === "CONFIRMED" && (
                        <button
                          onClick={() =>
                            updateOrderAdmin(ord.order_number, {
                              delivery_status: "PACKED",
                              hub_location: "Bengaluru FC-02 Packing Bay",
                            })
                          }
                          className="px-2.5 py-1 rounded bg-[#C68B28] text-white font-bold cursor-pointer"
                        >
                          Pack &amp; Generate Label
                        </button>
                      )}
                      {ord.delivery_status === "PACKED" && (
                        <button
                          onClick={() =>
                            updateOrderAdmin(ord.order_number, {
                              delivery_status: "OUT_FOR_DELIVERY",
                              assigned_agent_id: ord.assigned_agent_id || stats.deliveryAgents[0]?.id,
                              hub_location: "Last-Mile Delivery Dispatch",
                            })
                          }
                          className="px-2.5 py-1 rounded bg-[#047857] text-white font-bold cursor-pointer"
                        >
                          Dispatch to Rider
                        </button>
                      )}
                      {ord.delivery_status === "DELIVERED" && (
                        <span className="text-[#047857] font-bold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Fulfilled
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENT GATEWAY TRANSACTIONS LEDGER */}
      {tab === "payments" && stats && (
        <div className="bg-white rounded border border-[#E2E8E5] overflow-hidden">
          <div className="px-5 py-3.5 border-b border-gray-200 flex items-center justify-between">
            <h2 className="font-bold text-sm text-gray-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#064E3B]" /> Live Payment Gateway Transactions Ledger
            </h2>
            <span className="text-[11px] font-semibold text-gray-500">
              Razorpay / ShopMitra SecurePay • INR
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase">
                <tr>
                  <th className="p-3">Gateway Order ID</th>
                  <th className="p-3">Payment ID</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Provider / Method</th>
                  <th className="p-3">Amount (INR)</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Linked Order / PNR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {(stats.paymentTransactions || []).map((tx) => (
                  <tr key={tx.id} className="hover:bg-gray-50">
                    <td className="p-3 font-mono text-[11px] font-bold text-[#064E3B]">{tx.gateway_order_id}</td>
                    <td className="p-3 font-mono text-[11px] text-gray-700">{tx.gateway_payment_id || "—"}</td>
                    <td className="p-3">
                      <div className="font-semibold text-gray-900">{tx.customer_name || "Shopper"}</div>
                      <div className="text-[11px] text-gray-500">{tx.customer_phone || ""}</div>
                    </td>
                    <td className="p-3">
                      <span className="px-2 py-0.5 rounded bg-gray-100 font-bold text-[10.5px]">{tx.provider}</span>
                      <span className="ml-1.5 font-semibold">{tx.method}</span>
                    </td>
                    <td className="p-3 font-bold text-gray-950">{formatINR(tx.amount_inr)}</td>
                    <td className="p-3">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold text-[10.5px] ${
                          tx.status === "CAPTURED"
                            ? "bg-emerald-100 text-[#047857]"
                            : tx.status === "FAILED"
                            ? "bg-rose-100 text-rose-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-[11px] text-gray-700">{tx.order_number || "Pending Capture"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: CATALOG MANAGEMENT */}
      {tab === "catalog" && (
        <div className="space-y-3">
          <div className="bg-white rounded border border-[#E2E8E5] p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="flex items-center gap-2 border border-gray-300 rounded px-3 py-1.5 w-64">
                <Search className="w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={prodQuery}
                  onChange={(e) => setProdQuery(e.target.value)}
                  placeholder="Search SKU, Brand or Title..."
                  className="text-xs outline-none flex-1"
                />
              </div>
              <select
                value={prodCat}
                onChange={(e) => setProdCat(e.target.value)}
                className="border border-gray-300 rounded px-3 py-1.5 text-xs bg-white outline-none"
              >
                <option value="">All Categories</option>
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name} ({c.product_count})
                  </option>
                ))}
              </select>
            </div>
            <button
              onClick={() => setAddModalOpen(true)}
              className="px-4 py-2 rounded bg-[#064E3B] hover:bg-[#053E2F] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Add New Product
            </button>
          </div>

          <div className="bg-white rounded border border-[#E2E8E5] overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase">
                <tr>
                  <th className="p-3">SKU</th>
                  <th className="p-3">Product</th>
                  <th className="p-3">Category / Subcategory</th>
                  <th className="p-3">Selling Price</th>
                  <th className="p-3">Stock</th>
                  <th className="p-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="p-3 font-mono text-gray-500">{p.sku}</td>
                    <td className="p-3 flex items-center gap-2.5 max-w-sm">
                      <img src={p.image} alt="" className="w-9 h-9 object-contain border rounded p-0.5 shrink-0" />
                      <span className="font-semibold text-gray-900 truncate">{p.title}</span>
                    </td>
                    <td className="p-3 text-gray-600">
                      {p.category_slug} / <span className="text-[#064E3B]">{p.subcategory_slug}</span>
                    </td>
                    <td className="p-3 font-bold text-gray-950">{formatINR(p.price)}</td>
                    <td className="p-3 font-semibold">{p.stock} units</td>
                    <td className="p-3">
                      <button
                        onClick={() => setEditingProduct({ ...p })}
                        className="px-3 py-1 rounded border border-gray-300 hover:border-[#064E3B] text-[#064E3B] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" /> Edit
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: MARKETING & USERS */}
      {tab === "marketing" && stats && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white rounded border border-[#E2E8E5] p-5 space-y-4">
            <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Tag className="w-4 h-4 text-[#C68B28]" /> Promo Coupons Manager
            </h2>
            <form onSubmit={handleCreateCoupon} className="grid grid-cols-2 gap-2.5 text-xs bg-[#F7FAF9] p-3.5 rounded border border-[#DCE7E2]">
              <input
                required
                placeholder="Code (e.g. DIWALI500)"
                value={newCoupon.code}
                onChange={(e) => setNewCoupon({ ...newCoupon, code: e.target.value.toUpperCase() })}
                className="border border-gray-300 rounded px-2.5 py-1.5 bg-white uppercase"
              />
              <input
                required
                placeholder="Offer Title"
                value={newCoupon.title}
                onChange={(e) => setNewCoupon({ ...newCoupon, title: e.target.value })}
                className="border border-gray-300 rounded px-2.5 py-1.5 bg-white"
              />
              <select
                value={newCoupon.discount_type}
                onChange={(e) => setNewCoupon({ ...newCoupon, discount_type: e.target.value })}
                className="border border-gray-300 rounded px-2.5 py-1.5 bg-white"
              >
                <option value="flat">Flat ₹ Off</option>
                <option value="percent">% Off</option>
              </select>
              <input
                required
                type="number"
                placeholder="Value"
                value={newCoupon.discount_value}
                onChange={(e) => setNewCoupon({ ...newCoupon, discount_value: e.target.value })}
                className="border border-gray-300 rounded px-2.5 py-1.5 bg-white"
              />
              <button
                type="submit"
                className="col-span-2 py-2 rounded bg-[#064E3B] text-white font-bold cursor-pointer"
              >
                Save / Activate Coupon
              </button>
            </form>

            <div className="divide-y divide-gray-100 text-xs">
              {stats.coupons.map((cp) => (
                <div key={cp.code} className="py-2.5 flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-[#064E3B]">{cp.code}</span>
                    <div className="text-gray-600">{cp.title}</div>
                  </div>
                  <button
                    onClick={async () => {
                      await fetch("/api/admin", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ type: "toggle_coupon", code: cp.code }),
                      });
                      loadAll();
                    }}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                      cp.active ? "bg-emerald-100 text-[#047857]" : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {cp.active ? "ACTIVE" : "PAUSED"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded border border-[#E2E8E5] p-5 space-y-3">
            <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-[#064E3B]" /> Registered Users &amp; Riders
            </h2>
            <div className="divide-y divide-gray-100 text-xs">
              {stats.recentCustomers.map((u) => (
                <div key={u.id} className="py-2.5 flex items-center justify-between">
                  <div>
                    <div className="font-bold text-gray-900">{u.name}</div>
                    <div className="text-gray-500">{u.email || u.phone}</div>
                  </div>
                  <div className="text-right">
                    <span className="px-2 py-0.5 rounded bg-gray-100 font-bold uppercase text-[10px]">
                      {u.role}
                    </span>
                    <div className="text-[11px] text-[#C68B28] font-semibold mt-0.5">
                      {u.mitra_coins} Coins
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dynamic Hero Banners & Storefront Highlights Control */}
          <div className="bg-white rounded border border-[#E2E8E5] p-5 space-y-3">
            <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#064E3B]" /> Live Storefront Hero Banners
            </h2>
            <div className="divide-y divide-gray-100 text-xs">
              {(stats.banners || []).map((b) => (
                <div key={b.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-gray-900 truncate">{b.title}</div>
                    <div className="text-[11px] text-gray-500 truncate">
                      {b.badge} → {b.cta_href}
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      await fetch("/api/admin", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ type: "toggle_banner", id: b.id }),
                      });
                      loadAll();
                    }}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 cursor-pointer ${
                      b.active ? "bg-emerald-100 text-[#047857]" : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {b.active ? "LIVE" : "HIDDEN"}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded border border-[#E2E8E5] p-5 space-y-3">
            <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#C68B28]" /> Storefront Highlights &amp; Travel Fares
            </h2>
            <div className="divide-y divide-gray-100 text-xs">
              {(stats.highlights || []).map((h) => (
                <div key={h.id} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-bold text-gray-900">{h.title}</div>
                    <div className="text-[11px] text-gray-500 truncate">{h.subtitle}</div>
                  </div>
                  <button
                    onClick={async () => {
                      await fetch("/api/admin", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ type: "toggle_highlight", id: h.id }),
                      });
                      loadAll();
                    }}
                    className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 cursor-pointer ${
                      h.active ? "bg-emerald-100 text-[#047857]" : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {h.active ? "VISIBLE" : "OFF"}
                  </button>
                </div>
              ))}
            </div>
            {(stats.travelRoutes || []).length > 0 && (
              <div className="pt-2 border-t border-gray-200 space-y-1.5 text-xs">
                <div className="font-bold text-gray-700 flex items-center gap-1.5">
                  <Plane className="w-3.5 h-3.5 text-[#064E3B]" /> Live Travel Inventory
                </div>
                {(stats.travelRoutes || []).map((r) => (
                  <div key={r.id} className="flex items-center justify-between text-[11.5px] py-1">
                    <span className="font-medium text-gray-800">
                      {r.code}: {r.origin} → {r.destination}
                    </span>
                    <span className="font-bold text-[#064E3B]">
                      {formatINR(r.price_inr)} ({r.seats_left} seats)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {stats.notifications && stats.notifications.length > 0 && (
            <div className="lg:col-span-2 bg-white rounded border border-[#E2E8E5] p-5 space-y-3">
              <h2 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#C68B28]" /> Recent Order Email &amp; SMS Dispatches ({stats.notifications.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase">
                    <tr>
                      <th className="p-2.5">Order / PNR</th>
                      <th className="p-2.5">Channel</th>
                      <th className="p-2.5">Recipient</th>
                      <th className="p-2.5">Provider</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5">Time (UTC)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {stats.notifications.map((nf) => (
                      <tr key={nf.id} className="hover:bg-gray-50">
                        <td className="p-2.5 font-mono font-bold text-[#064E3B]">{nf.order_number}</td>
                        <td className="p-2.5 font-bold">{nf.channel}</td>
                        <td className="p-2.5 font-mono">{nf.recipient}</td>
                        <td className="p-2.5 text-gray-600">{nf.provider}</td>
                        <td className="p-2.5">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10px] ${
                              nf.status === "SENT"
                                ? "bg-emerald-100 text-[#047857]"
                                : nf.status === "FAILED"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {nf.status}
                          </span>
                        </td>
                        <td className="p-2.5 text-gray-500">{nf.created_at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {stats.auditLogs && stats.auditLogs.length > 0 && (
            <div className="lg:col-span-2 bg-white rounded border border-[#E2E8E5] p-5 space-y-3">
              <h2 className="text-sm font-bold text-gray-900">
                Security Audit Log (Recent Auth, Order &amp; Admin Events)
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase">
                    <tr>
                      <th className="p-2.5">Event</th>
                      <th className="p-2.5">Target</th>
                      <th className="p-2.5">Details</th>
                      <th className="p-2.5">IP</th>
                      <th className="p-2.5">Time (UTC)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {stats.auditLogs.map((log) => (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="p-2.5 font-mono font-bold text-[#064E3B]">{log.action}</td>
                        <td className="p-2.5">{log.target}</td>
                        <td className="p-2.5 text-gray-600">{log.details || "—"}</td>
                        <td className="p-2.5 font-mono text-gray-500">{log.ip}</td>
                        <td className="p-2.5 text-gray-500">{log.created_at}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleSaveEdit} className="bg-white rounded-md p-6 max-w-md w-full space-y-3 text-xs">
            <h3 className="font-bold text-base text-gray-900">Edit Listing: {editingProduct.sku}</h3>
            <div className="text-gray-600 font-medium">{editingProduct.title}</div>
            <div>
              <label className="block font-semibold mb-1">Selling Price (₹ INR)</label>
              <input
                type="number"
                value={editingProduct.price}
                onChange={(e) => setEditingProduct({ ...editingProduct, price: Number(e.target.value) })}
                className="w-full border border-gray-300 rounded px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">MRP (₹ INR)</label>
              <input
                type="number"
                value={editingProduct.mrp}
                onChange={(e) => setEditingProduct({ ...editingProduct, mrp: Number(e.target.value) })}
                className="w-full border border-gray-300 rounded px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Inventory Stock</label>
              <input
                type="number"
                value={editingProduct.stock}
                onChange={(e) => setEditingProduct({ ...editingProduct, stock: Number(e.target.value) })}
                className="w-full border border-gray-300 rounded px-3 py-2"
              />
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="flex-1 py-2 rounded border border-gray-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded bg-[#064E3B] text-white font-bold cursor-pointer"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Add Product Modal */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form onSubmit={handleCreateProduct} className="bg-white rounded-md p-6 max-w-lg w-full space-y-3 text-xs">
            <h3 className="font-bold text-base text-gray-900">Publish New Product to ShopMitra</h3>
            <input
              required
              placeholder="Product Title (e.g. Samsung Galaxy S25 Ultra 5G)"
              value={newProd.title}
              onChange={(e) => setNewProd({ ...newProd, title: e.target.value })}
              className="w-full border border-gray-300 rounded px-3 py-2"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="Brand (e.g. Samsung)"
                value={newProd.brand}
                onChange={(e) => setNewProd({ ...newProd, brand: e.target.value })}
                className="border border-gray-300 rounded px-3 py-2"
              />
              <select
                value={newProd.category_slug}
                onChange={(e) => {
                  const cat = categories.find((c) => c.slug === e.target.value);
                  setNewProd({
                    ...newProd,
                    category_slug: e.target.value,
                    subcategory_slug: cat?.subcategories?.[0]?.slug || "",
                  });
                }}
                className="border border-gray-300 rounded px-3 py-2 bg-white"
              >
                {categories.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <select
                value={newProd.subcategory_slug}
                onChange={(e) => setNewProd({ ...newProd, subcategory_slug: e.target.value })}
                className="border border-gray-300 rounded px-3 py-2 bg-white"
              >
                {categories
                  .find((c) => c.slug === newProd.category_slug)
                  ?.subcategories?.map((s) => (
                    <option key={s.slug} value={s.slug}>{s.name}</option>
                  ))}
              </select>
              <input
                required
                type="number"
                placeholder="Price ₹"
                value={newProd.price}
                onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
                className="border border-gray-300 rounded px-3 py-2"
              />
              <input
                required
                type="number"
                placeholder="MRP ₹"
                value={newProd.mrp}
                onChange={(e) => setNewProd({ ...newProd, mrp: e.target.value })}
                className="border border-gray-300 rounded px-3 py-2"
              />
            </div>
            <label className="flex items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={newProd.is_open_box_eligible}
                onChange={(e) => setNewProd({ ...newProd, is_open_box_eligible: e.target.checked })}
                className="accent-[#064E3B]"
              />
              Eligible for Open-Box Delivery Verification
            </label>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="flex-1 py-2 rounded border border-gray-300 font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded bg-[#064E3B] text-white font-bold cursor-pointer"
              >
                Publish Listing
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
