"use client";

import React, { useEffect, useState } from "react";
import { X, Crown, ShieldCheck, ArrowRight, Sparkles, UserCheck } from "lucide-react";
import { useShop } from "@/context/ShopContext";

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, applyAuthData, refreshAll, showToast } = useShop();
  const [mode, setMode] = useState<"otp" | "password">("otp");
  const [step, setStep] = useState<"identifier" | "verify">("identifier");
  const [identifier, setIdentifier] = useState("");
  const [name, setName] = useState("");
  const [isNewUser, setIsNewUser] = useState(false);
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [demoOtp, setDemoOtp] = useState<string | null>(null);
  const [otpChallengeToken, setOtpChallengeToken] = useState("");
  const [password, setPassword] = useState("");
  const [timer, setTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (timer <= 0) return;
    const t = setTimeout(() => setTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [timer]);

  if (!authModalOpen) return null;

  const reset = () => {
    setStep("identifier");
    setOtpDigits(["", "", "", "", "", ""]);
    setDemoOtp(null);
    setOtpChallengeToken("");
    setError("");
  };

  async function handleRequestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "send_otp", identifier }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to send OTP");
      } else {
        if (data.normalizedIdentifier) setIdentifier(data.normalizedIdentifier);
        setOtpChallengeToken(data.otpChallengeToken || "");
        setIsNewUser(Boolean(data.isNewUser));
        setDemoOtp(data.demoOtp || null);
        setOtpDigits(String(data.demoOtp || "").split("").slice(0, 6));
        setStep("verify");
        setTimer(30);
      }
    } catch {
      setError("Network error requesting OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_otp",
          identifier,
          otp: otpDigits.join(""),
          otpChallengeToken,
          name,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid OTP");
      } else {
        applyAuthData(data);
        setAuthModalOpen(false);
        reset();
        showToast(`Welcome to ShopMitra, ${data.user.name}!`);
        refreshAll().catch(() => {});
      }
    } catch {
      setError("Network error verifying OTP. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordLogin(emailOrPhone: string, pwd: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "password_login", identifier: emailOrPhone, password: pwd }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
      } else {
        applyAuthData(data);
        setAuthModalOpen(false);
        reset();
        showToast(`Signed in as ${data.user.name} (${data.user.role})`);
        refreshAll().catch(() => {});
      }
    } catch {
      setError("Network error signing in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const handleDigitChange = (index: number, val: string) => {
    const clean = val.replace(/\D/g, "").slice(-1);
    const next = [...otpDigits];
    next[index] = clean;
    setOtpDigits(next);
    if (clean && index < 5) {
      const el = document.getElementById(`sm-otp-${index + 1}`);
      el?.focus();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px] p-4">
      <div className="relative w-full max-w-[760px] bg-white rounded-md shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[480px]">
        <button
          onClick={() => setAuthModalOpen(false)}
          aria-label="Close login modal"
          className="absolute top-3 right-3 z-10 w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Flipkart-style Brand Panel in Royal Emerald & Champagne Gold */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#0B1120] via-[#1E293B] to-[#03291F] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#D4A853]/15 border border-[#D4A853]/40 text-[#E7C677] text-xs font-semibold mb-5">
              <Crown className="w-3.5 h-3.5" /> ShopMitra Crown Access
            </div>
            <h2 className="text-2xl font-bold tracking-tight mb-3">
              {step === "verify" ? "Verify OTP" : isNewUser ? "Looks like you're new here!" : "Login"}
            </h2>
            <p className="text-emerald-100/85 text-sm leading-relaxed">
              {step === "verify"
                ? "Enter the 6-digit verification code sent to your registered mobile or email."
                : "Get instant access to your Orders, Wishlist, MitraCoins & Open-Box Delivery OTPs."}
            </p>
          </div>

          <div className="mt-8 space-y-2.5 pt-6 border-t border-white/10 text-xs text-emerald-100/80">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D4A853]" />
              <span>100% Genuine MitraAssured Products</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4A853]" />
              <span>Earn MitraCoins on every ₹100 spent</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-7 md:p-8 flex flex-col justify-between">
          <div>
            {/* Auth Method Switcher */}
            <div className="flex gap-4 border-b border-gray-200 mb-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  setMode("otp");
                  setError("");
                }}
                className={`pb-2.5 border-b-2 transition-colors ${
                  mode === "otp"
                    ? "border-[#0B1120] text-[#0B1120] font-semibold"
                    : "border-transparent text-gray-500 hover:text-gray-800"
                }`}
              >
                Mobile / Email OTP
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("password");
                  setError("");
                }}
                className={`pb-2.5 border-b-2 transition-colors ${
                  mode === "password"
                    ? "border-[#0B1120] text-[#0B1120] font-semibold"
                    : "border-transparent text-gray-500 hover:text-gray-800"
                }`}
              >
                Password & Demo Portals
              </button>
            </div>

            {error && (
              <div className="mb-4 p-2.5 rounded bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {error}
              </div>
            )}

            {mode === "otp" && step === "identifier" && (
              <form onSubmit={handleRequestOtp} className="space-y-5">
                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-1.5">
                    Enter Email / 10-Digit Mobile Number
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. 9876543210 or name@example.in"
                    className="w-full border-b-2 border-gray-300 focus:border-[#0B1120] py-2 text-sm outline-none transition-colors"
                  />
                </div>
                <p className="text-[11px] text-gray-500 leading-relaxed">
                  By continuing, you agree to ShopMitra&apos;s{" "}
                  <span className="text-[#0B1120] font-semibold cursor-pointer">Terms of Use</span> and{" "}
                  <span className="text-[#0B1120] font-semibold cursor-pointer">Privacy Policy</span>.
                </p>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-sm bg-[#C59B49] hover:bg-[#B0883A] text-white font-semibold text-sm shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? "Sending OTP..." : "Request OTP"} <ArrowRight className="w-4 h-4" />
                </button>

                <div className="pt-3 border-t border-gray-200">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#C59B49]" /> Instant 1-Click Demo Sign-In
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handlePasswordLogin("aarav@shopmitra.in", "mitra123")}
                      className="p-2 text-left rounded border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-xs transition-colors cursor-pointer"
                    >
                      <div className="font-bold text-[#0B1120]">Customer</div>
                      <div className="text-[10.5px] text-gray-600 truncate">Aarav Sharma</div>
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handlePasswordLogin("admin@shopmitra.in", "admin123")}
                      className="p-2 text-left rounded border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-xs transition-colors cursor-pointer"
                    >
                      <div className="font-bold text-[#9A6814]">Admin</div>
                      <div className="text-[10.5px] text-gray-600 truncate">Priya Nair</div>
                    </button>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handlePasswordLogin("delivery@shopmitra.in", "delivery123")}
                      className="p-2 text-left rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs transition-colors cursor-pointer"
                    >
                      <div className="font-bold text-slate-800">Rider</div>
                      <div className="text-[10.5px] text-gray-600 truncate">Rajesh Kumar</div>
                    </button>
                  </div>
                </div>
              </form>
            )}

            {mode === "otp" && step === "verify" && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="flex items-center justify-between text-xs bg-emerald-50 border border-emerald-200 px-3 py-2 rounded">
                  <span className="text-emerald-900">
                    OTP sent to <strong>{identifier}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep("identifier")}
                    className="text-[#0B1120] font-semibold hover:underline"
                  >
                    Change
                  </button>
                </div>

                {demoOtp && (
                  <div className="text-xs bg-amber-50 border border-amber-200 text-amber-900 px-3 py-2 rounded flex items-center justify-between">
                    <span>
                      Instant Local Verification OTP: <strong className="tracking-widest">{demoOtp}</strong>
                    </span>
                    <span className="text-[10px] uppercase font-semibold text-amber-700">Auto-filled</span>
                  </div>
                )}

                {isNewUser && (
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Your Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full border border-gray-300 focus:border-[#0B1120] rounded px-3 py-2 text-sm outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-gray-500 mb-2">Enter 6-Digit OTP</label>
                  <div className="grid grid-cols-6 gap-2">
                    {otpDigits.map((d, idx) => (
                      <input
                        key={idx}
                        id={`sm-otp-${idx}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={d}
                        onChange={(e) => handleDigitChange(idx, e.target.value)}
                        className="h-11 text-center text-lg font-bold border-b-2 border-gray-300 focus:border-[#0B1120] outline-none bg-gray-50 rounded-t"
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-gray-500">
                    {timer > 0 ? `Resend OTP in 00:${String(timer).padStart(2, "0")}` : "Didn't receive code?"}
                  </span>
                  {timer === 0 && (
                    <button
                      type="button"
                      onClick={handleRequestOtp}
                      className="text-[#0B1120] font-semibold hover:underline"
                    >
                      Resend OTP
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-sm bg-[#0B1120] hover:bg-[#1E293B] text-white font-semibold text-sm shadow-sm transition-colors cursor-pointer"
                >
                  {loading ? "Verifying..." : "Verify & Continue"}
                </button>
              </form>
            )}

            {mode === "password" && (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handlePasswordLogin(identifier, password);
                  }}
                  className="space-y-3"
                >
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Email or Mobile Number"
                    className="w-full border border-gray-300 focus:border-[#0B1120] rounded px-3 py-2 text-sm outline-none"
                  />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full border border-gray-300 focus:border-[#0B1120] rounded px-3 py-2 text-sm outline-none"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 rounded-sm bg-[#0B1120] hover:bg-[#1E293B] text-white font-semibold text-sm cursor-pointer"
                  >
                    Sign In
                  </button>
                </form>

                <div className="pt-3 border-t border-gray-200">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 mb-2 flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#C59B49]" /> Instant 1-Click Role Switcher
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handlePasswordLogin("aarav@shopmitra.in", "mitra123")}
                      className="p-2 text-left rounded border border-emerald-200 bg-emerald-50/70 hover:bg-emerald-100 text-xs transition-colors cursor-pointer"
                    >
                      <div className="font-bold text-[#0B1120]">Customer</div>
                      <div className="text-[11px] text-gray-600 truncate">Aarav Sharma</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePasswordLogin("admin@shopmitra.in", "admin123")}
                      className="p-2 text-left rounded border border-amber-200 bg-amber-50/70 hover:bg-amber-100 text-xs transition-colors cursor-pointer"
                    >
                      <div className="font-bold text-[#9A6814]">Admin / Seller</div>
                      <div className="text-[11px] text-gray-600 truncate">Priya Nair</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePasswordLogin("delivery@shopmitra.in", "delivery123")}
                      className="p-2 text-left rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs transition-colors cursor-pointer"
                    >
                      <div className="font-bold text-slate-800">MitraKart Rider</div>
                      <div className="text-[11px] text-gray-600 truncate">Rajesh Kumar</div>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 text-center text-xs text-gray-500">
            New to ShopMitra?{" "}
            <button
              type="button"
              onClick={() => {
                setMode("otp");
                setStep("identifier");
              }}
              className="text-[#0B1120] font-semibold hover:underline"
            >
              Create an account via OTP
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
