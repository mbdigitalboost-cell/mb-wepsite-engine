import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GuideView, guidePath } from "../../../guide-view";
import { GUIDES_EN, findGuide } from "@/lib/sites/belmonta/guides";
import { BELMONT_OG_IMAGE, alternateLanguages } from "@/lib/sites/belmonta/seo";

/* [belmonta] Guide article (EN) — /en/guides/<slug>. */

export function generateStaticParams() {
  return GUIDES_EN.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = findGuide(slug, "en");
  if (!guide) return {};
  const path = guidePath(guide);
  const title = `${guide.metaTitle} | Belmont Real Estate`;
  return {
    title: { absolute: title },
    description: guide.metaDescription,
    alternates: {
      canonical: path,
      ...(guide.alternateSlug ? { languages: alternateLanguages(`/rehber/${guide.alternateSlug}`, path) } : {}),
    },
    openGraph: {
      type: "article",
      locale: "en_US",
      siteName: "Belmont Real Estate",
      url: path,
      title,
      description: guide.metaDescription,
      publishedTime: guide.published,
      images: [{ url: BELMONT_OG_IMAGE, width: 1200, height: 630, alt: guide.title }],
    },
    twitter: { card: "summary_large_image", title, description: guide.metaDescription, images: [BELMONT_OG_IMAGE] },
  };
}

export default async function GuidePageEn({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = findGuide(slug, "en");
  if (!guide) notFound();
  return <GuideView guide={guide} />;
}
