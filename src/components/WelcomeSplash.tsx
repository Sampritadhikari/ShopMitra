"use client";

import React, { useEffect, useState } from "react";

export function WelcomeSplash({
  userName,
  onDone,
}: {
  userName: string | null;
  onDone: () => void;
}) {
  const [exiting, setExiting] = useState(false);

  useEffect(() => {
    if (!userName) return;
    setExiting(false);

    const exitTimer = setTimeout(() => {
      setExiting(true);
    }, 2550);

    const doneTimer = setTimeout(() => {
      onDone();
    }, 3050);

    return () => {
      clearTimeout(exitTimer);
      clearTimeout(doneTimer);
    };
  }, [userName, onDone]);

  if (!userName) return null;

  const firstName = userName.trim().split(/\s+/)[0] || "Guest";

  return (
    <div
      className={`fixed inset-0 z-[200] bg-[#070B14] text-white flex flex-col items-center justify-center p-6 overflow-hidden transition-all duration-500 ${
        exiting ? "opacity-0 scale-105" : "opacity-100 scale-100"
      }`}
    >
      {/* Animated Champagne Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-[460px] h-[460px] rounded-full bg-gradient-to-br from-[#D4A853]/25 via-[#312E81]/20 to-transparent blur-3xl animate-welcome-glow"
      />

      <div className="relative text-center space-y-5 max-w-xl">
        {/* Animated Emblem */}
        <div className="animate-welcome-up mx-auto w-16 h-16 rounded-2xl bg-gradient-to-br from-[#D4A853] via-[#C59B49] to-[#9A7228] text-[#0B1120] font-display font-extrabold text-3xl flex items-center justify-center shadow-[0_0_40px_rgba(212,168,83,0.45)] ring-1 ring-white/25">
          S
        </div>

        {/* Animated Headline */}
        <div className="animate-welcome-up-delay space-y-2">
          <div className="text-xs sm:text-sm font-semibold uppercase tracking-[0.34em] text-[#D4A853]">
            Welcome To
          </div>
          <h1 className="font-display font-extrabold text-4xl sm:text-6xl tracking-tight text-white">
            Shop<span className="text-[#D4A853]">Mitra</span>
          </h1>
        </div>

        {/* Personalized Greeting + 3-sec Animated Line */}
        <div className="animate-welcome-up-delay-2 space-y-4">
          <p className="text-sm sm:text-base text-slate-300 font-medium">
            Hello <span className="text-white font-bold">{firstName}</span>, curating your storefront...
          </p>
          <div className="mx-auto w-48 h-1 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full w-full bg-gradient-to-r from-[#D4A853] to-[#E7C677] animate-welcome-bar" />
          </div>
        </div>
      </div>
    </div>
  );
}
