import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { getOpenListings } from "@/lib/sites/belmonta/db";
import { RegionView } from "../../region-view";
import { REGIONS, findRegion } from "@/lib/sites/belmonta/regions";
import { BELMONT_OG_IMAGE, alternateLanguages } from "@/lib/sites/belmonta/seo";

/* [belmonta] Bölge sayfası (TR) — /bolge/<slug>. */

export const revalidate = 60;

export function generateStaticParams() {
  return REGIONS.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const region = findRegion(slug);
  if (!region) return {};
  const path = `/bolge/${region.slug}`;
  const { metaTitle, metaDescription } = region.tr;
  return {
    title: metaTitle,
    description: metaDescription,
    alternates: { canonical: path, languages: alternateLanguages(path, `/en/regions/${region.en.enSlug}`) },
    openGraph: {
      type: "website",
      locale: "tr_TR",
      siteName: "Belmont Gayrimenkul",
      url: path,
      title: `${metaTitle} | Belmont Gayrimenkul`,
      description: metaDescription,
      images: [{ url: BELMONT_OG_IMAGE, width: 1200, height: 630, alt: region.tr.h1 }],
    },
    twitter: { card: "summary_large_image", title: metaTitle, description: metaDescription, images: [BELMONT_OG_IMAGE] },
  };
}

export default async function RegionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const region = findRegion(slug);
  if (!region) notFound();
  return <RegionView region={region} lang="tr" listings={await getOpenListings()} />;
}
