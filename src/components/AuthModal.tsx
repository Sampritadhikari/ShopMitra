"use client";

import React, { useEffect, useState } from "react";
import { X, Crown, ShieldCheck, ArrowRight, Sparkles } from "lucide-react";
import { useShop } from "@/context/ShopContext";

export function AuthModal() {
  const { authModalOpen, setAuthModalOpen, applyAuthData, refreshAll, showToast } = useShop();
  const [mode, setMode] = useState<"signin" | "signup" | "otp">("signin");
  const [step, setStep] = useState<"identifier" | "verify">("identifier");

  // Sign In / OTP fields
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [otpDigits, setOtpDigits] = useState(["", "", "", "", "", ""]);
  const [otpChallengeToken, setOtpChallengeToken] = useState("");
  const [isNewUser, setIsNewUser] = useState(false);

  // Sign Up fields
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPhone, setSignupPhone] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [signupConfirm, setSignupConfirm] = useState("");

  const [timer, setTimer] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (timer <= 0) return;
    const t = setTimeout(() => setTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [timer]);

  if (!authModalOpen) return null;

  const resetOtp = () => {
    setStep("identifier");
    setOtpDigits(["", "", "", "", "", ""]);
    setOtpChallengeToken("");
    setError("");
  };

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "password_login",
          identifier: identifier.trim(),
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid email/mobile or password.");
      } else {
        applyAuthData(data);
        setAuthModalOpen(false);
        showToast(`Welcome back, ${data.user.name}!`);
        refreshAll().catch(() => {});
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (signupPassword !== signupConfirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "signup",
          name: signupName.trim(),
          email: signupEmail.trim(),
          phone: signupPhone.trim(),
          password: signupPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to create account.");
      } else {
        applyAuthData(data);
        setAuthModalOpen(false);
        showToast(`Account created! Welcome, ${data.user.name}`);
        refreshAll().catch(() => {});
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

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
        setOtpDigits(["", "", "", "", "", ""]);
        setStep("verify");
        setTimer(30);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const otp = otpDigits.join("");
    if (otp.length !== 6) {
      setError("Please enter the 6-digit OTP.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_otp",
          identifier,
          otp,
          otpChallengeToken,
          name: signupName.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid OTP");
      } else {
        applyAuthData(data);
        setAuthModalOpen(false);
        resetOtp();
        showToast(`Welcome, ${data.user.name}!`);
        refreshAll().catch(() => {});
      }
    } catch {
      setError("Verification failed.");
    } finally {
      setLoading(false);
    }
  }

  function handleDigitChange(idx: number, val: string) {
    const clean = val.replace(/\D/g, "").slice(-1);
    const next = [...otpDigits];
    next[idx] = clean;
    setOtpDigits(next);
    if (clean && idx < 5) {
      const nextEl = document.getElementById(`otp-box-${idx + 1}`);
      nextEl?.focus();
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#070B14]/70 backdrop-blur-sm p-4">
      <div className="relative w-full max-w-[780px] bg-white rounded-2xl shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 border border-[#E7E2DA]">
        <button
          type="button"
          onClick={() => setAuthModalOpen(false)}
          aria-label="Close login modal"
          className="absolute top-3.5 right-3.5 z-10 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-600 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Left Brand Panel */}
        <div className="md:col-span-5 bg-gradient-to-br from-[#0B1120] via-[#131C33] to-[#1E1B4B] text-white p-8 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D4A853]/15 border border-[#D4A853]/40 text-[#E7C677] text-xs font-semibold mb-5">
              <Crown className="w-3.5 h-3.5" /> ShopMitra Account
            </div>
            <h2 className="font-display text-2xl font-bold tracking-tight mb-3">
              {mode === "signup"
                ? "Create Your Account"
                : step === "verify"
                ? "Verify OTP"
                : "Sign In"}
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed">
              {mode === "signup"
                ? "Register with your name, email, and mobile number for personalized orders and MitraCoins."
                : step === "verify"
                ? "Enter the 6-digit verification code sent to your mobile or email."
                : "Access your saved addresses, Wishlist, MitraCoins & live order tracking."}
            </p>
          </div>

          <div className="mt-8 space-y-2.5 pt-6 border-t border-white/10 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D4A853]" />
              <span>100% Genuine MitraAssured Products</span>
            </div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4A853]" />
              <span>Encrypted scrypt Password &amp; Session Security</span>
            </div>
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-7 p-7 md:p-8 flex flex-col justify-between">
          <div>
            {/* Auth Tabs */}
            <div className="flex gap-5 border-b border-[#E7E2DA] mb-6 text-sm font-medium">
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setError("");
                }}
                className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
                  mode === "signin"
                    ? "border-[#0B1120] text-[#0B1120] font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError("");
                }}
                className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
                  mode === "signup"
                    ? "border-[#0B1120] text-[#0B1120] font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("otp");
                  resetOtp();
                }}
                className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
                  mode === "otp"
                    ? "border-[#0B1120] text-[#0B1120] font-bold"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                }`}
              >
                OTP Login
              </button>
            </div>

            {error && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                {error}
              </div>
            )}

            {/* Tab 1: Sign In */}
            {mode === "signin" && (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Email or 10-Digit Mobile Number
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="you@example.com or 9876543210"
                    className="w-full border border-[#E7E2DA] focus:border-[#0B1120] rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full border border-[#E7E2DA] focus:border-[#0B1120] rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-[#0B1120] hover:bg-[#1E293B] text-white font-bold text-sm shadow transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? "Signing in..." : "Sign In"} <ArrowRight className="w-4 h-4 text-[#D4A853]" />
                </button>
              </form>
            )}

            {/* Tab 2: Create Account (Real Sign Up) */}
            {mode === "signup" && (
              <form onSubmit={handleSignUp} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="w-full border border-[#E7E2DA] focus:border-[#0B1120] rounded-xl px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Email Address
                    </label>
                    <input
                      type="email"
                      required
                      value={signupEmail}
                      onChange={(e) => setSignupEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full border border-[#E7E2DA] focus:border-[#0B1120] rounded-xl px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Mobile Number (10 digits)
                    </label>
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      value={signupPhone}
                      onChange={(e) => setSignupPhone(e.target.value.replace(/\D/g, ""))}
                      placeholder="9876543210"
                      className="w-full border border-[#E7E2DA] focus:border-[#0B1120] rounded-xl px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Password (min 6 chars)
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={signupPassword}
                      onChange={(e) => setSignupPassword(e.target.value)}
                      placeholder="Create password"
                      className="w-full border border-[#E7E2DA] focus:border-[#0B1120] rounded-xl px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={signupConfirm}
                      onChange={(e) => setSignupConfirm(e.target.value)}
                      placeholder="Repeat password"
                      className="w-full border border-[#E7E2DA] focus:border-[#0B1120] rounded-xl px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#E1BA68] hover:to-[#CFA34E] text-[#0B1120] font-bold text-sm shadow transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? "Creating Account..." : "Create Account"} <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {/* Tab 3: OTP Login */}
            {mode === "otp" && step === "identifier" && (
              <form onSubmit={handleRequestOtp} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Email or 10-Digit Mobile Number
                  </label>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. 9876543210 or name@example.com"
                    className="w-full border border-[#E7E2DA] focus:border-[#0B1120] rounded-xl px-3.5 py-2.5 text-sm outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-[#0B1120] hover:bg-[#1E293B] text-white font-bold text-sm shadow transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  {loading ? "Sending OTP..." : "Request OTP"} <ArrowRight className="w-4 h-4 text-[#D4A853]" />
                </button>
              </form>
            )}

            {mode === "otp" && step === "verify" && (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    Code sent to <strong className="text-[#0B1120]">{identifier}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={resetOtp}
                    className="text-[#312E81] font-semibold hover:underline cursor-pointer"
                  >
                    Change
                  </button>
                </div>

                {isNewUser && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Your Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={signupName}
                      onChange={(e) => setSignupName(e.target.value)}
                      placeholder="e.g. Aarav Sharma"
                      className="w-full border border-[#E7E2DA] focus:border-[#0B1120] rounded-xl px-3 py-2 text-sm outline-none"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-2">
                    Enter 6-Digit OTP
                  </label>
                  <div className="grid grid-cols-6 gap-2">
                    {otpDigits.map((d, idx) => (
                      <input
                        key={idx}
                        id={`otp-box-${idx}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={1}
                        value={d}
                        onChange={(e) => handleDigitChange(idx, e.target.value)}
                        className="h-11 text-center text-lg font-bold border border-[#E7E2DA] focus:border-[#0B1120] outline-none bg-[#FAF8F5] rounded-xl"
                      />
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    {timer > 0 ? `Resend OTP in 00:${String(timer).padStart(2, "0")}` : "Didn't receive code?"}
                  </span>
                  {timer === 0 && (
                    <button
                      type="button"
                      onClick={handleRequestOtp}
                      className="text-[#0B1120] font-semibold hover:underline cursor-pointer"
                    >
                      Resend OTP
                    </button>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-full bg-[#0B1120] hover:bg-[#1E293B] text-white font-bold text-sm shadow transition-colors cursor-pointer"
                >
                  {loading ? "Verifying..." : "Verify & Continue"}
                </button>
              </form>
            )}
          </div>

          <div className="pt-4 text-center text-xs text-slate-500">
            {mode === "signup" ? (
              <>
                Already have an account?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signin");
                    setError("");
                  }}
                  className="text-[#0B1120] font-semibold hover:underline cursor-pointer"
                >
                  Sign In
                </button>
              </>
            ) : (
              <>
                New to ShopMitra?{" "}
                <button
                  type="button"
                  onClick={() => {
                    setMode("signup");
                    setError("");
                  }}
                  className="text-[#0B1120] font-semibold hover:underline cursor-pointer"
                >
                  Create an Account
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
