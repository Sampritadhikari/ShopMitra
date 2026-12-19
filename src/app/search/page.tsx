import React from "react";
import { getCategoriesWithSubs, queryProducts } from "@/lib/catalog";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export const dynamic = "force-dynamic";

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; sort?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q || "").trim();
  const sort = sp.sort || "relevance";
  const categories = getCategoriesWithSubs();
  const initialData = queryProducts({ q: q || undefined, sort, page: 1, limit: 24 });

  return (
    <CatalogBrowser
      title={q ? `Search results for "${q}"` : "All Products"}
      subtitle="Explore ShopMitra's verified Indian Rupee catalog"
      initialQuery={q}
      categories={categories}
      initialData={initialData}
    />
  );
}
