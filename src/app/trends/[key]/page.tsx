import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { GeoSwitcher } from "@/components/trends/GeoSwitcher";
import { WorldReactions } from "@/components/perspectives/WorldReactions";
import { readTrendBoard, readTrendHistory, trendPerspectiveId, trendPerspectiveIdParts, type TrendBoard, type TrendItem } from "@/lib/trendPulseStore";
import { readTrendPerspective } from "@/lib/trendPerspectives";
import { readArchiveStories } from "@/lib/storyArchive";
import { readIdeas } from "@/lib/ideaStore";
import { ideaConvictionScore } from "@/lib/ideaQuality";
import { ideaPath } from "@/lib/ideaSlug";
import { storyPath } from "@/lib/storySlug";
import { extractQuantitativeFacts } from "@/lib/storyTrendAnalytics";
import { distillStoryBrief } from "@/lib/storyBrief";
import { reviewedEdgesForStory } from "@/lib/edgeConfirm";
import { geoById } from "@/lib/trendGeos";
import { JsonLd } from "@/components/JsonLd";
import { absUrl } from "@/lib/siteUrl";

/**
 * The trend deep-read page: /trends/<key>?geo=<edition> (plan §10).
 *
 * One inducted trend gets the full treatment the news desk gets: what is
 * trending (board summary + its rank movement across recent boards), the
 * "What the world is saying" perspectives room (YouTube witnesses + Reddit
 * thread, stance clusters, cross-language tensions, honesty labels), our own
 * related coverage, and its story-graph edges.
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = {
  params: Promise<{ key: string }>;
  searchParams: Promise<{ geo?: string }>;
};

function trendPageClock(): number {
  return Date.now();
}

function decodeKey(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

async function findItemOnBoards(key: string, geo: string): Promise<{ item: TrendItem; board: TrendBoard } | null> {
  const current = await readTrendBoard(geo);
  const found = current?.items.find((i) => i.key === key);
  if (current && found) return { item: found, board: current };
  // Fell off the current board — look through recent snapshots so old links keep working.
  const history = await readTrendHistory(geo, 12);
  for (const board of history) {
    const hit = board.items.find((i) => i.key === key);
    if (hit) return { item: hit, board };
  }
  return null;
}

function titleCaseSlug(raw: string): string {
  return raw
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
}

const EDGE_STOP = new Set([
  "with", "from", "that", "this", "into", "over", "after", "about", "more", "what", "when", "where", "will", "have", "been", "their", "your", "says", "said",
]);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { key: raw } = await params;
  const key = decodeKey(raw);
  const label = titleCaseSlug(key);
  return {
    title: `${label} — What the World Is Saying — Navigators Insights`,
    description: "The trending topic's deep read: witness videos, public commentary by stance, and our coverage.",
    // Indexable: these are real deep-reads, and the junk that used to fill the
    // board is filtered at the collector now (see `trendHygiene`), which is a
    // better place to fix it than a robots directive.
    alternates: { canonical: `/trends/${raw}` },
  };
}

export default async function TrendDetailPage({ params, searchParams }: Props) {
  const { key: raw } = await params;
  const sp = await searchParams;
  const geoParam = (sp.geo ?? "global").toLowerCase();
  const key = decodeKey(raw);

  const geoMeta = geoById(geoParam);
  const geo = geoMeta?.id ?? geoParam;

  const hit = await findItemOnBoards(key, geo);
  const record = await readTrendPerspective(key, geo);

  if (!hit && !record) {
    // Not on the board and never captured — honest 404, no fake room.
    notFound();
  }

  const item = hit?.item;
  const board = hit?.board;
  const recordId = trendPerspectiveId(key, geo);
  const parts = trendPerspectiveIdParts(recordId);

  // Our own coverage: the board's cross-links, else a token search over the archive.
  const [stories, allIdeas] = await Promise.all([readArchiveStories(), readIdeas()]);
  const linkedStories = (item?.storyIds ?? [])
    .map((id) => stories.find((s) => s.id === id))
    .filter((s): s is NonNullable<typeof s> => !!s);
  const fallbackStories = linkedStories.length === 0
    ? stories
        .filter((s) => {
          const hay = `${s.title} ${(s.enrichment?.entities ?? []).join(" ")}`.toLowerCase();
          const tokens = key.toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length > 3);
          return tokens.some((t) => hay.includes(t));
        })
        .slice(0, 6)
    : [];
  const matchedCoverage = [...linkedStories, ...fallbackStories].slice(0, 6);
  const matchedIds = new Set(matchedCoverage.map((s) => s.id));
  const matchedIdeas = allIdeas
    .filter((i) => matchedIds.has(i.storyId))
    .sort((a, b) => ideaConvictionScore(b) - ideaConvictionScore(a))
    .slice(0, 4);
  const trendFacts = extractQuantitativeFacts(matchedCoverage, 4);
  const nowClock = trendPageClock();
  const sevenDayCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const s of matchedCoverage) {
    const ageDays = Math.floor(Math.max(0, nowClock - s.publishedAt) / 86_400_000);
    if (ageDays < 7) sevenDayCounts[6 - ageDays] += 1;
  }
  const maxDayCount = Math.max(1, ...sevenDayCounts);

  // Story-graph edges: reuse the reviewed-edge renderer against the top linked story,
  // filtered strictly to edges whose target shares a meaningful token with this trend.
  const anchor = linkedStories[0] ?? null;
  const rawEdges = anchor ? await reviewedEdgesForStory(anchor, stories, 5) : [];
  const storyById = new Map(stories.map((s) => [s.id, s]));
  const trendTokens = (item?.title ?? key)
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 3 && !EDGE_STOP.has(t));
  const edges = rawEdges.filter((e) => {
    if (anchor && e.to === anchor.id) return false;
    const target = storyById.get(e.to);
    if (!target || trendTokens.length === 0) return false;
    const hay = `${target.title} ${(target.enrichment?.entities ?? []).join(" ")}`.toLowerCase();
    return trendTokens.some((tok) => hay.includes(tok));
  });
  const edgeStories = new Map(
    stories
      .filter((s) => edges.some((e) => e.to === s.id))
      .map((s) => [s.id, { id: s.id, title: s.title, url: s.url, publishedAt: s.publishedAt }]),
  );

  // Rank movement across recent boards for this key.
  const history = await readTrendHistory(geo, 12);
  const rankTrail: { boardNumber: number; rank: number; when: number }[] = history
    .map((b) => {
      const at = b.items.find((i) => i.key === key);
      return at ? { boardNumber: b.boardNumber, rank: at.rank, when: b.generatedAt } : null;
    })
    .filter((x): x is { boardNumber: number; rank: number; when: number } => !!x)
    .slice(0, 6);

  const rankNow = item?.rank;
  const rankTrailAsc = [{ boardNumber: board?.boardNumber ?? 0, rank: rankNow ?? 0, when: board?.generatedAt ?? 0 }, ...rankTrail].filter(
    (x) => x.rank > 0,
  );

  const trendTitle = item?.title ?? titleCaseSlug(key);
  const anchorBrief = anchor ? distillStoryBrief(anchor) : null;
  const evidenceItems: string[] = (() => {
    if (item?.evidenceNotes && item.evidenceNotes.length > 0) return item.evidenceNotes;
    const out: string[] = [];
    if (item) {
      const m = item.mentions;
      const parts = [
        m.google ? `Google Search Trends (${m.google.toLocaleString("en-US")})` : null,
        m.gnews ? `Regional Google News (${m.gnews.toLocaleString("en-US")})` : null,
        m.wikipedia ? `Wikipedia Pageviews (${m.wikipedia.toLocaleString("en-US")})` : null,
        m.hackernews ? `Hacker News (${m.hackernews.toLocaleString("en-US")})` : null,
        m.newsnow ? `Product Hunt / GitHub / Steam (${m.newsnow.toLocaleString("en-US")})` : null,
        m.reddit ? `Reddit (${m.reddit.toLocaleString("en-US")})` : null,
        m.youtube ? `YouTube (${m.youtube.toLocaleString("en-US")})` : null,
        m.archive ? `Story Archive (${m.archive.toLocaleString("en-US")})` : null,
      ].filter(Boolean);
      if (parts.length > 0) {
        out.push(`Live collector signals examined: ${parts.join(", ")}.`);
      }
      out.push(
        `Ranked #${item.rank} (${item.momentum}) on ${geoMeta ? `${geoMeta.label} (${geoMeta.id})` : geo.toUpperCase()} board #${board?.boardNumber ?? 1}.`,
      );
    }
    if (linkedStories.length > 0) {
      out.push(
        `Cross-linked to ${linkedStories.length} primary archive stor${linkedStories.length === 1 ? "y" : "ies"} (${linkedStories.map((s) => s.title.slice(0, 60)).join("; ")}).`,
      );
    }
    if (anchorBrief?.whatWeLookedAt.length) {
      out.push(anchorBrief.whatWeLookedAt[0]);
    }
    return out.slice(0, 4);
  })();
  const deepAnalysis =
    item?.analysis ??
    [
      item?.summary,
      item?.whyNow,
      anchorBrief?.whyItCouldSucceed ??
        (item
          ? `Tracking ${trendTitle} under ${item.category} in ${geoMeta?.label ?? geo.toUpperCase()} highlights where real-time search, news, and practitioner momentum are converging over the next 90 days.`
          : null),
    ]
      .filter(Boolean)
      .join(" ");
  const trendUrl = absUrl(`/trends/${raw}`);
  const trendLd = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: trendTitle,
      description: item?.summary || `Live trend deep read and founder coverage for ${trendTitle}.`,
      url: trendUrl,
      datePublished: new Date(board?.generatedAt ?? trendPageClock()).toISOString(),
      publisher: { "@type": "Organization", name: "Navigators Insights", url: absUrl("/") },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: "Trends", item: absUrl("/trends") },
        { "@type": "ListItem", position: 3, name: trendTitle, item: trendUrl },
      ],
    },
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={trendLd} />
      <SiteNav />

      <header className="border-b border-rule bg-navy-deep text-white">
        <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
          <div className="flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
            <Link href={`/trends?geo=${encodeURIComponent(geo)}`} className="hover:text-white">
              ← The Wire
            </Link>
            <span className="h-px w-8 bg-gold" />
            <span>Deep read · {geoMeta ? `${geoMeta.flag} ${geoMeta.label}` : geo.toUpperCase()}</span>
          </div>
          <h1 className="mt-3 font-serif-display text-4xl font-semibold leading-tight tracking-tight md:text-5xl">
            {item?.title ?? titleCaseSlug(key)}
          </h1>
          {item ? (
            <p className="mt-3 max-w-3xl text-[15px] leading-7 text-white/80">{item.summary}</p>
          ) : null}
          {item ? (
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="tnum rounded-full bg-gold/20 px-2.5 py-1 font-semibold uppercase tracking-[0.1em] text-gold">
                #{item.rank} on board #{board?.boardNumber ?? "?"}
              </span>
              <span className="rounded-full border border-white/30 px-2.5 py-1 uppercase tracking-[0.1em] text-white/80">
                {item.category}
              </span>
              <span className="rounded-full border border-white/30 px-2.5 py-1 uppercase tracking-[0.1em] text-white/80">
                {item.momentum}
              </span>
              {item.mentions.reddit ? (
                <span className="tnum rounded-full border border-white/30 px-2.5 py-1 text-white/80">Reddit · {item.mentions.reddit}</span>
              ) : null}
              {item.mentions.youtube ? (
                <span className="tnum rounded-full border border-white/30 px-2.5 py-1 text-white/80">YouTube · {item.mentions.youtube}</span>
              ) : null}
              {item.mentions.newsnow ? (
                <span className="tnum rounded-full border border-white/30 px-2.5 py-1 text-white/80">PH/GitHub/Steam · {item.mentions.newsnow}</span>
              ) : null}
            </div>
          ) : null}
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
        <GeoSwitcher active={geo} hrefFor={(g: string) => `/trends/${encodeURIComponent(key)}?geo=${encodeURIComponent(g)}`} />

        {/* Why now + rank trail */}
        <section className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="paper-card p-5 md:col-span-2">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
              Deep Signal Analysis &amp; What We Looked At
            </h2>
            {deepAnalysis ? (
              <p className="mt-2.5 text-[14.5px] leading-7 text-ink">{deepAnalysis}</p>
            ) : null}
            {item?.whyNow && !deepAnalysis.includes(item.whyNow) ? (
              <p className="mt-3 border-l-2 border-gold/60 pl-3 text-[13.5px] leading-6 text-ink-soft">
                <strong className="uppercase tracking-[0.08em] text-gold">Why now: </strong>
                {item.whyNow}
              </p>
            ) : null}
            {evidenceItems.length > 0 ? (
              <div className="mt-4 rounded-sm border border-rule bg-surface-2/60 p-3.5">
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
                  What We Looked At (Evidence &amp; Collector Signals)
                </div>
                <ul className="mt-2 space-y-1.5">
                  {evidenceItems.map((note, idx) => (
                    <li key={idx} className="flex gap-2 text-[12.5px] leading-5 text-ink-soft">
                      <span aria-hidden className="text-gold">•</span>
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
          <div className="paper-card p-5">
            <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">Rank trail</h2>
            {rankTrailAsc.length > 1 ? (
              <ol className="mt-2 space-y-1.5">
                {rankTrailAsc.slice(0, 6).map((r, i) => (
                  <li key={i} className="tnum flex items-baseline justify-between gap-3 text-[13px] text-ink-soft">
                    <span>board #{r.boardNumber}</span>
                    <span className="font-serif-display text-base text-ink">#{r.rank}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-2 text-[13px] text-muted">First appearance — no trail yet.</p>
            )}
          </div>
        </section>

        {/* The perspectives room — same component as story pages */}
        <WorldReactions record={record} edges={edges} edgeStories={edgeStories} />

        {/* Our coverage + 7-day story velocity & sparked opportunities */}
        {matchedCoverage.length > 0 ? (
          <section className="mt-8 space-y-5">
            <div className="paper-card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
                  7-Day Story Velocity &amp; Extracted Figures
                </h2>
                <span className="text-[11px] text-muted tnum">
                  {matchedCoverage.length} relevant archived {matchedCoverage.length === 1 ? "story" : "stories"}
                </span>
              </div>
              <div className="mt-4 flex items-end gap-2">
                {sevenDayCounts.map((count, idx) => (
                  <div key={idx} className="flex flex-1 flex-col items-center gap-1">
                    <span className="text-[10px] font-semibold text-ink tnum">{count}</span>
                    <div className="flex h-16 w-full items-end rounded-sm bg-surface-3 p-0.5">
                      <div
                        className="w-full rounded-sm bg-gold"
                        style={{
                          height: count === 0 ? "8%" : `${Math.max(20, Math.round((count / maxDayCount) * 100))}%`,
                          opacity: count === 0 ? 0.25 : 0.9,
                        }}
                      />
                    </div>
                    <span className="text-[9.5px] text-muted">{idx === 6 ? "Today" : `D-${6 - idx}`}</span>
                  </div>
                ))}
              </div>
              {trendFacts.length > 0 ? (
                <div className="mt-4 grid gap-2 border-t border-rule pt-4 sm:grid-cols-2">
                  {trendFacts.map((fact) => (
                    <Link
                      key={fact.id}
                      href={fact.storyHref}
                      className="rounded-sm border border-rule bg-surface-2/50 p-3 transition hover:border-gold"
                    >
                      <div className="font-serif-display text-lg font-bold text-gold-ink tnum">
                        {fact.figure}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12px] text-ink-soft">
                        {fact.contextClause}
                      </p>
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>

            <div>
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
                Relevant Stories Driving This Trend
              </h2>
              <ul className="mt-3 grid gap-3 sm:grid-cols-2">
                {matchedCoverage.map((s) => (
                  <li key={s.id} className="paper-card p-4">
                    <Link
                      href={storyPath(s)}
                      className="text-[14px] font-medium leading-6 text-ink hover:text-indigo"
                    >
                      {s.title}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-5 text-muted">
                      {s.enrichment?.summary ?? s.summary}
                    </p>
                  </li>
                ))}
              </ul>
            </div>

            {matchedIdeas.length > 0 ? (
              <div>
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-700 dark:text-emerald-300">
                  Sparked Startup &amp; Business Opportunities
                </h2>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {matchedIdeas.map((idea) => (
                    <Link
                      key={idea.id}
                      href={ideaPath(idea)}
                      className="paper-card paper-card-hover block p-4"
                    >
                      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-300 tnum">
                        Conviction {ideaConvictionScore(idea)}/100
                      </div>
                      <div className="mt-1 font-serif-display text-base font-semibold text-ink">
                        {idea.title}
                      </div>
                      <p className="mt-1 line-clamp-2 text-[12px] text-muted">{idea.problem}</p>
                    </Link>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {/* Provenance */}
        <p className="mt-8 border-t border-rule pt-4 text-[11px] leading-5 text-muted">
          Record <span className="tnum">{recordId}</span>
          {parts ? ` · edition ${parts.geo.toUpperCase()}` : ""} · comments are capped public snippets with links back to their
          source threads; quotes render only after moderation
          {record?.model ? ` · synthesis via ${record.model}` : " · synthesis pending"}
          {board ? ` · board generated ${new Date(board.generatedAt).toLocaleString()}` : ""}
          {" · "}<Link href={`/search?q=${encodeURIComponent(key.replace(/-/g, " "))}`} className="underline hover:text-ink">search this topic</Link>
        </p>
      </div>
    </main>
  );
}
