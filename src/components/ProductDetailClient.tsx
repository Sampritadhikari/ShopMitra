"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Star,
  ShieldCheck,
  Tag,
  MapPin,
  PackageCheck,
  ShoppingCart,
  Zap,
  Heart,
  ThumbsUp,
  RotateCcw,
  CheckCircle2,
  MessageSquarePlus,
} from "lucide-react";
import { useShop } from "@/context/ShopContext";
import { formatIndianCount, formatINR } from "@/lib/format";
import type { CategoryRow, ProductRow, SubcategoryRow } from "@/lib/catalog";
import { ProductCard } from "./ProductCard";

interface ReviewItem {
  id: number;
  user_name: string;
  city: string;
  rating: number;
  title: string;
  comment: string;
  verified_purchase: number;
  helpful_count: number;
  created_at: string;
}

interface QuestionItem {
  id: number;
  question: string;
  answer: string;
  asked_by: string;
  answered_by: string;
  helpful_count: number;
}

export function ProductDetailClient({
  product,
  category,
  subcategory,
  initialReviews,
  initialQuestions,
  similar,
}: {
  product: ProductRow;
  category?: CategoryRow;
  subcategory?: SubcategoryRow;
  initialReviews: ReviewItem[];
  initialQuestions: QuestionItem[];
  similar: ProductRow[];
}) {
  const { addToCart, toggleWishlist, wishlistIds, pincode, setPincode, showToast, user } = useShop();
  const router = useRouter();

  const gallery: string[] = JSON.parse(product.gallery_json || "[]");
  const highlights: string[] = JSON.parse(product.highlights_json || "[]");
  const specs: Record<string, string> = JSON.parse(product.specs_json || "{}");
  const variants: string[] = JSON.parse(product.variants_json || "[]");
  const offers: string[] = JSON.parse(product.offers_json || "[]");

  const [activeImg, setActiveImg] = useState(gallery[0] || product.image);
  const [selectedVariant, setSelectedVariant] = useState(variants[0] || "Standard");
  const [pinInput, setPinInput] = useState(pincode || "700001");
  const [pinStatus, setPinStatus] = useState<string | null>(
    `Delivery in ${product.delivery_days} days to ${pincode || "700001"} | Free`
  );
  const [checkingPin, setCheckingPin] = useState(false);

  const [reviews, setReviews] = useState<ReviewItem[]>(initialReviews);
  const [questions, setQuestions] = useState<QuestionItem[]>(initialQuestions);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");
  const [revRating, setRevRating] = useState(5);
  const [newQuestion, setNewQuestion] = useState("");

  const isWished = wishlistIds.includes(product.id);
  const emiMonthly = Math.max(199, Math.round(product.price / 9));

  const checkLiveServiceability = async (targetPin: string, syncContext: boolean) => {
    const clean = targetPin.replace(/\D/g, "").slice(0, 6);
    if (clean.length !== 6) {
      setPinStatus("Please enter a valid 6-digit Indian Pincode");
      return;
    }
    if (syncContext) setPincode(clean);
    setCheckingPin(true);
    try {
      const res = await fetch(`/api/serviceability?pincode=${clean}&days=${product.delivery_days}`);
      const data = await res.json();
      if (res.ok && data.serviceable) {
        setPinStatus(
          `Delivery by ${data.estimatedDate} to ${data.city} (${data.pincode}) • Hub: ${data.hubName} • ${
            product.price >= 499 ? "FREE Delivery" : "₹40 Delivery"
          }${data.obdAvailable ? " • Open-Box Eligible" : ""}`
        );
      } else {
        setPinStatus(data.error || "Not serviceable for this pincode");
      }
    } catch {
      setPinStatus(`Delivery in ${product.delivery_days} days to ${clean}`);
    } finally {
      setCheckingPin(false);
    }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem("shopmitra_recent");
      const prev: string[] = raw ? JSON.parse(raw) : [];
      const next = [product.slug, ...prev.filter((s) => s !== product.slug)].slice(0, 10);
      localStorage.setItem("shopmitra_recent", JSON.stringify(next));
    } catch {
      /* ignore localStorage quota errors */
    }
  }, [product.slug]);

  useEffect(() => {
    const activePin = pincode || "700001";
    setPinInput(activePin);
    checkLiveServiceability(activePin, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pincode, product.delivery_days]);

  const starDistribution = useMemo(() => {
    const colors: Record<number, string> = {
      5: "bg-[#047857]",
      4: "bg-emerald-500",
      3: "bg-amber-400",
      2: "bg-orange-400",
      1: "bg-rose-500",
    };
    const counts: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const r of reviews) {
      const bucket = Math.min(5, Math.max(1, Math.round(r.rating)));
      counts[bucket] += 1;
    }
    const total = reviews.length;
    return [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: counts[stars],
      pct: total > 0 ? Math.round((counts[stars] / total) * 100) : 0,
      color: colors[stars],
    }));
  }, [reviews]);

  const checkPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    await checkLiveServiceability(pinInput, true);
  };

  const handleBuyNow = () => {
    router.push(
      `/checkout?buyNow=${product.id}&variant=${encodeURIComponent(selectedVariant)}&qty=1`
    );
  };

  const submitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(`/api/products/${product.slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "review",
        rating: revRating,
        title: revTitle || "Great Purchase",
        comment: revComment,
        user_name: user?.name || "Verified Shopper",
      }),
    });
    if (res.ok) {
      setReviews((prev) => [
        {
          id: Date.now(),
          user_name: user?.name || "Verified Shopper",
          city: "India",
          rating: revRating,
          title: revTitle || "Great Purchase",
          comment: revComment,
          verified_purchase: 1,
          helpful_count: 0,
          created_at: new Date().toISOString(),
        },
        ...prev,
      ]);
      setRevTitle("");
      setRevComment("");
      setReviewFormOpen(false);
      showToast("Review submitted! Thank you.");
    }
  };

  const submitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    const res = await fetch(`/api/products/${product.slug}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "question", question: newQuestion }),
    });
    if (res.ok) {
      setQuestions((prev) => [
        {
          id: Date.now(),
          question: newQuestion,
          answer:
            "Our MitraAssured seller confirms this item ships sealed with official brand warranty and GST invoice.",
          asked_by: user?.name || "Shopper",
          answered_by: product.seller_name,
          helpful_count: 0,
        },
        ...prev,
      ]);
      setNewQuestion("");
      showToast("Question posted and answered by seller");
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-2 sm:px-4 py-3 space-y-4">
      <div className="bg-white rounded-[4px] border border-[#E2E8E5] p-4 sm:p-6">
        {/* Main 2-column Flipkart PDP Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* LEFT: Sticky Gallery & Buy Action Buttons */}
          <div className="lg:col-span-5">
            <div className="lg:sticky lg:top-20 space-y-3">
              <div className="flex flex-col-reverse sm:flex-row gap-3">
                {/* Thumbnails */}
                <div className="flex sm:flex-col gap-2 overflow-x-auto sm:w-16 shrink-0">
                  {(gallery.length > 0 ? gallery : [product.image]).map((img, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setActiveImg(img)}
                      className={`w-16 h-16 p-1 rounded border-2 bg-white shrink-0 cursor-pointer ${
                        activeImg === img ? "border-[#064E3B]" : "border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <img src={img} alt="" className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>

                {/* Main Studio Display */}
                <div className="relative flex-1 border border-gray-200 rounded bg-white p-6 aspect-square flex items-center justify-center">
                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.id)}
                    aria-label="Wishlist"
                    className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white border border-gray-200 shadow flex items-center justify-center hover:scale-105 cursor-pointer"
                  >
                    <Heart
                      className={`w-4 h-4 ${isWished ? "fill-rose-600 text-rose-600" : "text-gray-400"}`}
                    />
                  </button>
                  <img
                    src={activeImg}
                    alt={product.title}
                    className="w-full h-full object-contain max-h-[380px]"
                  />
                </div>
              </div>

              {/* Dual Primary Flipkart-Style CTAs */}
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => addToCart(product.id, selectedVariant, 1)}
                  className="py-3.5 px-4 rounded-[3px] bg-[#C68B28] hover:bg-[#B0791E] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ShoppingCart className="w-4 h-4" /> ADD TO CART
                </button>
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="py-3.5 px-4 rounded-[3px] bg-[#064E3B] hover:bg-[#053E2F] text-white font-bold text-sm shadow-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Zap className="w-4 h-4 fill-[#E5C158] text-[#E5C158]" /> BUY NOW
                </button>
              </div>
            </div>
          </div>

          {/* RIGHT: Specifications, Offers, Pincode, Open-Box, Reviews */}
          <div className="lg:col-span-7 space-y-5">
            {/* Breadcrumb */}
            <div className="text-xs text-gray-500 flex items-center flex-wrap gap-1.5">
              <Link href="/" className="hover:text-[#064E3B]">Home</Link>
              {category && (
                <>
                  <span>›</span>
                  <Link href={`/category/${category.slug}`} className="hover:text-[#064E3B]">
                    {category.name}
                  </Link>
                </>
              )}
              {subcategory && (
                <>
                  <span>›</span>
                  <Link href={`/subcategory/${subcategory.slug}`} className="hover:text-[#064E3B]">
                    {subcategory.name}
                  </Link>
                </>
              )}
              <span>›</span>
              <span className="text-gray-800 font-medium">{product.brand}</span>
            </div>

            {/* Title & Ratings */}
            <div>
              <h1 className="text-lg sm:text-2xl font-semibold text-gray-900 leading-snug">
                {product.title}
              </h1>
              <div className="flex items-center flex-wrap gap-2.5 mt-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[3px] bg-[#047857] text-white text-xs font-bold">
                  {product.rating.toFixed(1)} <Star className="w-3 h-3 fill-white" />
                </span>
                <span className="text-xs font-semibold text-gray-500">
                  {formatIndianCount(product.rating_count)} Ratings &amp;{" "}
                  {formatIndianCount(product.review_count)} Reviews
                </span>
                {product.is_assured === 1 && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-[#C68B28]/40 text-[#064E3B] text-xs font-bold">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#C68B28]" /> MitraAssured
                  </span>
                )}
              </div>
            </div>

            {/* INR Pricing Block */}
            <div className="pb-4 border-b border-gray-200">
              <div className="text-xs font-bold text-[#047857] mb-1">Special Festive Price</div>
              <div className="flex items-baseline flex-wrap gap-3">
                <span className="text-3xl font-extrabold text-gray-950">{formatINR(product.price)}</span>
                {product.mrp > product.price && (
                  <>
                    <span className="text-base text-gray-400 line-through">{formatINR(product.mrp)}</span>
                    <span className="text-base font-bold text-[#047857]">
                      {product.discount_percent}% off
                    </span>
                  </>
                )}
              </div>
              <div className="text-xs text-gray-600 mt-1">
                Inclusive of all taxes • No Cost EMI from{" "}
                <strong className="text-gray-900">{formatINR(emiMonthly)}/month</strong>
              </div>
              {product.stock <= 6 && (
                <div className="text-xs font-bold text-rose-600 mt-1.5">
                  Hurry, only {product.stock} left in stock!
                </div>
              )}
            </div>

            {/* Available Offers */}
            <div>
              <h3 className="text-sm font-bold text-gray-900 mb-2">Available Offers</h3>
              <ul className="space-y-2 text-xs">
                {offers.map((offer, i) => (
                  <li key={i} className="flex items-start gap-2 text-gray-800">
                    <Tag className="w-4 h-4 text-[#047857] shrink-0 mt-0.5" />
                    <span>{offer}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Variant Selector */}
            {variants.length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  Select Edition / Size
                </h3>
                <div className="flex flex-wrap gap-2">
                  {variants.map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setSelectedVariant(v)}
                      className={`px-3.5 py-1.5 rounded-[3px] text-xs font-semibold border transition-colors cursor-pointer ${
                        selectedVariant === v
                          ? "border-[#064E3B] bg-emerald-50 text-[#064E3B]"
                          : "border-gray-300 text-gray-700 hover:border-gray-400"
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Pincode & Open-Box Delivery Widget */}
            <div className="p-4 rounded-md bg-[#F7FAF9] border border-[#DCE7E2] space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
                <div className="flex items-center gap-2 text-xs font-bold text-gray-700">
                  <MapPin className="w-4 h-4 text-[#064E3B]" /> Delivery Serviceability
                </div>
                <form onSubmit={checkPincode} className="flex items-center gap-2">
                  <input
                    type="text"
                    maxLength={6}
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Enter Delivery Pincode"
                    className="border-b-2 border-[#064E3B] bg-transparent px-2 py-1 text-xs font-semibold outline-none w-40"
                  />
                  <button
                    type="submit"
                    disabled={checkingPin}
                    className="text-xs font-bold text-[#064E3B] hover:underline cursor-pointer disabled:opacity-60"
                  >
                    {checkingPin ? "Checking..." : "Check"}
                  </button>
                </form>
              </div>
              {pinStatus && <div className="text-xs font-bold text-gray-900">{pinStatus}</div>}

              {product.is_open_box_eligible === 1 && (
                <div className="pt-2.5 border-t border-emerald-200/70 flex items-start gap-2.5 text-xs">
                  <PackageCheck className="w-5 h-5 text-[#064E3B] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-bold text-[#064E3B]">
                      Open-Box Delivery Eligible (Doorstep Verification)
                    </div>
                    <p className="text-gray-600 text-[11.5px] leading-relaxed mt-0.5">
                      Our MitraKart Wishmaster will open the outer &amp; brand packaging in front of you at
                      delivery. Inspect the item for physical damage or missing accessories before
                      sharing your 4-digit delivery OTP.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* Highlights & Seller */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                  Highlights
                </h3>
                <ul className="space-y-1.5 text-xs text-gray-800 list-disc pl-4">
                  {highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              </div>
              <div className="space-y-2.5 text-xs">
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">
                  Seller &amp; Warranty
                </h3>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#064E3B]">{product.seller_name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-[#047857] text-white text-[10px] font-bold">
                    {product.seller_rating} ★
                  </span>
                </div>
                <div className="flex items-center gap-2 text-gray-700">
                  <RotateCcw className="w-3.5 h-3.5 text-[#C68B28]" /> {product.return_policy}
                </div>
                <div className="flex items-center gap-2 text-gray-700">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#047857]" /> {product.warranty}
                </div>
              </div>
            </div>

            {/* Specifications Table */}
            <div className="border border-gray-200 rounded-md overflow-hidden">
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 font-bold text-sm text-gray-900">
                Specifications
              </div>
              <div className="divide-y divide-gray-100 text-xs">
                {Object.entries(specs).map(([k, v]) => (
                  <div key={k} className="grid grid-cols-3 px-4 py-2.5">
                    <div className="text-gray-500 font-medium">{k}</div>
                    <div className="col-span-2 text-gray-900 font-medium">{v}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Ratings & Reviews */}
            <div className="border border-gray-200 rounded-md overflow-hidden">
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
                <h3 className="font-bold text-sm text-gray-900">Ratings &amp; Reviews</h3>
                <button
                  type="button"
                  onClick={() => setReviewFormOpen(!reviewFormOpen)}
                  className="px-3 py-1.5 rounded bg-white border border-gray-300 hover:border-[#064E3B] text-xs font-semibold text-gray-800 cursor-pointer"
                >
                  Rate Product
                </button>
              </div>

              {reviewFormOpen && (
                <form onSubmit={submitReview} className="p-4 bg-emerald-50/50 border-b border-gray-200 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span>Your Rating:</span>
                    {[1, 2, 3, 4, 5].map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setRevRating(s)}
                        className={`px-2 py-0.5 rounded cursor-pointer ${
                          revRating >= s ? "bg-[#047857] text-white" : "bg-gray-200 text-gray-600"
                        }`}
                      >
                        {s}★
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={revTitle}
                    onChange={(e) => setRevTitle(e.target.value)}
                    placeholder="Review headline (e.g. Excellent value!)"
                    className="w-full border border-gray-300 rounded px-3 py-1.5 text-xs bg-white outline-none"
                  />
                  <textarea
                    required
                    value={revComment}
                    onChange={(e) => setRevComment(e.target.value)}
                    placeholder="Share your experience with build quality, delivery & value..."
                    rows={2}
                    className="w-full border border-gray-300 rounded px-3 py-1.5 text-xs bg-white outline-none"
                  />
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded bg-[#064E3B] text-white text-xs font-bold cursor-pointer"
                  >
                    Submit Review
                  </button>
                </form>
              )}

              <div className="p-4 grid grid-cols-1 sm:grid-cols-12 gap-4 border-b border-gray-100 items-center">
                <div className="sm:col-span-4 text-center sm:border-r border-gray-200 pr-2">
                  <div className="text-3xl font-extrabold text-gray-900">
                    {product.rating.toFixed(1)} ★
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {formatIndianCount(product.rating_count)} Ratings &amp;{" "}
                    {formatIndianCount(product.review_count)} Reviews
                  </div>
                </div>
                <div className="sm:col-span-8 space-y-1.5 text-[11px]">
                  {starDistribution.map((row) => (
                    <div key={row.stars} className="flex items-center gap-2">
                      <span className="w-6 font-semibold">{row.stars}★</span>
                      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div className={`h-full ${row.color}`} style={{ width: `${row.pct}%` }} />
                      </div>
                      <span className="w-8 text-right text-gray-500">{row.pct}%</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-gray-100">
                {reviews.map((rev) => (
                  <div key={rev.id} className="p-4 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="px-1.5 py-0.5 rounded bg-[#047857] text-white text-[11px] font-bold">
                        {rev.rating} ★
                      </span>
                      <span className="text-xs font-bold text-gray-900">{rev.title}</span>
                    </div>
                    <p className="text-xs text-gray-700 leading-relaxed">{rev.comment}</p>
                    <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1">
                      <span>
                        {rev.user_name} • Certified Buyer, {rev.city}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <ThumbsUp className="w-3 h-3" /> {rev.helpful_count}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Q&A Section */}
            <div className="border border-gray-200 rounded-md overflow-hidden">
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 font-bold text-sm text-gray-900 flex items-center gap-2">
                <MessageSquarePlus className="w-4 h-4 text-[#064E3B]" /> Questions &amp; Answers
              </div>
              <form onSubmit={submitQuestion} className="p-3 bg-gray-50/50 border-b border-gray-100 flex gap-2">
                <input
                  type="text"
                  value={newQuestion}
                  onChange={(e) => setNewQuestion(e.target.value)}
                  placeholder="Have a doubt? Ask buyers or seller..."
                  className="flex-1 border border-gray-300 rounded px-3 py-1.5 text-xs bg-white outline-none"
                />
                <button
                  type="submit"
                  className="px-3.5 py-1.5 rounded bg-[#064E3B] text-white text-xs font-semibold cursor-pointer"
                >
                  Ask Question
                </button>
              </form>
              <div className="divide-y divide-gray-100">
                {questions.map((qa) => (
                  <div key={qa.id} className="p-4 text-xs space-y-1">
                    <div className="font-bold text-gray-900">Q: {qa.question}</div>
                    <div className="text-gray-700">A: {qa.answer}</div>
                    <div className="text-[11px] text-gray-400">
                      {qa.answered_by} • Certified Seller
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Similar Products Shelf */}
      {similar.length > 0 && (
        <section className="bg-white rounded-[4px] border border-[#E2E8E5] p-4">
          <h2 className="text-base sm:text-lg font-bold text-gray-900 mb-3">Similar Products</h2>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {similar.map((s) => (
              <ProductCard key={s.id} product={s} compact />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
