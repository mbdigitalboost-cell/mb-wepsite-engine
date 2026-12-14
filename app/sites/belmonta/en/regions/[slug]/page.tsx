import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getOpenListings } from "@/lib/sites/belmonta/db";
import { RegionView } from "../../../region-view";
import { REGIONS, findRegionByEnSlug } from "@/lib/sites/belmonta/regions";
import { BELMONT_OG_IMAGE, alternateLanguages } from "@/lib/sites/belmonta/seo";

/* [belmonta] Area page (EN) — /en/regions/<slug>. */

export const revalidate = 60;

export function generateStaticParams() {
  return REGIONS.map((r) => ({ slug: r.en.enSlug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const region = findRegionByEnSlug(slug);
  if (!region) return {};
  const path = `/en/regions/${region.en.enSlug}`;
  const { metaTitle, metaDescription } = region.en;
  const title = `${metaTitle} | Belmont Real Estate`;
  return {
    title: { absolute: title },
    description: metaDescription,
    alternates: { canonical: path, languages: alternateLanguages(`/bolge/${region.slug}`, path) },
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: "Belmont Real Estate",
      url: path,
      title,
      description: metaDescription,
      images: [{ url: BELMONT_OG_IMAGE, width: 1200, height: 630, alt: region.en.h1 }],
    },
    twitter: { card: "summary_large_image", title, description: metaDescription, images: [BELMONT_OG_IMAGE] },
  };
}

export default async function RegionPageEn({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const region = findRegionByEnSlug(slug);
  if (!region) notFound();
  return <RegionView region={region} lang="en" listings={await getOpenListings()} />;
}
