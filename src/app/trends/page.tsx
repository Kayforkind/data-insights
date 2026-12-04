import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { Dial } from "@/components/observatory/Dial";
import { InstrumentFrame } from "@/components/observatory/InstrumentFrame";
import { ObservatoryToggle } from "@/components/observatory/ObservatoryToggle";
import { BoardInstruments } from "@/components/trends/BoardInstruments";
import { ChannelDesks } from "@/components/trends/ChannelDesks";
import { MomentumLedger } from "@/components/trends/MomentumLedger";
import { SectionIndex } from "@/components/trends/SectionIndex";
import { StoryBoard } from "@/components/trends/StoryBoard";
import { TrendTape } from "@/components/trends/TrendTape";
import { TrendingNow } from "@/components/trends/TrendingNow";
import { GeoSwitcher } from "@/components/trends/GeoSwitcher";
import { StoryDrivenAnalytics } from "@/components/trends/StoryDrivenAnalytics";
import { RankTimeline, TopicVolumeTimeline } from "@/components/viz/RankTimeline";
import { geoById } from "@/lib/trendGeos";
import { readArchiveStories } from "@/lib/storyArchive";
import { readIdeas } from "@/lib/ideaStore";
import { ensureStories } from "@/lib/report-server";
import { computeTrends } from "@/lib/trends";
import { readThemes } from "@/lib/themeStore";
import { readTrendBoard, readTrendHistory } from "@/lib/trendPulseStore";
import { dailySeries, rankTimeline } from "@/lib/signalViz";
import {
  buildStorylineTrends,
  buildStoryScatterPoints,
  extractQuantitativeFacts,
  summarizeCorpusAnalytics,
} from "@/lib/storyTrendAnalytics";
import { storyPath } from "@/lib/storySlug";
import { topicColor } from "@/components/report/TopicBadge";
import { categoryColor } from "@/lib/categories";
import { JsonLd } from "@/components/JsonLd";
import { GoogleAdSlot } from "@/components/ads/GoogleAdSlot";
import { readAdSenseConfig } from "@/lib/adsense";
import { distillStoryBrief } from "@/lib/storyBrief";
import { absUrl } from "@/lib/siteUrl";
import type { NewsCategory, Topic } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Live Tech, AI, Security & Startup Trends — Navigators Insights",
  description:
    "Real-time momentum across AI, cybersecurity, developer tools, open source, startups, and research — backed by live trend boards and 2,000+ archived stories.",
  alternates: { canonical: "/trends" },
  openGraph: {
    type: "website",
    url: "/trends",
    siteName: "Navigators Insights",
    title: "Live Tech, AI & Startup Trends — Navigators Insights",
    description:
      "Real-time signal momentum across AI, cybersecurity, developer tools, startups, and research.",
  },
};

/**
 * The trends desk, set as one document.
 *
 * The page has a masthead, a live tape of every tracked topic, then a contents
 * rail beside a mosaic of sections — the board, the wire, the channels, the
 * momentum ledger, the themes, the history. Nothing is stacked full-width at
 * equal weight: the size of a tile follows the weight of the question it
 * answers, and the rail keeps a long page navigable.
 *
 * The board (01) leads with real stories and their own facts rather than with
 * charts about topics: a reader arrives asking what happened, and the measured
 * numbers — momentum, corroboration, board place — sit inside the story they
 * describe. The aggregate instruments that remain live down in 04, beside the
 * ledger, where they answer a question the stories have already raised.
 *
 * Every number on the page is computed here or in `signalViz` from the same
 * archive read, so no two charts on the page can disagree.
 */

const SECTIONS = [
  { id: "storylines", kicker: "Story analytics", title: "Story-driven trends & data" },
  { id: "board", kicker: "The board", title: "The day, story by story" },
  { id: "wire", kicker: "The wire", title: "Trending now" },
  { id: "channels", kicker: "The channels", title: "Where the signal comes from" },
  { id: "momentum", kicker: "In detail", title: "Momentum, observed" },
  { id: "themes", kicker: "Synthesis", title: "Cross-story themes" },
  { id: "history", kicker: "Over time", title: "How the board has moved" },
];

/**
 * The desk's clock, named so it is read once per render pass — the same
 * explicit-read pattern the trends components use instead of burying a clock
 * call inside a filter.
 */
function deskClock(): number {
  return Date.now();
}

type Props = { searchParams: Promise<{ geo?: string }> };

export default async function TrendsPage({ searchParams }: Props) {
  const { geo: geoParam } = await searchParams;
  const geoId = geoParam?.toLowerCase() ?? "global";
  const geo = geoById(geoId);
  const activeGeo = geo?.id ?? "global";

  await ensureStories();
  const [stories, themes, board, history, adSense, ideas] = await Promise.all([
    readArchiveStories(),
    readThemes(),
    readTrendBoard(activeGeo),
    readTrendHistory(activeGeo, 12),
    readAdSenseConfig(),
    readIdeas(),
  ]);
  const { topics, categories } = computeTrends(stories);
  const hot = topics[0];

  // Every chart reads its colours from the same place, so a topic keeps one
  // colour across the tape, the quadrant, the ledger and the themes.
  const colouredTopics = topics.map((entry) => ({
    ...entry,
    color: topicColor(entry.topic as Topic),
  }));
  const colouredCategories = categories.map((entry) => ({
    ...entry,
    color: categoryColor(entry.topic as NewsCategory),
  }));

  const snapshot = board ? [board, ...history] : history;
  const timeline = rankTimeline(snapshot, board?.items ?? []);
  const activeTimelineSeries = timeline.series.filter((line) => line.ranks.some((r) => r !== null));
  const populatedCols = Array.from({ length: timeline.boards }).filter(
    (_, colIdx) => activeTimelineSeries.filter((line) => line.ranks[colIdx] !== null).length >= 2,
  ).length;
  const hasDenseRankTimeline =
    timeline.boards > 1 &&
    populatedCols >= Math.max(3, Math.ceil(timeline.boards * 0.5)) &&
    activeTimelineSeries.filter((line) => line.ranks.filter((r) => r !== null).length >= 2).length >= 2;
  const storyCount = stories.length;
  const now = deskClock();
  const storyTitleById = new Map(stories.map((s) => [s.id, s.title]));
  const storyById = new Map(stories.map((s) => [s.id, s]));
  const storylines = buildStorylineTrends(stories, board, ideas, now, 8);
  const scatterPoints = buildStoryScatterPoints(stories, ideas, now, 22);
  const quantitativeFacts = extractQuantitativeFacts(stories, 6);
  const corpusSummary = summarizeCorpusAnalytics(stories, ideas, now);

  // Top 3 actionable founder takeaways directly synthesized from the live board + linked stories
  const executivePlaybook = (board?.items ?? []).slice(0, 3).map((item) => {
    const linked = item.storyIds.map((id) => storyById.get(id)).find(Boolean);
    const brief = linked ? distillStoryBrief(linked) : null;
    const mentionList = Object.entries(item.mentions ?? {})
      .filter(([, count]) => typeof count === "number" && count > 0)
      .map(([src, count]) => `${src}: ${Number(count).toLocaleString("en-US")}`);
    const evidence =
      item.evidenceNotes?.[0] ??
      (mentionList.length > 0
        ? `Signals examined: ${mentionList.join(" · ")}`
        : `Board #${board?.boardNumber ?? 1} (${item.category} · ${item.momentum})`);
    const analysis =
      item.analysis ??
      brief?.whyItCouldSucceed ??
      item.summary;
    return {
      rank: item.rank,
      key: item.key,
      title: item.title,
      category: item.category,
      momentum: item.momentum,
      analysis,
      evidence,
      risk:
        brief?.riskSummary ??
        item.whyNow ??
        "Rapid adoption or policy shift can strand teams relying on legacy defaults.",
      move:
        brief?.builderMove ??
        brief?.opportunitySummary ??
        item.summary,
      linkedStoryPath: linked ? storyPath(linked) : null,
    };
  });
  const topicVolumeSeries = colouredTopics.slice(0, 5).map((entry) => ({
    topic: entry.topic,
    color: entry.color,
    values: dailySeries(stories, 7, (s) => s.topics.includes(entry.topic as Topic), now),
  }));
  const shownThemes = themes.slice(0, 5);
  // Distinct stories in the window. Summing the topics' own 24h counts would
  // double-count every story filed under more than one topic, which is most of
  // them — the masthead's number has to be stories, not topic filings.
  const inWindow = stories.filter((story) => now - story.publishedAt < 24 * 3_600_000).length;
  const filings = colouredTopics.reduce((sum, entry) => sum + entry.recent, 0);

  // The constellation's data — computed here, honestly. Stars: the top tracked
  // topics with their real momentum. Edges: topic pairs that really co-occur in
  // the same archived stories (2+ shared stories).
  const starTopics = colouredTopics.slice(0, 12).map((entry) => ({
    topic: entry.topic,
    momentum: entry.momentum,
    color: entry.color,
  }));
  const starIndex = new Map(starTopics.map((star, index) => [star.topic, index]));
  const coOccurrence = new Map<string, number>();
  for (const story of stories) {
    const present = (story.topics ?? []).filter((topic) => starIndex.has(topic));
    for (let a = 0; a < present.length; a++) {
      for (let b = a + 1; b < present.length; b++) {
        const key = `${present[a]}|${present[b]}`;
        coOccurrence.set(key, (coOccurrence.get(key) ?? 0) + 1);
      }
    }
  }
  const constellationEdges: [number, number][] = [...coOccurrence.entries()]
    .filter(([, count]) => count >= 2)
    .sort((x, y) => y[1] - x[1])
    .slice(0, 24)
    .map(([key]) => key.split("|").map((topic) => starIndex.get(topic)!) as [number, number]);

  const trendsLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Live Tech, AI, Security & Startup Trends",
    url: absUrl("/trends"),
    description:
      "Live trend boards and topic momentum tracked across 2,000+ archived tech, AI, security, and founder signals.",
    mainEntity: {
      "@type": "ItemList",
      itemListElement: (board?.items ?? []).slice(0, 12).map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        name: item.title,
        url: absUrl(`/trends/${encodeURIComponent(item.key)}`),
      })),
    },
  };

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={trendsLd} />
      <SiteNav />

      <header className="border-b border-rule bg-surface/40">
        <div className="mx-auto max-w-7xl px-5 pb-7 pt-10 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
                <span className="h-px w-8 bg-gold" />
                Trends desk
              </div>
              <h1 className="mt-2 font-serif-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
                What the world is moving on
              </h1>
              <p className="mt-2 max-w-3xl text-[13.5px] leading-6 text-ink-soft">
                Not just the news: launches, developer attention, social platforms and research, side
                by side. Every chart below is drawn from {storyCount.toLocaleString()} archived
                stories and the stored trend boards — nothing is estimated.
              </p>
            </div>
            <div className="text-right">
              <GeoSwitcher active={activeGeo} />
            </div>
          </div>

          {/* The masthead's own reading: what the desk knows right now, before
              any chart. The leading signal is named because it is the answer a
              reader came for — the charts below explain it. */}
          <dl className="mt-6 flex flex-wrap items-baseline gap-x-8 gap-y-3 border-t border-rule pt-4">
            {hot ? (
              <div className="flex items-baseline gap-2">
                <dt className="text-[10px] uppercase tracking-[0.2em] text-gold">Leading signal</dt>
                <dd className="font-serif-display text-[18px] font-semibold text-ink">
                  {hot.topic}
                  <span className="tnum ml-2 text-[13px] font-normal text-ink-soft">
                    {hot.momentum.toFixed(1)}× baseline
                  </span>
                </dd>
              </div>
            ) : null}
            <div className="flex items-baseline gap-2">
              <dt className="text-[10px] uppercase tracking-[0.2em] text-muted">In the window</dt>
              <dd className="tnum text-[13px] font-semibold text-ink-soft">
                {inWindow} stories / 24h
                <span className="ml-2 font-normal text-muted">({filings} topic filings)</span>
              </dd>
            </div>
            <div className="flex items-baseline gap-2">
              <dt className="text-[10px] uppercase tracking-[0.2em] text-muted">Topics tracked</dt>
              <dd className="tnum text-[13px] font-semibold text-ink-soft">
                {colouredTopics.length} · {colouredCategories.length} sections
              </dd>
            </div>
            {geo && activeGeo !== "global" ? (
              <div className="flex items-baseline gap-2">
                <dt className="text-[10px] uppercase tracking-[0.2em] text-gold">Macro-region scope</dt>
                <dd className="text-[12.5px] text-ink-soft">
                  {geo.flag} {geo.label}
                  {geo.regionSummary ? ` (${geo.regionSummary})` : ""} · drives The Wire &amp; History
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      </header>

      {/* The tape: every tracked topic, fastest first, edge to edge. */}
      <TrendTape topics={colouredTopics} stories={stories} board={board ?? undefined} />

      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <div className="grid gap-10 xl:grid-cols-[14rem_minmax(0,1fr)] xl:gap-12">
          <SectionIndex
            items={SECTIONS}
            stats={[
              { label: "Archived", value: storyCount.toLocaleString(), note: "stories" },
              {
                label: "Live board",
                value: board ? `#${board.boardNumber}` : "—",
                note: board ? `${board.items.length} items` : "not compiled",
              },
              {
                label: "Tracked",
                value: `${colouredTopics.length} / ${colouredCategories.length}`,
                note: "topics / sections",
              },
              {
                label: "Window",
                value: `${inWindow}`,
                note: "distinct stories / 24h",
              },
            ]}
          />

          <div className="min-w-0 space-y-14">
            {/* Executive Action Brief: top 3 actionable shifts for builders right now */}
            {executivePlaybook.length > 0 ? (
              <section
                aria-label="Executive Action Brief"
                data-testid="trends-executive-playbook"
                className="rounded-md border border-gold/35 bg-surface p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule pb-3">
                  <div>
                    <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
                      Executive Action Brief · 90-Day Builder Playbook
                    </div>
                    <h2 className="mt-1 font-serif-display text-2xl font-semibold tracking-tight text-ink">
                      Top {executivePlaybook.length} shifts to act on today
                    </h2>
                  </div>
                  <Link
                    href="/ideas"
                    className="rounded-sm border border-gold/45 bg-gold/10 px-3 py-1.5 text-[11.5px] font-semibold text-gold transition hover:bg-gold/20"
                  >
                    ⚡ Explore sparked startup ideas →
                  </Link>
                </div>
                <div className="mt-4 grid gap-4 md:grid-cols-3">
                  {executivePlaybook.map((item) => (
                    <article
                      key={item.key}
                      className="flex flex-col rounded-sm border border-rule bg-surface-2/60 p-4"
                    >
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.14em]">
                        <span className="text-gold tnum">
                          #{item.rank} · {item.category}
                        </span>
                        <span className="rounded-full border border-gold/35 bg-gold/10 px-2 py-0.5 text-[9.5px] text-gold">
                          {item.momentum}
                        </span>
                      </div>
                      <h3 className="mt-2 font-serif-display text-[17px] font-semibold leading-snug text-ink">
                        <Link
                          href={`/trends/${encodeURIComponent(item.key)}?geo=${encodeURIComponent(activeGeo)}`}
                          prefetch={false}
                          className="transition hover:text-gold"
                        >
                          {item.title}
                        </Link>
                      </h3>
                      <p className="mt-2 text-[12px] leading-5 text-ink-soft">
                        <strong className="uppercase tracking-[0.08em] text-gold">
                          Analysis:{" "}
                        </strong>
                        {item.analysis}
                      </p>
                      <p className="mt-1.5 text-[11px] leading-4 text-muted">
                        <strong className="uppercase tracking-[0.08em] text-ink-soft">
                          What We Looked At:{" "}
                        </strong>
                        {item.evidence}
                      </p>
                      <p className="mt-2 text-[12px] leading-5 text-ink-soft">
                        <strong className="uppercase tracking-[0.08em] text-amber-600 dark:text-amber-300">
                          Risk:{" "}
                        </strong>
                        {item.risk}
                      </p>
                      <p className="mt-2 flex-1 text-[12px] leading-5 text-ink">
                        <strong className="uppercase tracking-[0.08em] text-emerald-600 dark:text-emerald-300">
                          Next Move:{" "}
                        </strong>
                        {item.move}
                      </p>
                      <div className="mt-3 flex items-center justify-between border-t border-rule pt-2.5 text-[11px]">
                        <Link
                          href={`/trends/${encodeURIComponent(item.key)}?geo=${encodeURIComponent(activeGeo)}`}
                          prefetch={false}
                          className="font-semibold text-gold underline decoration-gold/40 underline-offset-4 hover:text-indigo"
                        >
                          Deep read →
                        </Link>
                        {item.linkedStoryPath ? (
                          <Link
                            href={item.linkedStoryPath}
                            prefetch={false}
                            className="text-muted underline decoration-rule underline-offset-4 hover:text-ink"
                          >
                            Causal brief ↗
                          </Link>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}

            {/* 0 — Story-Driven Trends & Data Analytics: real storylines, relevant stories, scatter matrix & hard figures */}
            <section id="storylines" className="scroll-mt-24">
              <SectionHead
                index="01"
                kicker={SECTIONS[0].kicker}
                title={SECTIONS[0].title}
                note="Concrete storylines and empirical numbers drawn straight from our assessed stories — not generic category bars."
              />
              <div className="mt-5">
                <StoryDrivenAnalytics
                  storylines={storylines}
                  scatterPoints={scatterPoints}
                  facts={quantitativeFacts}
                  summary={corpusSummary}
                  compact
                />
              </div>
            </section>

            {/* 1 — the board: the day's real stories, each with its own facts.
                Ranked by one documented weight (momentum, reinforced by
                channel corroboration, plus a live-board bonus) and capped at
                two stories per topic, so one running story cannot fill it. */}
            <section id="board" className="scroll-mt-24">
              <SectionHead
                index="02"
                kicker={SECTIONS[1].kicker}
                title={SECTIONS[1].title}
                note="One real story per card, with its picture and its own facts: what happened, the concrete points, why it matters — then the measured reasons it is here. At most two stories from any one topic."
              />
              <div className="mt-5">
                <StoryBoard stories={stories} topics={colouredTopics} board={board} />
              </div>
            </section>

            {adSense.enabled && adSense.clientId && adSense.slots.leaderboard ? (
              <GoogleAdSlot
                clientId={adSense.clientId}
                slotId={adSense.slots.leaderboard}
                format="auto"
              />
            ) : null}

            {/* 2 — the wire, set as a front page. TrendingNow brings its own
                header (board number, age, countdown), so no section head. */}
            <section id="wire" className="scroll-mt-24">
              <TrendingNow geo={activeGeo} geoMeta={geo} />
            </section>

            {/* 3 — the channels: products, social, code and research as
                first-class desks, tiles sized by the day's real volume. */}
            <section id="channels" className="scroll-mt-24">
              <SectionHead
                index="03"
                kicker={SECTIONS[3].kicker}
                title={SECTIONS[3].title}
                note="Five fixed channels, one story each, so nothing is counted twice — and the busiest desk takes the widest tile."
              />
              <div className="mt-5">
                <ChannelDesks stories={stories} />
              </div>
            </section>

            {/* 4 — momentum in detail: the instruments the stories cannot say,
                then the instrument strip, then the ledger. */}
            <section id="momentum" className="scroll-mt-24">
              <SectionHead
                index="04"
                kicker={SECTIONS[4].kicker}
                title={SECTIONS[4].title}
                note="Each row is one topic or desk: today against its usual day, on one shared ruler."
              />

              <div className="mt-5">
                <BoardInstruments stories={stories} topics={colouredTopics} boards={snapshot} geo={activeGeo} />
              </div>

              {colouredTopics.length > 0 ? (
                <div className="mt-5">
                  <InstrumentFrame caption="The instrument board" className="p-3">
                    <div className="grid grid-cols-2 gap-y-4 divide-x divide-rule pt-4 sm:grid-cols-4">
                      {colouredTopics.slice(0, 4).map((entry) => (
                        <Dial
                          key={entry.topic}
                          value={entry.momentum}
                          max={5}
                          decimals={1}
                          suffix="×"
                          label={entry.topic}
                          sub={`${entry.recent} stories / 24h`}
                        />
                      ))}
                    </div>
                  </InstrumentFrame>
                </div>
              ) : null}

              <div className="mt-5">
                <ObservatoryToggle
                  stars={starTopics}
                  edges={constellationEdges}
                  list={
                    <MomentumLedger topics={colouredTopics} categories={colouredCategories} />
                  }
                />
              </div>
            </section>

            {/* 5 — cross-story themes: one headline can't say it, a thesis can. */}
            <section id="themes" className="scroll-mt-24">
              <SectionHead
                index="05"
                kicker={SECTIONS[5].kicker}
                title={SECTIONS[5].title}
                note="When several live stories point at the same shift, the desk writes the thesis."
              />
              {shownThemes.length > 0 ? (
                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                  {/* Featured thesis, then complete rows of two — when total is even
                      (2 or 4), span the last card full-width too so there is never an
                      orphan empty half-row beside it. */}
                  {shownThemes.map((theme, index) => {
                    const spanFull =
                      index === 0 || (shownThemes.length % 2 === 0 && index === shownThemes.length - 1);
                    return (
                    <article
                      key={theme.key}
                      className={`paper-card p-5 ${spanFull ? "lg:col-span-2" : ""}`}
                    >
                      <div
                        className={`${spanFull ? "grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" : ""}`}
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="inline-flex items-center gap-2 font-serif-display text-lg font-semibold text-ink">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ background: topicColor(theme.topic as Topic) }}
                              />
                              {theme.topic}
                            </h3>
                            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted">
                              {theme.storyIds.length} stories ·{" "}
                              {theme.model === "deterministic" ? "assembled" : "synthesized"}
                            </span>
                          </div>
                          <p
                            className={`mt-2.5 leading-6 text-ink ${spanFull ? "text-[15.5px]" : "text-[14px]"}`}
                          >
                            {theme.thesis}
                          </p>
                          {spanFull ? null : (
                            <ThemeLinks storyIds={theme.storyIds} titles={storyTitleById} />
                          )}
                        </div>
                        <div>
                          {theme.implications.length > 0 ? (
                            <ul className="space-y-1.5">
                              {theme.implications.map((implication, i) => (
                                <li key={i} className="flex gap-2 text-[13px] leading-5 text-ink-soft">
                                  <span className="text-gold">◆</span>
                                  <span>{implication}</span>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                          {theme.watchScenario ? (
                            <p className="mt-3 rounded-sm border border-dashed border-gold/50 bg-gold/[0.06] p-3 text-[12.5px] leading-5 text-ink">
                              <span className="font-semibold uppercase tracking-[0.12em] text-gold">
                                Watch:{" "}
                              </span>
                              {theme.watchScenario}
                            </p>
                          ) : null}
                          {spanFull ? <ThemeLinks storyIds={theme.storyIds} titles={storyTitleById} /> : null}
                        </div>
                      </div>
                    </article>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-5 rounded-md border border-dashed border-rule bg-surface p-6 text-sm text-muted">
                  No themes synthesized yet — the engine writes one whenever 2+ recent stories share
                  a primary section. It runs automatically after each ingest tick.
                </p>
              )}
            </section>

            {/* 6 — the history: dense board movement, or full 7d topic volume trajectories. */}
            {hasDenseRankTimeline || topicVolumeSeries.length > 0 ? (
              <section id="history" className="scroll-mt-24">
                <SectionHead
                  index="06"
                  kicker={SECTIONS[6].kicker}
                  title={SECTIONS[6].title}
                  note={
                    hasDenseRankTimeline
                      ? "One line per current entry, drawn from the stored board snapshots."
                      : "Daily volume trajectories for the top accelerating topics across the last 7 days."
                  }
                />
                <div className="mt-5 space-y-5">
                  {hasDenseRankTimeline ? (
                    <InstrumentFrame
                      caption={`Rank across the last ${timeline.boards} boards`}
                      className="p-5"
                    >
                      <div className="pt-4">
                        <RankTimeline series={activeTimelineSeries} boards={timeline.boards} />
                      </div>
                    </InstrumentFrame>
                  ) : (
                    <InstrumentFrame caption="7-day topic volume trajectory" className="p-5">
                      <div className="pt-4">
                        <TopicVolumeTimeline series={topicVolumeSeries} />
                      </div>
                    </InstrumentFrame>
                  )}
                </div>
              </section>
            ) : null}
          </div>
        </div>
      </div>
    </main>
  );
}

function ThemeLinks({
  storyIds,
  titles,
}: {
  storyIds: readonly string[];
  titles: ReadonlyMap<string, string>;
}) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5 border-t border-rule pt-3">
      {storyIds.map((id) => {
        const raw = titles.get(id);
        const label = raw ? (raw.length > 48 ? `${raw.slice(0, 47)}…` : raw) : "source story";
        return (
          <Link
            key={id}
            href={storyPath({ id, title: raw })}
            prefetch={false}
            title={raw ?? id}
            className="text-[12px] text-indigo underline decoration-gold/40 underline-offset-4 transition hover:text-gold"
          >
            {label} →
          </Link>
        );
      })}
    </div>
  );
}

function SectionHead({
  index,
  kicker,
  title,
  note,
}: {
  index: string;
  kicker: string;
  title: string;
  note: string;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-rule pb-3">
      <div className="flex items-baseline gap-3">
        <span className="tnum font-serif-display text-[22px] font-semibold leading-none text-gold/60">
          {index}
        </span>
        <div>
          <div className="text-[10.5px] uppercase tracking-[0.24em] text-gold">{kicker}</div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
            {title}
          </h2>
        </div>
      </div>
      <p className="max-w-xl text-[11.5px] leading-5 text-muted">{note}</p>
    </div>
  );
}
