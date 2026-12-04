import Link from "next/link";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { CreatorStudioExplorer } from "@/components/creators/CreatorStudioExplorer";
import { buildCreatorBriefs } from "@/lib/creatorStudio";
import { readIdeas } from "@/lib/ideaStore";
import { absUrl } from "@/lib/siteUrl";
import { readArchiveStories } from "@/lib/storyArchive";
import { readAllStoryViews } from "@/lib/storyViews";
import { readTrendBoard } from "@/lib/trendPulseStore";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Content Creators Studio — Scored Video, Short & Post Ideas | Navigators Insights",
  description:
    "Discover high-value content ideas for YouTube, Shorts, Reels, X, LinkedIn, and newsletters — scored on live Trend Velocity, Hook Strength, Audience Value-Add, and Shelf-Life from our assessed stories.",
  alternates: { canonical: "/creators" },
  openGraph: {
    type: "website",
    url: "/creators",
    siteName: "Navigators Insights",
    title: "Content Creators Studio — Scored Video, Short & Post Ideas",
    description:
      "Turn verified global, financial, AI, career, and science signals into high-retention videos, Shorts, posts, and newsletters with transparent Trend & Value scoring.",
  },
};

export default async function CreatorsStudioPage() {
  const [stories, board, views, ideas] = await Promise.all([
    readArchiveStories(),
    readTrendBoard("global"),
    readAllStoryViews(),
    readIdeas(),
  ]);

  const briefs = buildCreatorBriefs({
    stories,
    board,
    views,
    ideas,
    limit: 36,
  });

  const radarTop = [...briefs]
    .sort((a, b) => b.trendScore - a.trendScore || b.creatorScore - a.creatorScore)
    .slice(0, 4);
  const shortsCount = briefs.filter((b) => b.recommendedFormat.startsWith("9:16")).length;
  const deepDiveCount = briefs.filter(
    (b) => b.recommendedFormat.startsWith("16:9") || b.recommendedFormat.includes("Newsletter"),
  ).length;
  const avgScore = briefs.length
    ? Math.round(briefs.reduce((s, b) => s + b.creatorScore, 0) / briefs.length)
    : 0;

  const pageLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Content Creators Studio — Navigators Insights",
      url: absUrl("/creators"),
      description:
        "Scored video, Short, social thread, and newsletter ideas generated directly from assessed stories and live trend velocity.",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: briefs.length,
        itemListElement: briefs.slice(0, 12).map((b, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: b.headlineAngle,
          url: absUrl(b.storyHref),
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: "Creator Studio", item: absUrl("/creators") },
      ],
    },
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={pageLd} />
      <SiteNav />

      {/* Hero */}
      <header className="ink-gradient border-b border-gold/30 text-white">
        <div className="mx-auto max-w-7xl px-5 pb-12 pt-10 sm:px-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-3xl">
              <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-soft">
                Content Creators Studio · Scored Signals for Video, Posts &amp; Newsletters
              </div>
              <h1 className="mt-2 font-serif-display text-4xl font-semibold tracking-tight sm:text-5xl">
                What to film, write &amp; publish today
              </h1>
              <p className="mt-3 text-sm leading-6 text-white/80 sm:text-base">
                Built directly from our assessed stories, live trend velocity, and empirical data
                across multiple global, financial, government, career, and science sources. Every
                angle is scored on{" "}
                <strong className="text-white">Trend Velocity</strong>,{" "}
                <strong className="text-white">Hook Strength</strong>,{" "}
                <strong className="text-white">Audience Value-Add</strong>, and{" "}
                <strong className="text-white">Evergreen Shelf-Life</strong>.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/analytics"
                className="gold-gradient rounded-sm px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-navy-deep transition hover:-translate-y-0.5"
              >
                Pull Charts from Analytics →
              </Link>
              <Link
                href="/ideas"
                className="rounded-sm border border-white/25 bg-white/5 px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-white transition hover:border-gold hover:text-gold-soft"
              >
                Startup &amp; Business Ideas
              </Link>
            </div>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-sm border border-white/15 bg-black/25 p-4 backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/60">
                Ready Content Briefs
              </div>
              <div className="mt-1 font-serif-display text-2xl font-bold text-white tnum">
                {briefs.length}
              </div>
              <div className="mt-0.5 text-[11px] text-white/55">
                Hooks, beat sheets &amp; visual cues
              </div>
            </div>
            <div className="rounded-sm border border-white/15 bg-black/25 p-4 backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/60">
                Avg Creator Score
              </div>
              <div className="mt-1 font-serif-display text-2xl font-bold text-gold-soft tnum">
                {avgScore}/100
              </div>
              <div className="mt-0.5 text-[11px] text-white/55">
                Noise &amp; fluff automatically excluded
              </div>
            </div>
            <div className="rounded-sm border border-white/15 bg-black/25 p-4 backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/60">
                9:16 Viral Shorts Ready
              </div>
              <div className="mt-1 font-serif-display text-2xl font-bold text-emerald-300 tnum">
                {shortsCount}
              </div>
              <div className="mt-0.5 text-[11px] text-white/55">
                45–60s high-retention scripts
              </div>
            </div>
            <div className="rounded-sm border border-white/15 bg-black/25 p-4 backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-[0.16em] text-white/60">
                Deep Dives &amp; Essays
              </div>
              <div className="mt-1 font-serif-display text-2xl font-bold text-sky-300 tnum">
                {deepDiveCount}
              </div>
              <div className="mt-0.5 text-[11px] text-white/55">
                YouTube 16:9 &amp; data newsletters
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-10 px-5 py-10 sm:px-8">
        {/* Top 4 Highest-Trend-Velocity Picks */}
        {radarTop.length > 0 ? (
          <section aria-label="Creator Trend Radar">
            <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
              <span className="h-px w-8 bg-gold" />
              Creator Trend Radar — Highest Velocity Right Now
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {radarTop.map((item, idx) => (
                <Link
                  key={item.id}
                  href={item.storyHref}
                  className="paper-card paper-card-hover flex flex-col justify-between p-4"
                  style={{ borderTop: `3px solid ${item.color}` }}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.14em]">
                      <span className="text-gold-ink tnum">#{idx + 1} · {item.desk}</span>
                      <span className="rounded-full bg-gold/15 px-2 py-0.5 text-gold-ink tnum">
                        Trend {item.trendScore}
                      </span>
                    </div>
                    <h2 className="mt-2 line-clamp-3 font-serif-display text-[15.5px] font-semibold leading-snug text-ink">
                      {item.headlineAngle}
                    </h2>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-rule pt-2.5 text-[11px] text-muted">
                    <span>{item.recommendedFormat.split(" (")[0]}</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-300 tnum">
                      {item.creatorScore}/100
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {/* Interactive Explorer */}
        <section aria-label="All scored creator briefs">
          <CreatorStudioExplorer briefs={briefs} />
        </section>
      </div>
    </main>
  );
}
