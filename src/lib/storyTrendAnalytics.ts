import { categoryColor, primaryCategory } from "./categories";
import { ideaConvictionScore } from "./ideaQuality";
import { ideaPath } from "./ideaSlug";
import { isConsumerFluff } from "./relevance";
import { storyPath } from "./storySlug";
import type { TrendBoard } from "./trendPulseStore";
import { SOURCES, type GeneratedIdea, type NewsCategory, type ReportEvent } from "./types";

/**
 * Story-Driven Trend Analytics & Quantitative Corpus Engine (pure & deterministic).
 *
 * Replaces abstract category-only charts with concrete Storylines (relevant-story
 * clusters), 2D Impact × Velocity scatter coordinates, a Desk × Time-Window
 * Acceleration Heatmap, and "By The Numbers" hard empirical facts extracted
 * straight from archived dispatches.
 */

export type AnalyticsDomain =
  | "All"
  | "Tech & AI"
  | "Markets & Money"
  | "Gov & Policy"
  | "Jobs & Business"
  | "Demographics & Data"
  | "Science & Climate";

export interface StorylineStoryRef {
  id: string;
  title: string;
  href: string;
  sourceLabel: string;
  publishedAt: number;
  impactScore: number;
}

export interface StorylineIdeaRef {
  id: string;
  title: string;
  href: string;
  conviction: number;
}

export interface StorylineTrend {
  id: string;
  title: string;
  desk: NewsCategory;
  domain: Exclude<AnalyticsDomain, "All">;
  color: string;
  trendHref?: string;
  storyCount: number;
  corroboratingSources: string[];
  avgImpact: number;
  momentumScore: number;
  /** Daily count across last 7 UTC days, oldest first. */
  dailyCounts: number[];
  relevantStories: StorylineStoryRef[];
  sparkedIdeas: StorylineIdeaRef[];
}

export interface StoryScatterPoint {
  id: string;
  title: string;
  href: string;
  sourceLabel: string;
  desk: NewsCategory;
  domain: Exclude<AnalyticsDomain, "All">;
  color: string;
  /** X-axis: Impact & Founder Relevance (40–100). */
  impact: number;
  /** Y-axis: Velocity & Cross-Source Corroboration (0–100). */
  velocity: number;
  corroboration: number;
  ideasCount: number;
  publishedAt: number;
  summary: string;
}

export interface QuantitativeFact {
  id: string;
  figure: string;
  contextClause: string;
  desk: NewsCategory;
  domain: Exclude<AnalyticsDomain, "All">;
  color: string;
  sourceLabel: string;
  storyTitle: string;
  storyHref: string;
  publishedAt: number;
}

export interface DomainHeatmapRow {
  desk: NewsCategory;
  color: string;
  count6h: number;
  count24h: number;
  count3d: number;
  count7d: number;
  /** 24h velocity vs 7-day daily average. */
  acceleration: number;
  positive: number;
  neutral: number;
  negative: number;
}

export interface CorpusAnalyticsSummary {
  stories24h: number;
  corroboratedCount: number;
  quantitativeCount: number;
  ideasCount: number;
  sentiment: { positive: number; neutral: number; negative: number };
}

const DAY_MS = 86_400_000;
const TOKEN_STOP = new Set([
  "with", "from", "that", "this", "into", "over", "after", "about", "more",
  "what", "when", "where", "will", "have", "been", "their", "your", "says",
  "said", "than", "also", "just", "first", "could", "would", "should", "after",
  "before", "under", "while", "between", "amid", "report", "reports", "update",
  "million", "billion", "percent", "market", "global", "world", "years", "year",
]);

export function analyticsDomainForDesk(desk: NewsCategory): Exclude<AnalyticsDomain, "All"> {
  switch (desk) {
    case "AI":
    case "Software & Dev":
    case "Cybersecurity":
    case "Fraud & User Safety":
    case "Robotics & Makers":
    case "Consumer Tech":
    case "Gaming":
      return "Tech & AI";
    case "Stocks & Markets":
    case "Commodities & Trade":
    case "Web3 & Crypto":
    case "Business & Finance":
      return "Markets & Money";
    case "Politics":
    case "US Domestic":
    case "State Domestic":
    case "International":
    case "Religion & Culture":
      return "Gov & Policy";
    case "Jobs & Careers":
    case "Business Opportunities":
    case "Insurance & Industries":
    case "Startups & Products":
    case "Motivation & Mindset":
      return "Jobs & Business";
    case "Data & Analytics":
    case "Demographics & Migration":
      return "Demographics & Data";
    case "Research":
    case "Cosmos & Discoveries":
    case "Biotech & Health":
    case "Climate & Energy":
    case "Space":
    default:
      return "Science & Climate";
  }
}

function significantTokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 4 && !TOKEN_STOP.has(t) && !/^\d+$/.test(t));
}

function sevenDayHistogram(stories: readonly ReportEvent[], now: number): number[] {
  const buckets = [0, 0, 0, 0, 0, 0, 0];
  for (const s of stories) {
    const ageDays = Math.floor(Math.max(0, now - s.publishedAt) / DAY_MS);
    if (ageDays < 7) {
      buckets[6 - ageDays] += 1;
    }
  }
  return buckets;
}

function collectSources(stories: readonly ReportEvent[]): string[] {
  const labels = new Set<string>();
  for (const s of stories) {
    labels.add(SOURCES[s.source]?.label ?? s.source);
    for (const extra of s.alsoOn ?? []) {
      labels.add(SOURCES[extra]?.label ?? extra);
    }
  }
  return [...labels];
}

function makeStoryRef(s: ReportEvent): StorylineStoryRef {
  return {
    id: s.id,
    title: s.title,
    href: storyPath(s),
    sourceLabel: SOURCES[s.source]?.label ?? s.source,
    publishedAt: s.publishedAt,
    impactScore: s.enrichment?.impactScore ?? 58,
  };
}

function buildStorylineEntry(
  id: string,
  title: string,
  clusterStories: ReportEvent[],
  ideasByStoryId: ReadonlyMap<string, GeneratedIdea[]>,
  now: number,
  trendHref?: string,
): StorylineTrend {
  const ordered = [...clusterStories].sort(
    (a, b) =>
      (b.enrichment?.impactScore ?? 55) - (a.enrichment?.impactScore ?? 55) ||
      b.publishedAt - a.publishedAt,
  );
  const lead = ordered[0]!;
  const desk = primaryCategory(lead.categories);
  const corroboratingSources = collectSources(ordered);
  const avgImpact = Math.round(
    ordered.reduce((sum, s) => sum + (s.enrichment?.impactScore ?? 58), 0) / ordered.length,
  );
  const recent24h = ordered.filter((s) => now - s.publishedAt <= DAY_MS).length;
  const momentumScore = Math.min(
    100,
    Math.round(
      avgImpact * 0.45 +
        Math.min(30, corroboratingSources.length * 9) +
        Math.min(25, ordered.length * 6 + recent24h * 5),
    ),
  );

  const sparkedMap = new Map<string, StorylineIdeaRef>();
  for (const s of ordered) {
    for (const idea of ideasByStoryId.get(s.id) ?? []) {
      if (!sparkedMap.has(idea.id)) {
        sparkedMap.set(idea.id, {
          id: idea.id,
          title: idea.title,
          href: ideaPath(idea),
          conviction: ideaConvictionScore(idea),
        });
      }
    }
  }

  return {
    id,
    title,
    desk,
    domain: analyticsDomainForDesk(desk),
    color: categoryColor(desk),
    trendHref,
    storyCount: ordered.length,
    corroboratingSources,
    avgImpact,
    momentumScore,
    dailyCounts: sevenDayHistogram(ordered, now),
    relevantStories: ordered.slice(0, 4).map(makeStoryRef),
    sparkedIdeas: [...sparkedMap.values()]
      .sort((a, b) => b.conviction - a.conviction)
      .slice(0, 2),
  };
}

export function buildStorylineTrends(
  stories: readonly ReportEvent[],
  board: TrendBoard | null,
  ideas: readonly GeneratedIdea[] = [],
  now = Date.now(),
  limit = 10,
): StorylineTrend[] {
  const cleanStories = stories.filter(
    (s) => s.title && !isConsumerFluff(s.title, s.excerpt),
  );
  const storyById = new Map(cleanStories.map((s) => [s.id, s]));
  const ideasByStoryId = new Map<string, GeneratedIdea[]>();
  for (const idea of ideas) {
    const arr = ideasByStoryId.get(idea.storyId) ?? [];
    arr.push(idea);
    ideasByStoryId.set(idea.storyId, arr);
  }

  const storylines: StorylineTrend[] = [];
  const usedStoryIds = new Set<string>();

  // 1) Map live TrendBoard items directly onto their matching archive stories.
  for (const item of board?.items ?? []) {
    const matched = new Map<string, ReportEvent>();
    for (const sid of item.storyIds ?? []) {
      const s = storyById.get(sid);
      if (s) matched.set(s.id, s);
    }
    const itemTokens = significantTokens(item.title);
    if (itemTokens.length > 0 && matched.size < 4) {
      for (const s of cleanStories) {
        if (matched.has(s.id)) continue;
        const hay = `${s.title} ${(s.enrichment?.entities ?? []).join(" ")}`.toLowerCase();
        const hits = itemTokens.filter((t) => hay.includes(t)).length;
        if (hits >= Math.min(2, itemTokens.length)) {
          matched.set(s.id, s);
          if (matched.size >= 6) break;
        }
      }
    }
    if (matched.size > 0) {
      const arr = [...matched.values()];
      for (const s of arr) usedStoryIds.add(s.id);
      storylines.push(
        buildStorylineEntry(
          `board-${item.key}`,
          item.title,
          arr,
          ideasByStoryId,
          now,
          `/trends/${encodeURIComponent(item.key)}`,
        ),
      );
    }
  }

  // 2) Cluster remaining recent archive stories (7d) by shared entity / token signature.
  const recentPool = cleanStories
    .filter((s) => !usedStoryIds.has(s.id) && now - s.publishedAt <= 7 * DAY_MS)
    .sort(
      (a, b) =>
        (b.enrichment?.impactScore ?? 55) - (a.enrichment?.impactScore ?? 55) ||
        b.publishedAt - a.publishedAt,
    );

  const entityBuckets = new Map<string, ReportEvent[]>();
  for (const s of recentPool) {
    const entities = (s.enrichment?.entities ?? [])
      .map((e) => e.trim())
      .filter((e) => e.length >= 3 && e.length <= 36);
    const primaryEntity = entities[0];
    if (primaryEntity) {
      const key = primaryEntity.toLowerCase();
      const list = entityBuckets.get(key) ?? [];
      list.push(s);
      entityBuckets.set(key, list);
    }
  }

  const clusteredEntities = [...entityBuckets.entries()]
    .filter(([, list]) => list.length >= 2)
    .sort((a, b) => b[1].length - a[1].length);

  for (const [key, list] of clusteredEntities) {
    if (storylines.length >= limit) break;
    const freshList = list.filter((s) => !usedStoryIds.has(s.id));
    if (freshList.length < 2) continue;
    for (const s of freshList) usedStoryIds.add(s.id);
    const lead = freshList[0]!;
    const entityLabel =
      lead.enrichment?.entities?.find((e) => e.toLowerCase() === key) ?? key;
    const headlineTitle = `${entityLabel}: ${lead.title.length > 72 ? `${lead.title.slice(0, 71)}…` : lead.title}`;
    storylines.push(
      buildStorylineEntry(`entity-${key}`, headlineTitle, freshList, ideasByStoryId, now),
    );
  }

  // 3) Fill remaining slots with highest-corroboration / highest-impact standalone stories.
  if (storylines.length < limit) {
    const remaining = cleanStories
      .filter((s) => !usedStoryIds.has(s.id))
      .sort((a, b) => {
        const corrobDiff = (b.alsoOn?.length ?? 0) - (a.alsoOn?.length ?? 0);
        if (corrobDiff !== 0) return corrobDiff;
        const impDiff = (b.enrichment?.impactScore ?? 55) - (a.enrichment?.impactScore ?? 55);
        return impDiff !== 0 ? impDiff : b.publishedAt - a.publishedAt;
      });
    for (const s of remaining) {
      if (storylines.length >= limit) break;
      usedStoryIds.add(s.id);
      storylines.push(
        buildStorylineEntry(`story-${s.id}`, s.title, [s], ideasByStoryId, now),
      );
    }
  }

  return storylines
    .sort(
      (a, b) =>
        b.storyCount - a.storyCount ||
        b.corroboratingSources.length - a.corroboratingSources.length ||
        b.momentumScore - a.momentumScore,
    )
    .slice(0, limit);
}

const QUANT_FIGURE_RE =
  /(?:[\$\u20ac\u00a3]\s?\d[\d.,]*\s?(?:[BMKT]\b|billion|million|trillion|thousand)?|[+-]?\d+(?:\.\d+)?%|\b\d{1,3}(?:,\d{3})+\s*(?:jobs?|workers?|visas?|migrants?|people|users?|employees?|gpus?|barrels?|homes?|mw|gw)\b|\b\d+(?:\.\d+)?\s*(?:million|billion|trillion)\s*(?:people|workers|jobs|visas|barrels|tons|users|dollars)?\b|\b\d+(?:\.\d+)?x\b)/i;

const BARE_YEAR_OR_VERSION_RE = /^(?:19\d\d|20[0-3]\d|v?\d+\.\d+)$/i;

export function extractQuantitativeFacts(
  stories: readonly ReportEvent[],
  limit = 12,
): QuantitativeFact[] {
  const out: QuantitativeFact[] = [];
  const seenStories = new Set<string>();

  for (const story of stories) {
    if (seenStories.has(story.id) || isConsumerFluff(story.title, story.excerpt)) continue;
    const candidates = [
      story.title,
      ...(story.enrichment?.keyPoints ?? []),
      story.excerpt ?? "",
    ].filter(Boolean);

    let hitFigure: string | null = null;
    let hitClause = "";
    for (const text of candidates) {
      const m = text.match(QUANT_FIGURE_RE);
      if (!m) continue;
      const fig = m[0].trim();
      if (BARE_YEAR_OR_VERSION_RE.test(fig)) continue;
      if (/cve-\d{4}/i.test(text) && !/[\$\u20ac\u00a3%]/.test(fig)) continue;
      hitFigure = fig;
      hitClause = text.replace(/\s+/g, " ").trim();
      break;
    }

    if (!hitFigure) continue;
    seenStories.add(story.id);
    const desk = primaryCategory(story.categories);
    out.push({
      id: `fact-${story.id}`,
      figure: hitFigure,
      contextClause: hitClause.length > 140 ? `${hitClause.slice(0, 139)}…` : hitClause,
      desk,
      domain: analyticsDomainForDesk(desk),
      color: categoryColor(desk),
      sourceLabel: SOURCES[story.source]?.label ?? story.source,
      storyTitle: story.title,
      storyHref: storyPath(story),
      publishedAt: story.publishedAt,
    });
    if (out.length >= limit) break;
  }

  return out;
}

export function buildStoryScatterPoints(
  stories: readonly ReportEvent[],
  ideas: readonly GeneratedIdea[] = [],
  now = Date.now(),
  limit = 24,
): StoryScatterPoint[] {
  const ideaCountByStory = new Map<string, number>();
  for (const idea of ideas) {
    ideaCountByStory.set(idea.storyId, (ideaCountByStory.get(idea.storyId) ?? 0) + 1);
  }

  return stories
    .filter((s) => s.title && !isConsumerFluff(s.title, s.excerpt))
    .slice(0, 200)
    .map((s) => {
      const desk = primaryCategory(s.categories);
      const impact = Math.max(40, Math.min(100, s.enrichment?.impactScore ?? 58));
      const corroboration = 1 + (s.alsoOn?.length ?? 0);
      const ageHours = Math.max(0, (now - s.publishedAt) / 3_600_000);
      const recency = Math.max(8, 52 - ageHours * 0.75);
      const corrobBoost = Math.min(34, corroboration * 14);
      const scoreBoost = s.score ? Math.min(18, Math.log10(s.score + 1) * 7) : 4;
      const velocity = Math.max(10, Math.min(100, Math.round(recency + corrobBoost + scoreBoost)));

      return {
        id: s.id,
        title: s.title,
        href: storyPath(s),
        sourceLabel: SOURCES[s.source]?.label ?? s.source,
        desk,
        domain: analyticsDomainForDesk(desk),
        color: categoryColor(desk),
        impact,
        velocity,
        corroboration,
        ideasCount: ideaCountByStory.get(s.id) ?? 0,
        publishedAt: s.publishedAt,
        summary: s.enrichment?.summary ?? s.excerpt ?? s.summary,
      };
    })
    .sort((a, b) => b.impact * 0.55 + b.velocity * 0.45 - (a.impact * 0.55 + a.velocity * 0.45))
    .slice(0, limit);
}

export function buildDomainAccelerationHeatmap(
  stories: readonly ReportEvent[],
  now = Date.now(),
): DomainHeatmapRow[] {
  const map = new Map<NewsCategory, DomainHeatmapRow>();

  for (const s of stories) {
    const desk = primaryCategory(s.categories);
    if (desk === "Other" || desk === "Top News") continue;
    let row = map.get(desk);
    if (!row) {
      row = {
        desk,
        color: categoryColor(desk),
        count6h: 0,
        count24h: 0,
        count3d: 0,
        count7d: 0,
        acceleration: 0,
        positive: 0,
        neutral: 0,
        negative: 0,
      };
      map.set(desk, row);
    }

    const age = Math.max(0, now - s.publishedAt);
    if (age <= 6 * 3_600_000) row.count6h += 1;
    if (age <= DAY_MS) row.count24h += 1;
    if (age <= 3 * DAY_MS) row.count3d += 1;
    if (age <= 7 * DAY_MS) row.count7d += 1;

    const sentiment = s.enrichment?.sentiment ?? "neutral";
    if (sentiment === "positive") row.positive += 1;
    else if (sentiment === "negative") row.negative += 1;
    else row.neutral += 1;
  }

  return [...map.values()]
    .filter((r) => r.count7d > 0)
    .map((r) => {
      const dailyBaseline = Math.max(0.5, r.count7d / 7);
      return {
        ...r,
        acceleration: Number((r.count24h / dailyBaseline).toFixed(2)),
      };
    })
    .sort((a, b) => b.acceleration - a.acceleration || b.count24h - a.count24h);
}

export function summarizeCorpusAnalytics(
  stories: readonly ReportEvent[],
  ideas: readonly GeneratedIdea[],
  now = Date.now(),
): CorpusAnalyticsSummary {
  let stories24h = 0;
  let corroboratedCount = 0;
  let quantitativeCount = 0;
  let positive = 0;
  let neutral = 0;
  let negative = 0;

  for (const s of stories) {
    if (now - s.publishedAt <= DAY_MS) stories24h += 1;
    if ((s.alsoOn?.length ?? 0) >= 1) corroboratedCount += 1;
    if (QUANT_FIGURE_RE.test(`${s.title} ${s.excerpt ?? ""}`)) quantitativeCount += 1;
    const sent = s.enrichment?.sentiment ?? "neutral";
    if (sent === "positive") positive += 1;
    else if (sent === "negative") negative += 1;
    else neutral += 1;
  }

  return {
    stories24h,
    corroboratedCount,
    quantitativeCount,
    ideasCount: ideas.length,
    sentiment: { positive, neutral, negative },
  };
}
