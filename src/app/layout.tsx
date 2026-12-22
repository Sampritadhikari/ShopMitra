import type { Metadata } from "next";
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ShopProvider } from "@/context/ShopContext";
import { Navbar } from "@/components/Navbar";
import { CategoryBar } from "@/components/CategoryBar";
import { AuthModal } from "@/components/AuthModal";
import { Footer } from "@/components/Footer";
import { getCategoriesWithSubs } from "@/lib/catalog";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-display",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "ShopMitra | Curated Luxury & Flagship Marketplace — India",
  description:
    "Discover 3,570+ curated flagship products in INR with MitraAssured authenticity, Razorpay/SecurePay UPI/Card/EMI/COD checkout, Open-Box Delivery & MitraKart Live Tracking.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const categories = getCategoriesWithSubs();

  return (
    <html
      lang="en"
      className={`${inter.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen flex flex-col bg-[#F7F5F2] text-[#0F172A] antialiased selection:bg-[#C59B49]/25 selection:text-[#0B1120]">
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
