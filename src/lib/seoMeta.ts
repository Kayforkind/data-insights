import type { Metadata } from "next";
import { absUrl } from "./siteUrl";

export const SITE_NAME = "Navigators Insights";
export const DEFAULT_OG_IMAGE = "/og-default.png";

/**
 * Word-boundary clamp for SERP titles and meta descriptions so search engines
 * never chop mid-word or drop bloated tags.
 */
export function clampMetaText(raw: string, max: number): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, Math.max(10, max - 1));
  const lastSpace = slice.lastIndexOf(" ");
  const cut =
    lastSpace >= Math.floor(max * 0.6)
      ? slice.slice(0, lastSpace)
      : slice;
  return `${cut.replace(/[,:;—–-]+$/, "").trimEnd()}…`;
}

export interface PageMetadataInput {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  ogTitle?: string;
  ogDescription?: string;
  ogImage?: string;
  ogAlt?: string;
  publishedTime?: string;
  keywords?: string[];
  rssPath?: string;
  maxTitleLen?: number;
  maxDescLen?: number;
}

/**
 * Unified SEO + OpenGraph + Twitter Card metadata builder.
 * Guarantees every route emits a self-referencing canonical URL, SERP-sized
 * title/description, explicit 1200x630 `og:image`, and `summary_large_image`
 * Twitter Card (preventing Next.js shallow-merge drops).
 */
export function buildPageMetadata(input: PageMetadataInput): Metadata {
  const title = clampMetaText(input.title, input.maxTitleLen ?? 68);
  const description = clampMetaText(input.description, input.maxDescLen ?? 158);
  const ogTitle = clampMetaText(input.ogTitle ?? title, 72);
  const ogDescription = clampMetaText(input.ogDescription ?? description, 165);
  const imageUrl = input.ogImage?.trim() || DEFAULT_OG_IMAGE;
  const imageAlt = clampMetaText(input.ogAlt ?? ogTitle, 110);
  const type = input.type ?? "website";

  return {
    title,
    description,
    ...(input.keywords?.length ? { keywords: input.keywords } : {}),
    alternates: {
      canonical: input.path,
      ...(input.rssPath ? { types: { "application/rss+xml": input.rssPath } } : {}),
    },
    openGraph: {
      type,
      url: input.path,
      siteName: SITE_NAME,
      title: ogTitle,
      description: ogDescription,
      ...(type === "article" && input.publishedTime
        ? { publishedTime: input.publishedTime }
        : {}),
      images: [
        {
          url: imageUrl,
          width: 1200,
          height: 630,
          alt: imageAlt,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: ogTitle,
      description: ogDescription,
      images: [imageUrl],
    },
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

/** Schema.org BreadcrumbList JSON-LD generator. */
export function buildBreadcrumbLd(items: readonly BreadcrumbItem[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: absUrl(item.path),
    })),
  };
}
