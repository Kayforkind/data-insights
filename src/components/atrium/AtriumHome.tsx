import Link from "next/link";
import { loadDailyReport } from "@/lib/report-server";
import { archiveCount, readArchiveStories } from "@/lib/storyArchive";
import { readLikes } from "@/lib/likes";
import { portalCard } from "@/lib/rights";
import { NEWS_CATEGORIES, topNews } from "@/lib/categories";
import { categorySlug } from "@/lib/themes";
import { deskCounts } from "@/lib/archiveQuery";
import { TOPIC_TAXONOMY } from "@/lib/sourceAssessments";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { DossierFolder } from "@/components/atrium/DossierFolder";
import { BrassPlaque } from "@/components/atrium/BrassPlaque";
import { topicColor } from "@/components/report/TopicBadge";
import { LiveNewsPanel } from "@/components/news/LiveNewsPanel";
import { CategoryRiver } from "@/components/news/CategoryRiver";
import { TrendingStrip } from "@/components/trends/TrendingStrip";
import { layoutFromSearchParam } from "@/lib/prefs";
import { buildFounderBoard } from "@/lib/founderBoard";

/** Newest stories handed to the slider; it renders a handful of them. */
const NEWEST_FOR_SLIDER = 60;
/** Cards in the river. The rest of the board lives at /category/*. */
const RIVER_SIZE = 120;


/**
 * Merged homepage: the live news river IS the landing page.
 * 1. Latest-news slider (with refresh)
 * 2. The category river — Top News + Gaming/Politics/US/State/International/AI/Other tabs
 * 3. Desks (topic-first archive) + theme map
 */
export async function AtriumHome({ searchParams }: { searchParams?: Promise<{ layout?: string | string[] }> }) {
  const initialLayout = layoutFromSearchParam((await searchParams)?.layout);
  const report = await loadDailyReport();
  const allStories = await readArchiveStories();
  const total = await archiveCount();
  const allCards = allStories.map(portalCard);
  // The slider is the only surface that wants arrival order (it is "latest
  // news"), and it only ever renders SLIDE_COUNT slides — passing the whole
  // archive serialized 2,000 cards into the client payload for nothing.
  const latestCards = [...allCards].sort((a, b) => b.publishedAt - a.publishedAt).slice(0, NEWEST_FOR_SLIDER);
  // The river is ranked and de-duplicated, in the same shared pass the front
  // page uses. Its own description claimed this before it did it.
  const board = buildFounderBoard(allCards, { now: report.generatedAt });
  const riverCards = board.ranked.slice(0, RIVER_SIZE);
  const likeCounts = await readLikes();
  const photoCount = allStories.slice(0, 90).filter((event) => event.imageUrl).length;
  // Counted the same way /category/* counts, so the tile and the desk page
  // cannot disagree — and labelled as stories, because that is what it counts.
  const deskCountsByDesk = deskCounts(allStories);

  return (
    <main className="min-h-full bg-background">
      <SiteNav />

      {/* 1 · Latest-news slider with the refresh control right under it */}
      <LiveNewsPanel initialStories={latestCards} />

      {/* 1.25 · The Wire strip — top of the live trending board (Trends plan).
          Renders nothing until the first board compiles. */}
      <TrendingStrip />

      {/* 1.5 · The front desk — today's briefing in its folder, the atrium's
          numbers mounted on the wall as brass plaques (visual plan Phase 2). */}
      <section aria-label="The front desk" className="section-wash border-b border-rule">
        <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[1.45fr_1fr] lg:gap-10">
          <DossierFolder
            briefing={{
              date: new Date(report.generatedAt).toLocaleDateString("en-US", {
                month: "short",
                day: "numeric",
                year: "numeric",
              }).toUpperCase(),
              preparedAt: new Date(report.generatedAt).toLocaleString("en-US", {
                hour: "2-digit",
                minute: "2-digit",
              }),
              // The folder shows the lede, not the whole digest: first two sentences.
              executiveSummary:
                report.executiveSummary.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ") ||
                report.executiveSummary,
              keyQuestions: report.keyQuestions,
              topThemes: report.topThemes,
              storyCount: report.totalEvents,
              sourceCount: report.sourcesUsed.length,
            }}
          />
          <div>
            <p className="museum-label mb-3">The atrium wall · the state of the institute</p>
            <div className="grid grid-cols-2 gap-3">
              <BrassPlaque value={total} label="Stories in the archive" sub="nothing is ever removed" />
              <BrassPlaque value={photoCount} label="Photos on the walls" sub="rights-cleared, captioned" />
              <BrassPlaque value={report.sourcesUsed.length} label="Sources read overnight" sub="the night staff's round" />
              <BrassPlaque value={NEWS_CATEGORIES.length} label="Desks in the newsroom" sub="one editor per desk" />
            </div>
          </div>
        </div>
      </section>

      {/* 2 · The category river */}
      <div className="mx-auto max-w-7xl scroll-mt-20 px-5 pt-10 sm:px-8">
        <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
          <span className="h-px w-8 bg-gold" />
          02 / The river
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-3">
          <h1 className="font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Top stories
          </h1>
          <p className="text-xs text-muted">
            {total} archived stories · {photoCount} photos · assembled{" "}
            {new Date(report.generatedAt).toLocaleString("en-US", {
              month: "short",
              day: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        </div>
      </div>
      <CategoryRiver stories={riverCards} likes={likeCounts} initialLayout={initialLayout} />

      {/* 3 · Desks — topic-first, not an aggregator registry */}
      <section id="desks" className="section-wash scroll-mt-20 border-y border-rule">
        <div id="sources" className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
            <span className="h-px w-8 bg-gold" />
            03 / Desks
          </div>
          <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              Stories, by what they&apos;re about
            </h2>
            <p className="text-xs text-muted">
              {NEWS_CATEGORIES.length} desks · each story stored once in the archive
            </p>
          </div>
          <div className="mt-6 grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3">
            {NEWS_CATEGORIES.map((desk) => {
              const count =
                desk.id === "Top News"
                  ? topNews(allStories, 40).length
                  : (deskCountsByDesk.get(desk.id) ?? 0);
              return (
                <Link
                  key={desk.id}
                  href={desk.id === "Top News" ? "/" : `/category/${categorySlug(desk.id)}`}
                  className="group flex items-center gap-3 rounded-sm border border-rule bg-surface px-3.5 py-2.5 transition hover:border-gold/60 hover:shadow-md"
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ background: desk.color }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-serif-display text-[15px] font-semibold text-ink">
                      {desk.label}
                    </span>
                    <span className="block truncate text-[11px] text-muted">
                      {count} {count === 1 ? "story on this desk" : "stories on this desk"}
                    </span>
                  </span>
                  <span className="shrink-0 text-xs text-indigo transition group-hover:translate-x-0.5">→</span>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4 · Condensed theme map */}
      <section id="topics" className="mx-auto max-w-7xl scroll-mt-20 px-5 py-14 sm:px-8">
        <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
          <span className="h-px w-8 bg-gold" />
          04 / The signal map
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Themes worth watching
          </h2>
          <p className="text-xs text-muted">
            {TOPIC_TAXONOMY.length} domains ·{" "}
            {TOPIC_TAXONOMY.reduce((n, t) => n + t.subThemes.length, 0)} sub-themes
          </p>
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          {TOPIC_TAXONOMY.map((entry) => {
            const color = topicColor(entry.topic);
            const n = allStories.filter((story) => (story.topics ?? []).includes(entry.topic)).length;
            return (
              <Link
                key={entry.topic}
                href={`/topics/${entry.topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                className="inline-flex items-center gap-2 rounded-full border border-rule bg-surface px-3.5 py-2 text-[13px] font-medium transition hover:border-gold/60 hover:shadow-sm"
                style={{ color }}
              >
                <span className="h-2 w-2 rounded-full" style={{ background: color }} />
                {entry.topic}
                {n > 0 ? (
                  <span className="rounded-full bg-surface-2 px-1.5 py-0.5 text-[10px] text-ink-soft tnum">
                    {n}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      </section>

      <footer className="ink-gradient text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-5 py-12 sm:flex-row sm:items-center sm:px-8">
          <div>
            <div className="font-serif-display text-2xl">Your next good question is waiting.</div>
            <p className="mt-1 text-sm text-white/55">
              {total} stories · {NEWS_CATEGORIES.length} desks
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/report" className="gold-gradient rounded-sm px-5 py-3 text-sm font-semibold text-navy-deep transition hover:-translate-y-0.5">
              Open the daily report →
            </Link>
            <Link href="/weekly" className="border border-white/20 px-5 py-3 text-sm text-white transition hover:border-gold hover:text-gold">
              Open weekly →
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}
