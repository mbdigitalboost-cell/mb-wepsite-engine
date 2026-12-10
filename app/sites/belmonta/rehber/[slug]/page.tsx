import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { GuideView, guidePath } from "../../guide-view";
import { GUIDES_EN, GUIDES_TR, findGuide } from "@/lib/sites/belmonta/guides";
import { BELMONT_OG_IMAGE, alternateLanguages } from "@/lib/sites/belmonta/seo";

/* [belmonta] Rehber yazısı (TR) — /rehber/<slug>. */

export function generateStaticParams() {
  return GUIDES_TR.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const guide = findGuide(slug, "tr");
  if (!guide) return {};
  const path = guidePath(guide);
  const en = GUIDES_EN.find((g) => g.alternateSlug === guide.slug);
  return {
    title: guide.metaTitle,
    description: guide.metaDescription,
    alternates: { canonical: path, ...(en ? { languages: alternateLanguages(path, `/en/guides/${en.slug}`) } : {}) },
    openGraph: {
      type: "article",
      locale: "tr_TR",
      siteName: "Belmont Gayrimenkul",
      url: path,
      title: `${guide.metaTitle} | Belmont Gayrimenkul`,
      description: guide.metaDescription,
      publishedTime: guide.published,
      images: [{ url: BELMONT_OG_IMAGE, width: 1200, height: 630, alt: guide.title }],
    },
    twitter: { card: "summary_large_image", title: guide.metaTitle, description: guide.metaDescription, images: [BELMONT_OG_IMAGE] },
  };
}

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const guide = findGuide(slug, "tr");
  if (!guide) notFound();
  return <GuideView guide={guide} />;
}
