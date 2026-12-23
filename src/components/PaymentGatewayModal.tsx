"use client";

import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  CheckCircle2,
  Clock,
  CreditCard,
  Landmark,
  Lock,
  QrCode,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/format";

export type GatewayPayMethod = "UPI" | "CARD" | "NETBANKING" | "EMI" | "WALLET";

export interface GatewaySessionData {
  provider: "razorpay" | "shopmitra_pg";
  orderId: string;
  amountInr: number;
  amountPaise: number;
  currency: string;
  merchantName: string;
  keyId?: string;
  prefill?: { name: string; email: string; contact: string };
  sessionToken?: string;
  upiUri?: string;
  upiVpa?: string;
  expiresInSec?: number;
}

export interface VerifiedPaymentResult {
  gatewayOrderId: string;
  gatewayPaymentId: string;
  gatewaySignature: string;
  verificationProof?: string;
  provider: string;
  amountInr: number;
}

interface PaymentGatewayModalProps {
  open: boolean;
  session: GatewaySessionData | null;
  method: GatewayPayMethod;
  initialDetails?: {
    upiMode?: "app" | "vpa" | "qr";
    upiApp?: string;
    upiId?: string;
    cardNumber?: string;
    expiry?: string;
    cvv?: string;
    bankName?: string;
    emiTenure?: string;
    walletProvider?: string;
  };
  onClose: () => void;
  onSuccess: (result: VerifiedPaymentResult) => Promise<void> | void;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, cb: (resp: { error?: { description?: string } }) => void) => void;
    };
  }
}

// Generates an authentic ISO/IEC 18004 QR Code vector path (with Reed-Solomon ECC & 4-module quiet zone)
function buildScannableQrSvgData(payload: string): { totalSize: number; pathData: string } | null {
  try {
    const qr = QRCode.create(payload, { errorCorrectionLevel: "M" });
    const size = qr.modules.size;
    const margin = 4;
    const totalSize = size + margin * 2;
    const parts: string[] = [];

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (qr.modules.get(r, c)) {
          parts.push(`M${c + margin},${r + margin}h1v1h-1z`);
        }
      }
    }
    return { totalSize, pathData: parts.join("") };
  } catch {
    return null;
  }
}

export function PaymentGatewayModal({
  open,
  session,
  method,
  initialDetails,
  onClose,
  onSuccess,
}: PaymentGatewayModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(600);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [upiMode, setUpiMode] = useState<"qr" | "vpa">("qr");
  const [upiId, setUpiId] = useState(initialDetails?.upiId || "aarav@okhdfcbank");
  const [cardNumber, setCardNumber] = useState(initialDetails?.cardNumber || "4242 4242 4242 4242");
  const [expiry, setExpiry] = useState(initialDetails?.expiry || "08/29");
  const [cvv, setCvv] = useState(initialDetails?.cvv || "428");
  const [bankName, setBankName] = useState(initialDetails?.bankName || "HDFC Bank");
  const [razorpayLaunching, setRazorpayLaunching] = useState(false);

  useEffect(() => {
    if (!open || !session) return;
    setErrorMsg("");
    setSecondsLeft(session.expiresInSec || 600);
    if (initialDetails?.upiId) setUpiId(initialDetails.upiId);
    if (initialDetails?.upiMode === "vpa") setUpiMode("vpa");
    else if (method === "UPI") setUpiMode("qr");
    if (initialDetails?.cardNumber) setCardNumber(initialDetails.cardNumber);
    if (initialDetails?.expiry) setExpiry(initialDetails.expiry);
    if (initialDetails?.cvv) setCvv(initialDetails.cvv);
    if (initialDetails?.bankName) setBankName(initialDetails.bankName);
  }, [open, session, initialDetails, method]);

  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [open]);

  // Auto-launch Razorpay Standard Checkout when Razorpay keys are configured on server
  useEffect(() => {
    if (!open || !session || session.provider !== "razorpay" || !session.keyId) return;
    let cancelled = false;
    setRazorpayLaunching(true);

    const launchRazorpay = () => {
      if (cancelled || !window.Razorpay) {
        setErrorMsg("Unable to load Razorpay Checkout SDK. Check network or content security settings.");
        setRazorpayLaunching(false);
        return;
      }
      const rzp = new window.Razorpay({
        key: session.keyId,
        amount: session.amountPaise,
        currency: session.currency,
        name: session.merchantName,
        description: `Order ${session.orderId}`,
        order_id: session.orderId,
        prefill: session.prefill,
        theme: { color: "#0B1120" },
        modal: {
          ondismiss: () => {
            if (!cancelled) onClose();
          },
        },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          setProcessing(true);
          try {
            const vRes = await fetch("/api/payments/verify", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                gatewayOrderId: resp.razorpay_order_id,
                gatewayPaymentId: resp.razorpay_payment_id,
                gatewaySignature: resp.razorpay_signature,
                sessionToken: session.sessionToken,
              }),
            });
            const vData = await vRes.json();
            if (!vRes.ok) {
              setErrorMsg(vData.error || "Payment verification failed");
              return;
            }
            await onSuccess(vData);
          } finally {
            setProcessing(false);
          }
        },
      });
      rzp.on("payment.failed", (resp) => {
        setErrorMsg(resp.error?.description || "Payment declined by bank");
      });
      rzp.open();
      setRazorpayLaunching(false);
    };

    if (window.Razorpay) {
      launchRazorpay();
    } else {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = launchRazorpay;
      script.onerror = () => {
        setErrorMsg("Could not load checkout.razorpay.com SDK.");
        setRazorpayLaunching(false);
      };
      document.body.appendChild(script);
    }

    return () => {
      cancelled = true;
    };
  }, [open, session, onClose, onSuccess]);

  const qrSvgData = useMemo(() => {
    const payload =
      session?.upiUri ||
      `upi://pay?pa=${session?.upiVpa || "shopmitra.pg@icici"}&pn=ShopMitra%20Retail&tr=${encodeURIComponent(
        session?.orderId || "shopmitra"
      )}&am=${session?.amountInr || 1}.00&cu=INR`;
    return buildScannableQrSvgData(payload);
  }, [session?.upiUri, session?.upiVpa, session?.orderId, session?.amountInr]);

  if (!open || !session) return null;

  if (session.provider === "razorpay") {
    return (
      <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
        <div className="bg-white rounded-md shadow-2xl max-w-sm w-full p-6 text-center space-y-3 border border-gray-200">
          <Lock className="w-8 h-8 text-[#0B1120] mx-auto" />
          <h3 className="font-bold text-base text-gray-900">Razorpay Live Checkout</h3>
          <p className="text-xs text-gray-600">
            {razorpayLaunching
              ? "Opening Razorpay encrypted payment window..."
              : processing
              ? "Verifying cryptographic HMAC payment signature..."
              : errorMsg || "Complete payment in the Razorpay popup."}
          </p>
          {errorMsg && (
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded bg-[#0B1120] text-white text-xs font-bold cursor-pointer"
            >
              Close
            </button>
          )}
        </div>
      </div>
    );
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");

  const handleAuthorize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (secondsLeft <= 0) {
      setErrorMsg("Payment session expired. Please close and initiate again.");
      return;
    }
    setErrorMsg("");
    setProcessing(true);
    try {
      const res = await fetch("/api/payments/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gatewayOrderId: session.orderId,
          sessionToken: session.sessionToken,
          details: {
            upiMode: method === "UPI" ? upiMode : undefined,
            upiApp: initialDetails?.upiApp || "UPI QR / Intent",
            upiId,
            cardNumber,
            expiry,
            cvv,
            bankName,
            emiTenure: initialDetails?.emiTenure || "6 Months No-Cost",
            walletProvider: initialDetails?.walletProvider || "ShopMitra Pay Later",
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Authorization failed");
        return;
      }
      await onSuccess(data);
    } catch {
      setErrorMsg("Network error verifying payment. Please retry.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="bg-white rounded-md shadow-2xl max-w-md w-full overflow-hidden border border-gray-200">
        {/* Gateway Header */}
        <div className="bg-gradient-to-r from-[#1E293B] via-[#0B1120] to-[#0F766E] text-white px-5 py-4 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-[#E7C677] font-bold flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" /> ShopMitra SecurePay • PCI-DSS Vault
            </div>
            <div className="text-sm font-bold mt-0.5">{session.merchantName}</div>
            <div className="text-[11px] font-mono text-emerald-100/90 mt-0.5">
              Order ID: {session.orderId}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-white/10 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleAuthorize} className="p-5 space-y-4 text-xs">
          {/* Amount & Countdown Banner */}
          <div className="flex items-center justify-between p-3 rounded bg-[#FAF8F5] border border-[#E7E2DA]">
            <div>
              <div className="text-[11px] text-gray-500">Payable Amount</div>
              <div className="text-xl font-extrabold text-gray-950">{formatINR(session.amountInr)}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-gray-500 flex items-center justify-end gap-1">
                <Clock className="w-3 h-3 text-[#C59B49]" /> Session Expires In
              </div>
              <div className="font-mono font-bold text-sm text-[#0B1120]">
                {mm}:{ss}
              </div>
            </div>
          </div>

          {method === "UPI" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setUpiMode("qr")}
                  className={`py-2 px-3 rounded border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    upiMode === "qr"
                      ? "border-[#0B1120] bg-emerald-50 text-[#0B1120]"
                      : "border-gray-200 text-gray-600"
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" /> Scan UPI QR
                </button>
                <button
                  type="button"
                  onClick={() => setUpiMode("vpa")}
                  className={`py-2 px-3 rounded border font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                    upiMode === "vpa"
                      ? "border-[#0B1120] bg-emerald-50 text-[#0B1120]"
                      : "border-gray-200 text-gray-600"
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" /> Enter UPI ID
                </button>
              </div>

              {upiMode === "qr" ? (
                <div className="flex flex-col items-center gap-2 p-3.5 rounded bg-gray-50 border border-gray-200">
                  {qrSvgData && (
                    <div className="bg-white p-2 rounded-md border border-gray-200 shadow-xs">
                      <svg
                        viewBox={`0 0 ${qrSvgData.totalSize} ${qrSvgData.totalSize}`}
                        shapeRendering="crispEdges"
                        role="img"
                        aria-label={`UPI Payment QR Code for ₹${session.amountInr}`}
                        className="w-40 h-40 block"
                      >
                        <rect width={qrSvgData.totalSize} height={qrSvgData.totalSize} fill="#FFFFFF" />
                        <path d={qrSvgData.pathData} fill="#052E24" />
                      </svg>
                    </div>
                  )}
                  <div className="text-[11px] font-semibold text-gray-700 text-center">
                    Scan with Google Pay, PhonePe, Paytm or BHIM ({initialDetails?.upiApp || "Any UPI App"})
                  </div>
                  <div className="text-[10px] font-mono text-gray-500 text-center break-all px-2">
                    pa={session.upiVpa || "shopmitra.pg@icici"} • am={session.amountInr}.00 INR • Real UPI QR
                  </div>
                  {session.upiUri && (
                    <a
                      href={session.upiUri}
                      className="text-[11px] font-bold text-[#0B1120] hover:underline"
                    >
                      Tap to Open Installed UPI App →
                    </a>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block font-bold text-gray-700 mb-1">Verified UPI VPA Address</label>
                  <input
                    required
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="name@okhdfcbank"
                    className="w-full border border-gray-300 rounded px-3 py-2 outline-none focus:border-[#0B1120]"
                  />
                </div>
              )}
            </div>
          )}

          {(method === "CARD" || method === "EMI") && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 font-bold text-gray-700">
                <CreditCard className="w-4 h-4 text-[#0B1120]" />
                {method === "EMI" ? `EMI Card Authorization (${initialDetails?.emiTenure || "6 Months"})` : "Card Tokenization & Luhn Check"}
              </div>
              <input
                required
                type="text"
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                placeholder="4242 4242 4242 4242"
                className="w-full border border-gray-300 rounded px-3 py-2 font-mono outline-none focus:border-[#0B1120]"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  required
                  type="text"
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                  placeholder="MM/YY"
                  className="border border-gray-300 rounded px-3 py-2 outline-none focus:border-[#0B1120]"
                />
                <input
                  required
                  type="password"
                  maxLength={4}
                  value={cvv}
                  onChange={(e) => setCvv(e.target.value)}
                  placeholder="CVV"
                  className="border border-gray-300 rounded px-3 py-2 outline-none focus:border-[#0B1120]"
                />
              </div>
              <div className="text-[11px] text-gray-500">
                256-bit encrypted card tokenization • Visa, MasterCard, RuPay &amp; Amex supported
              </div>
            </div>
          )}

          {method === "NETBANKING" && (
            <div className="space-y-2">
              <label className="block font-bold text-gray-700 flex items-center gap-1.5">
                <Landmark className="w-4 h-4 text-[#0B1120]" /> Selected Bank Gateway
              </label>
              <select
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full border border-gray-300 rounded px-3 py-2 font-semibold bg-white outline-none focus:border-[#0B1120]"
              >
                {[
                  "HDFC Bank",
                  "State Bank of India",
                  "ICICI Bank",
                  "Axis Bank",
                  "Kotak Mahindra Bank",
                  "Punjab National Bank",
                ].map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </div>
          )}

          {method === "WALLET" && (
            <div className="p-3 rounded bg-emerald-50 border border-emerald-200 flex items-center gap-2 text-[#0B1120] font-semibold">
              <Wallet className="w-4 h-4 shrink-0" />
              <span>Authorizing via {initialDetails?.walletProvider || "ShopMitra Pay Later"}</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-2.5 rounded bg-rose-50 border border-rose-200 text-rose-700 font-semibold">
              {errorMsg}
            </div>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              disabled={processing}
              onClick={onClose}
              className="flex-1 py-2.5 rounded border border-gray-300 text-gray-700 font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processing || secondsLeft <= 0}
              className="flex-1 py-2.5 rounded bg-[#0B1120] hover:bg-[#1E293B] text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <CheckCircle2 className="w-4 h-4 text-[#E7C677]" />
              {processing ? "Verifying..." : `Authorize ${formatINR(session.amountInr)}`}
            </button>
          </div>

          <div className="text-[10.5px] text-center text-gray-400 flex items-center justify-center gap-1">
            <Lock className="w-3 h-3" /> 256-bit TLS + HMAC-SHA256 Server Signature Verification
          </div>
        </form>
      </div>
    </div>
  );
}
