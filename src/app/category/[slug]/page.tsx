import React from "react";
import { notFound } from "next/navigation";
import { getCategoriesWithSubs, queryProducts } from "@/lib/catalog";
import { CatalogBrowser } from "@/components/CatalogBrowser";

export const dynamic = "force-dynamic";

export default async function CategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const categories = getCategoriesWithSubs();
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) notFound();

  const initialData = queryProducts({ category: slug, page: 1, limit: 24 });

  return (
    <CatalogBrowser
      title={cat.name}
      subtitle={cat.description}
      categorySlug={slug}
      categories={categories}
      initialData={initialData}
    />
  );
}
