import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SOURCES } from "@/lib/types";
import type { SourceId } from "@/lib/types";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { JsonLd } from "@/components/JsonLd";
import { DeskStories } from "@/components/news/DeskStories";
import { readArchiveStories } from "@/lib/storyArchive";
import { readLikes } from "@/lib/likes";
import { groupByPrimaryDesk, leadDesk, storiesFiledFrom } from "@/lib/archiveQuery";
import { layoutFromSearchParam } from "@/lib/prefs";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";
import { absUrl } from "@/lib/siteUrl";
import { storyPath } from "@/lib/storySlug";
import { SOURCE_ASSESSMENTS } from "@/lib/sourceAssessments";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function generateStaticParams() {
  return Object.keys(SOURCES).map((id) => ({ id }));
}

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ layout?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!(id in SOURCES)) return { title: "Source not found — Navigators Insights" };
  const meta = SOURCES[id as SourceId];
  const assessment = SOURCE_ASSESSMENTS.find((s) => s.id === id);
  return buildPageMetadata({
    title: `${meta.label} — Source Signals | Navigators Insights`,
    description:
      assessment?.description ??
      `Assessed signals, dissected briefs, and opportunities synthesized from ${meta.label} on Navigators Insights.`,
    path: `/sources/${id}`,
  });
}

export default async function SourceDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  if (!(id in SOURCES)) notFound();
  const sourceId = id as SourceId;
  const meta = SOURCES[sourceId];
  const assessment = SOURCE_ASSESSMENTS.find((s) => s.id === sourceId);
  const initialLayout = layoutFromSearchParam((await searchParams).layout);

  const [allStories, likes] = await Promise.all([readArchiveStories(), readLikes()]);
  const stories = storiesFiledFrom(allStories, sourceId);
  const desks = groupByPrimaryDesk(stories);
  const lead = leadDesk(desks);

  const sourceLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${meta.label} — Source Signals | Navigators Insights`,
      url: absUrl(`/sources/${sourceId}`),
      description:
        assessment?.description ??
        `Archived signals and dissected intelligence briefs synthesized from ${meta.label}.`,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: stories.length,
        itemListElement: stories.slice(0, 15).map((s, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: s.title,
          url: absUrl(storyPath(s)),
        })),
      },
    },
    buildBreadcrumbLd([
      { name: "Home", path: "/" },
      { name: "Sources", path: "/sources" },
      { name: meta.label, path: `/sources/${sourceId}` },
    ]),
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={sourceLd} />
      <SiteNav />
      <header className="hero-grid border-b border-white/10 text-white">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <div className="flex flex-wrap items-center gap-3 text-xs uppercase tracking-[0.2em] text-white/65">
            <Link href="/sources" className="transition hover:text-gold-soft">
              ← All Sources
            </Link>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-2">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: meta.accent }}
              />
              {lead ? `Primary desk: ${lead}` : "Live intelligence feed"}
            </span>
          </div>
          <h1 className="mt-4 font-serif-display text-3xl font-semibold text-white md:text-5xl">
            {meta.label}
          </h1>
          <p className="mt-3 max-w-3xl text-[14.5px] leading-relaxed text-white/75">
            {assessment?.description ??
              "Signals assessed and filed by Navigators Insights. Each piece is stored once in our archive and linked back to the original publisher."}
          </p>
          <p className="mt-4 text-sm text-white/60 tnum">
            {stories.length} {stories.length === 1 ? "archived story" : "archived stories"} ·{" "}
            {desks.length} {desks.length === 1 ? "category desk" : "category desks"}
            {assessment ? ` · ${assessment.access.method}` : ""}
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <DeskStories
          groups={desks}
          likes={likes}
          initialLayout={initialLayout}
          empty={
            <p className="text-[15px] leading-7 text-ink-soft">
              Nothing from this intake is in the archive yet.{" "}
              <Link href="/" className="text-indigo underline decoration-gold decoration-2 underline-offset-2">
                Open the river
              </Link>{" "}
              for stories we&apos;ve already assessed.
            </p>
          }
        />

        <div className="mt-10">
          <Link
            href="/#desks"
            className="text-sm font-medium text-indigo underline decoration-gold decoration-2 underline-offset-2 hover:text-gold"
          >
            ← All desks
          </Link>
        </div>
      </div>
    </main>
  );
}
