import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { ExecutionKitWorkspace } from "@/components/kits/ExecutionKitWorkspace";
import { compileAgentSkillMarkdown } from "@/lib/kits/compileArtifacts";
import { getExecutionKit } from "@/lib/kits/registry";
import { isSafePublicRecord } from "@/lib/contentSafety";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";
import { absUrl } from "@/lib/siteUrl";
import { readArchiveStories } from "@/lib/storyArchive";
import { storyPath } from "@/lib/storySlug";
import { SOURCES } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const kit = getExecutionKit(slug);
  if (!kit) return { title: "Execution Kit Not Found — Navigators Insights" };
  return buildPageMetadata({
    title: `${kit.title} — Navigators Insights`,
    description: kit.subtitle,
    path: `/kits/${kit.slug}`,
    type: "article",
    keywords: [
      kit.sector,
      kit.jurisdiction,
      "Execution Operating Kit",
      "Unit Economics Simulator",
      "Contract Redlines",
      "AI Agent SKILL.md",
    ],
  });
}

export default async function ExecutionKitDetailPage({ params }: Props) {
  const { slug } = await params;
  const kit = getExecutionKit(slug);
  if (!kit) notFound();

  const stories = await readArchiveStories().catch(() => []);
  const keywords = kit.newsDeltaKeywords.map((k) => k.toLowerCase());
  const liveDeltaStories = stories
    .filter((s) => isSafePublicRecord(s.title, s.summary, s.url))
    .map((s) => {
      const hay = `${s.title} ${s.summary} ${(s.topics ?? []).join(" ")} ${(s.categories ?? []).join(" ")}`.toLowerCase();
      const hits = keywords.reduce((acc, kw) => (hay.includes(kw) ? acc + 1 : acc), 0);
      return { story: s, hits };
    })
    .filter((x) => x.hits > 0)
    .sort((a, b) => b.hits - a.hits || b.story.publishedAt - a.story.publishedAt)
    .slice(0, 6)
    .map(({ story }) => ({
      id: story.id,
      title: story.title,
      path: storyPath(story),
      sourceLabel: SOURCES[story.source]?.label ?? story.source,
      publishedIso: new Date(story.publishedAt).toISOString().slice(0, 10),
      impactScore: story.enrichment?.impactScore ?? 60,
    }));

  const skillMarkdown = compileAgentSkillMarkdown(kit);
  const canonicalUrl = absUrl(`/kits/${kit.slug}`);

  const productLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: kit.title,
    description: kit.subtitle,
    url: canonicalUrl,
    brand: {
      "@type": "Brand",
      name: "NavigatorsLab",
    },
    offers: {
      "@type": "Offer",
      price: String(kit.launchPriceUsd),
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
      url: canonicalUrl,
    },
  };

  const datasetLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `${kit.title} — Clean-Room Evaluation & Benchmark Dataset`,
    description: kit.heroThesis,
    url: canonicalUrl,
    creator: {
      "@type": "Organization",
      name: "NavigatorsLab",
      url: "https://navigatorslab.com",
    },
    distribution: [
      {
        "@type": "DataDownload",
        encodingFormat: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        contentUrl: absUrl(`/api/kits/${kit.slug}/download?artifact=xlsx`),
      },
      {
        "@type": "DataDownload",
        encodingFormat: "application/x-ndjson",
        contentUrl: absUrl(`/api/kits/${kit.slug}/download?artifact=evals`),
      },
    ],
  };

  return (
    <main className="min-h-screen bg-background">
      <JsonLd
        data={[
          buildBreadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Execution Kits", path: "/kits" },
            { name: kit.title, path: `/kits/${kit.slug}` },
          ]),
          productLd,
          datasetLd,
        ]}
      />
      <SiteNav />

      <header className="hero-grid border-b border-white/10 text-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <div className="flex flex-wrap items-center gap-2 text-xs text-white/65">
            <Link href="/kits" className="text-gold-soft hover:underline">
              ← All Execution Kits
            </Link>
            <span aria-hidden>/</span>
            <span>{kit.sector}</span>
            <span aria-hidden>·</span>
            <span>{kit.jurisdiction}</span>
          </div>

          <h1 className="mt-4 max-w-5xl font-serif-display text-3xl font-semibold tracking-tight sm:text-5xl">
            {kit.title}
          </h1>
          <p className="mt-4 max-w-4xl text-[15px] leading-7 text-white/80">{kit.heroThesis}</p>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <ExecutionKitWorkspace
          kit={kit}
          liveDeltaStories={liveDeltaStories}
          skillMarkdown={skillMarkdown}
        />
      </div>
    </main>
  );
}
