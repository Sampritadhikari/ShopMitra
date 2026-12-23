"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, X } from "lucide-react";

interface TourStep {
  target: string;
  title: string;
  about: string;
}

const TOUR_STEPS: TourStep[] = [
  {
    target: "pincode",
    title: "Delivery Pincode & City",
    about:
      "Click here to set your 6-digit Indian pincode or auto-detect your location for exact delivery dates.",
  },
  {
    target: "search",
    title: "Instant Product Search",
    about:
      "Search across 3,570+ curated mobiles, electronics, fashion & home pieces with live price suggestions.",
  },
  {
    target: "categories",
    title: "Curated Departments",
    about:
      "Hover over any department to preview subcategories, or open All Collections on the right to browse everything.",
  },
  {
    target: "signin",
    title: "Sign In / Join ShopMitra",
    about:
      "Log in with instant OTP or password to unlock MitraCoins, saved addresses, Wishlist & live order tracking.",
  },
  {
    target: "bag",
    title: "Your Shopping Bag",
    about:
      "View added items, apply promo codes like MITRA500 or CROWN10, and complete UPI, Card, EMI, or COD checkout.",
  },
];

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function OnboardingGuide({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [rect, setRect] = useState<RectBox | null>(null);

  const measureTarget = useCallback(() => {
    if (!open) return;
    const step = TOUR_STEPS[stepIdx];
    const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) {
      setRect(null);
      return;
    }
    setRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [open, stepIdx]);

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const step = TOUR_STEPS[stepIdx];
    const el = document.querySelector(`[data-tour="${step.target}"]`) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
    const t = setTimeout(measureTarget, 80);
    window.addEventListener("resize", measureTarget);
    window.addEventListener("scroll", measureTarget, true);
    return () => {
      clearTimeout(t);
      window.removeEventListener("resize", measureTarget);
      window.removeEventListener("scroll", measureTarget, true);
    };
  }, [open, stepIdx, measureTarget]);

  if (!open) return null;

  const step = TOUR_STEPS[stepIdx];
  const isLast = stepIdx === TOUR_STEPS.length - 1;
  const pad = 6;

  // Compute clamped tooltip position anchored directly below the highlighted element
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const tooltipW = Math.min(310, vw - 24);
  const targetCenterX = rect ? rect.left + rect.width / 2 : vw / 2;
  const tooltipLeft = rect
    ? Math.max(12, Math.min(vw - tooltipW - 12, targetCenterX - tooltipW / 2))
    : Math.max(12, vw / 2 - tooltipW / 2);
  const tooltipTop = rect ? rect.top + rect.height + pad + 12 : 110;
  const arrowLeft = Math.max(18, Math.min(tooltipW - 28, targetCenterX - tooltipLeft - 6));

  return (
    <div className="fixed inset-0 z-[130] pointer-events-auto">
      {/* Clickable Dimmed Backdrop when target is not found */}
      {!rect && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-[#070B14]/70 backdrop-blur-[2px]"
        />
      )}

      {/* Spotlight Cutout Ring around the active button/element */}
      {rect && (
        <div
          aria-hidden="true"
          className="fixed rounded-xl border-2 border-[#D4A853] pointer-events-none transition-all duration-300 ease-out"
          style={{
            top: rect.top - pad,
            left: rect.left - pad,
            width: rect.width + pad * 2,
            height: rect.height + pad * 2,
            boxShadow:
              "0 0 0 9999px rgba(7, 11, 20, 0.72), 0 0 26px rgba(212, 168, 83, 0.65)",
          }}
        />
      )}

      {/* Anchored Tooltip Popup right next to the button */}
      <div
        className="fixed transition-all duration-300 ease-out z-[135]"
        style={{
          top: tooltipTop,
          left: tooltipLeft,
          width: tooltipW,
        }}
      >
        <div className="relative bg-[#0B1120] text-white rounded-2xl border border-[#D4A853]/65 p-4 shadow-[0_20px_50px_-10px_rgba(0,0,0,0.8),0_0_24px_rgba(212,168,83,0.28)]">
          {/* Pointer Arrow */}
          {rect && (
            <span
              aria-hidden="true"
              className="absolute -top-1.5 w-3 h-3 rotate-45 bg-[#0B1120] border-l border-t border-[#D4A853]/65"
              style={{ left: arrowLeft }}
            />
          )}

          <div className="flex items-start justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#D4A853]">
              Guide • Step {stepIdx + 1} of {TOUR_STEPS.length}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="text-slate-400 hover:text-white p-0.5 rounded-full hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <h3 className="font-display font-bold text-sm text-white mt-1.5">
            {step.title}
          </h3>
          <p className="text-xs text-slate-300 mt-1 leading-relaxed">
            {step.about}
          </p>

          <div className="mt-3.5 pt-2.5 border-t border-white/10 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              className="text-[11px] font-semibold text-slate-400 hover:text-white cursor-pointer"
            >
              Skip
            </button>

            <div className="flex items-center gap-1.5">
              {stepIdx > 0 && (
                <button
                  type="button"
                  onClick={() => setStepIdx((i) => i - 1)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-white/15 hover:bg-white/10 text-[11px] font-semibold text-white cursor-pointer"
                >
                  <ArrowLeft className="w-3 h-3" /> Back
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  if (isLast) onClose();
                  else setStepIdx((i) => i + 1);
                }}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#D4A853] to-[#C59B49] hover:from-[#E1BA68] hover:to-[#CFA34E] text-[#0B1120] text-[11px] font-bold shadow cursor-pointer"
              >
                {isLast ? (
                  <>
                    Done <CheckCircle2 className="w-3 h-3" />
                  </>
                ) : (
                  <>
                    Next <ArrowRight className="w-3 h-3" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
