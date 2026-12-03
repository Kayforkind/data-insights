import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { FollowButton } from "@/components/FollowButton";
import { CategoryBackdrop } from "@/components/category/CategoryBackdrop";
import { LiveTicker } from "@/components/LiveTicker";
import { LaidOutStories } from "@/components/news/LaidOutStories";
import { readArchiveStories } from "@/lib/storyArchive";
import { isRealAssessment } from "@/lib/rights";
import { storiesFiledOnDesk } from "@/lib/archiveQuery";
import { readLikes } from "@/lib/likes";
import { NEWS_CATEGORIES } from "@/lib/categories";
import {
  themeFor,
  themeGradient,
  categorySlug,
  categoryFromSlug,
} from "@/lib/themes";
import type { ReportEvent } from "@/lib/types";
import { layoutFromSearchParam } from "@/lib/prefs";
import { PostedDate } from "@/components/PostedDate";
import { JsonLd } from "@/components/JsonLd";
import { absUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ layout?: string | string[] }>;
};

const ALL_IDS = NEWS_CATEGORIES.map((c) => c.id);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const category = categoryFromSlug(slug, ALL_IDS);
  if (!category) return { title: "Category not found — Navigators Insights" };
  return {
    title: `${category} News & Signals — Navigators Insights`,
    description: `Live ${category} news, daily assessments, and founder impact signals tracked continuously on Navigators Insights.`,
    alternates: { canonical: `/category/${slug}` },
    openGraph: {
      type: "website",
      url: `/category/${slug}`,
      siteName: "Navigators Insights",
      title: `${category} — Navigators Insights`,
      description: `Live ${category} news and daily impact analysis for technical founders.`,
    },
  };
}

function orderPhotosFirst(events: ReportEvent[]): ReportEvent[] {
  const byNewest = (a: ReportEvent, b: ReportEvent) => b.publishedAt - a.publishedAt;
  const withPhoto = events.filter((c) => c.imageUrl).sort(byNewest);
  const without = events.filter((c) => !c.imageUrl).sort(byNewest);
  return [...withPhoto, ...without];
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const initialLayout = layoutFromSearchParam((await searchParams).layout);
  const category = categoryFromSlug(slug, ALL_IDS);
  // "Top News" is a computed view — serve it from the homepage ranking.
  if (!category || category === "Top News") notFound();

  const theme = themeFor(category);
  const all = await readArchiveStories();
  // Shared with the Atrium's desk tiles: membership, not lead desk. The two
  // surfaces used different definitions and therefore disagreed about the
  // same desk by six stories.
  const stories = storiesFiledOnDesk(all, category);
  const events = orderPhotosFirst(stories.slice(0, 60));
  const likeCounts = await readLikes();

  // Engine snapshot over stories with real AI editorial assessments (not deterministic stubs).
  const assessed = stories.filter((s) => isRealAssessment(s.enrichment));
  const avgImpact = assessed.length
    ? Math.round(assessed.reduce((n, s) => n + (s.enrichment?.impactScore ?? 0), 0) / assessed.length)
    : null;
  const sentiment = assessed.reduce(
    (acc, s) => {
      const key = s.enrichment?.sentiment ?? "neutral";
      acc[key] += 1;
      return acc;
    },
    { positive: 0, neutral: 0, negative: 0 } as Record<string, number>,
  );
  const topImpacts = [...assessed]
    .sort((a, b) => (b.enrichment?.impactScore ?? 0) - (a.enrichment?.impactScore ?? 0))
    .slice(0, 3);
  const topImpactIds = new Set(topImpacts.map((s) => s.id));
  // Avoid repeating the top 3 Engine Radar stories immediately in the river below.
  const riverEvents =
    events.length > topImpacts.length
      ? events.filter((e) => !topImpactIds.has(e.id))
      : events;

  const tickerItems = events.slice(0, 10).map((c) => ({
    id: c.id,
    title: c.title,
    source: c.source,
  }));
  // The dispatches lamp shows the newest dispatch's time — honest, not fake-live.
  const newestDispatch = events[0]?.publishedAt;
  const asOf = newestDispatch
    ? new Date(newestDispatch).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : undefined;

  const catUrl = absUrl(`/category/${slug}`);
  const categoryLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${category} — Navigators Insights`,
      description: theme.tagline,
      url: catUrl,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: stories.length,
        itemListElement: events.slice(0, 15).map((e, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: e.title,
          url: absUrl(`/story/${e.id}`),
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: category, item: catUrl },
      ],
    },
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={categoryLd} />
      <SiteNav />

      {/* Themed hero */}
      <header className="relative overflow-hidden text-white" style={{ background: themeGradient(category) }}>
        <CategoryBackdrop category={category} />
        <div className="relative mx-auto max-w-7xl px-5 pb-14 pt-12 sm:px-8">
          <Link
            href="/"
            className="text-sm text-white/60 transition hover:text-gold-soft"
          >
            ← All stories
          </Link>
          <div className="mt-6 flex items-start justify-between gap-4">
            <span className="flex items-start gap-4">
              <span
                aria-hidden
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-white/25 bg-black/25 text-3xl backdrop-blur-sm"
              >
                {theme.icon}
              </span>
              <div>
                <div className="text-[11px] uppercase tracking-[0.3em] text-white/70">
                  Category · {stories.length} stories
                </div>
                <h1 className="mt-2 font-serif-display text-4xl font-semibold tracking-tight sm:text-6xl">
                  {category}
                </h1>
                <p className="mt-2 text-sm text-white/75 sm:text-base">{theme.tagline}</p>
              </div>
            </span>
            <FollowButton category={category} />
          </div>

          {/* Engine snapshot */}
          {assessed.length > 0 ? (
            <div className="mt-8 grid gap-3 sm:grid-cols-3">
              <SnapshotCard label="Avg impact score" value={avgImpact != null ? `${avgImpact}/100` : "—"} meter={avgImpact ?? 0} />
              <SnapshotCard label="Sentiment mix" value={`${sentiment.positive}▲ ${sentiment.neutral}■ ${sentiment.negative}▼`} sub="positive / neutral / negative" />
              <SnapshotCard label="Assessed by engine" value={`${assessed.length}/${stories.length}`} sub="more stream in every 5 min" />
            </div>
          ) : (
            <p className="mt-8 text-xs text-white/60">
              The assessment engine is reading stories in this category — snapshots appear as analyses land.
            </p>
          )}
        </div>
      </header>

      <LiveTicker items={tickerItems} label={theme.icon} asOf={asOf} />

      {/* Highest-impact stories, per the engine */}
      {topImpacts.length > 0 ? (
        <section className="mx-auto max-w-7xl px-5 pt-8 sm:px-8">
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
            <span className="h-px w-8 bg-gold" />
            Engine radar — highest impact right now
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {topImpacts.map(({ id, title, enrichment, publishedAt }) => (
              <Link
                key={id}
                href={`/story/${id}`}
                className="paper-card paper-card-hover group flex flex-col p-4"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-muted">
                    <PostedDate at={publishedAt} />
                  </span>
                  <ImpactMeter score={enrichment?.impactScore ?? 0} sentiment={enrichment?.sentiment ?? "neutral"} />
                </div>
                <h3 className="mt-2 line-clamp-2 font-serif-display text-[15px] font-semibold leading-snug text-ink">
                  {title}
                </h3>
                {enrichment?.summary ? (
                  <p className="mt-1.5 line-clamp-2 text-[12px] leading-5 text-ink-soft">
                    {enrichment.summary}
                  </p>
                ) : null}
                {enrichment?.significance ? (
                  <p className="mt-2 border-l-2 border-gold/60 pl-2.5 line-clamp-2 text-[11.5px] leading-5 text-ink">
                    <span className="font-semibold text-gold">◆ </span>
                    {enrichment.significance}
                  </p>
                ) : enrichment?.whatToWatch[0] ? (
                  <p className="mt-2 line-clamp-2 text-[11.5px] leading-5 text-ink-soft">
                    <span className="font-semibold text-gold">Watch: </span>
                    {enrichment.whatToWatch[0]}
                  </p>
                ) : null}
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      {/* Themed river (disjoint from Engine radar above) */}
      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <LaidOutStories
          events={riverEvents}
          likes={likeCounts}
          quiet
          initialLayout={initialLayout}
          heading={
            <h2 className="font-serif-display text-2xl font-semibold text-ink">
              Filed under {category}
            </h2>
          }
          empty={
            <div className="rounded-md border border-dashed border-rule bg-surface p-12 text-center">
              <span aria-hidden className="text-4xl">{theme.icon}</span>
              <p className="mt-3 font-serif-display text-2xl text-ink">Nothing filed under {category} yet.</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                The autonomous loop pulls live feeds every 5 minutes — stories in this section appear on their own. You can also trigger a pull now from the homepage.
              </p>
              <Link href="/" className="mt-5 inline-flex rounded-sm bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo">
                ← Back to the river
              </Link>
            </div>
          }
        />
      </section>
    </main>
  );
}

function SnapshotCard({ label, value, sub, meter }: { label: string; value: string; sub?: string; meter?: number }) {
  return (
    <div className="rounded-md border border-white/20 bg-black/25 p-4 backdrop-blur-sm">
      <div className="text-[10px] uppercase tracking-[0.16em] text-white/60">{label}</div>
      <div className="mt-1 font-serif-display text-2xl text-white tnum">{value}</div>
      {meter != null ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-gold" style={{ width: `${meter}%` }} />
        </div>
      ) : sub ? (
        <div className="mt-1 text-[10.5px] text-white/55">{sub}</div>
      ) : null}
    </div>
  );
}

function ImpactMeter({ score, sentiment }: { score: number; sentiment: string }) {
  const color = sentiment === "negative" ? "#dc2626" : sentiment === "positive" ? "#2e7d5b" : "#758093";
  return (
    <span className="inline-flex items-center gap-2">
      <span className="h-1.5 w-14 overflow-hidden rounded-full bg-surface-3">
        <span className="block h-full rounded-full" style={{ width: `${score}%`, background: color }} />
      </span>
      <span className="text-[11px] font-semibold text-ink-soft tnum">{score}</span>
    </span>
  );
}

/** Keep the slug helper referenced for route consistency. */
export { categorySlug };
