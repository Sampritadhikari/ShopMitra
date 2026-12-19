import React from "react";
import { notFound } from "next/navigation";
import { getCategoriesWithSubs, queryProducts } from "@/lib/catalog";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export const dynamic = "force-dynamic";

export default async function SubcategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const categories = getCategoriesWithSubs();
  let matchedCatSlug = "";
  let matchedSub: { name: string; description: string } | null = null;

  for (const c of categories) {
    const sub = c.subcategories?.find((s) => s.slug === slug);
    if (sub) {
      matchedCatSlug = c.slug;
      matchedSub = sub;
      break;
    }
  }
  if (!matchedSub) notFound();

  const initialData = queryProducts({
    category: matchedCatSlug,
    subcategory: slug,
    page: 1,
    limit: 24,
  });

  return (
    <CatalogBrowser
      title={matchedSub.name}
      subtitle={matchedSub.description}
      categorySlug={matchedCatSlug}
      subcategorySlug={slug}
      categories={categories}
      initialData={initialData}
    />
  );
}
