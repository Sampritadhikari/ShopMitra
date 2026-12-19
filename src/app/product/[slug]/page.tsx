import React from "react";
import { notFound } from "next/navigation";
import { getProductBySlug } from "@/lib/catalog";
import { ProductDetailClient } from "@/components/ProductDetailClient";

export const dynamic = "force-dynamic";

export default async function ProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const data = getProductBySlug(slug);
  if (!data) notFound();

  return (
    <ProductDetailClient
      product={data.product}
      category={data.category}
      subcategory={data.subcategory}
      initialReviews={data.reviews}
      initialQuestions={data.questions}
      similar={data.similar}
    />
  );
}
