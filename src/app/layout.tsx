import type { Metadata } from "next";
import "./globals.css";
import { ShopProvider } from "@/context/ShopContext";
import { Navbar } from "@/components/Navbar";
import { CategoryBar } from "@/components/CategoryBar";
import { AuthModal } from "@/components/AuthModal";
import { Footer } from "@/components/Footer";
import { getCategoriesWithSubs } from "@/lib/catalog";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ShopMitra | India's Luxury E-Commerce Marketplace — Mobiles, Fashion, Appliances & Grocery",
  description:
    "Shop across 3,570+ curated products in INR with MitraAssured quality, Razorpay/SecurePay UPI/Card/EMI/COD checkout, Open-Box Delivery & MitraKart Live Tracking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const categories = getCategoriesWithSubs();

  return (
    <html lang="en">
      <body className="min-h-screen flex flex-col bg-[#F1F4F3] text-[#111827]">
        <ShopProvider>
          <Navbar />
          <CategoryBar categories={categories} />
          <main className="flex-1">{children}</main>
          <Footer categories={categories} />
          <AuthModal />
        </ShopProvider>
      </body>
    </html>
  );
}
