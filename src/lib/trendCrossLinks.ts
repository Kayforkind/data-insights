import type { ReportEvent } from "./types";
import type { PerspectiveRecord } from "./perspectives";
import { readTrendBoard, readTrendHistory, trendPerspectiveId, type TrendBoard, type TrendItem } from "./trendPulseStore";
import { isDisallowedTrend } from "./trendPulseCollect";

/**
 * Story ↔ trend cross-links (Obsidian: Trends/00 plan §11).
 *
 * Two jobs, both computed from real stored data — never invented:
 *
 * 1. `trendsForStory` — which live board items a story relates to, so story
 *    pages can print "On the Wire" chips linking to the trend's deep-read
 *    room. Matching is token overlap between the story title and the trend
 *    key (both normalized), with the board's why-now line carried over.
 *
 * 2. `elevateTrendQuotes` — the weekly review lifts quotes from story
 *    perspective records. Trend deep-reads live in the same store under
 *    `trend--<geo>--<slug>` ids, so the same elevation applies: the strongest
 *    trend-reaction quotes join the week's voices, labeled with their board
 *    edition and linked to the trend room instead of a story page.
 */

// ---------------------------------------------------------------------------
// Shared token matching
// ---------------------------------------------------------------------------

/** Stopwords for token matching — a small honest set, not a language model. */
const STOP = new Set([
  "the", "and", "for", "are", "was", "were", "been", "with", "from", "that",
  "this", "how", "what", "why", "who", "after", "before", "over", "into",
  "about", "amid", "says", "said", "reports", "report", "will", "its", "his",
  "her", "their", "have", "has", "had", "not", "but", "all", "can", "may",
  "new", "out", "off", "own", "same", "than", "too", "very", "just", "also",
]);

/** Normalize text to comparable tokens (>2 chars, not stopwords). */
function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length > 2 && !STOP.has(t));
}

/**
 * Overlap between a story and a trend key, entity-aware: the story's
 * enrichment entities (OpenAI, NVIDIA, Nadella…) join the match set and any
 * single entity hit is already "high" confidence — a shared org/person name
 * is far stronger evidence than a shared common word. Pure + testable.
 */
export function trendMatchScore(
  storyTitle: string,
  trendKey: string,
  entities: string[] = [],
): { shared: number; sample: string[]; entityHits: string[] } {
  const titleTokens = new Set(tokens(storyTitle));
  const b = new Set(tokens(trendKey));
  // Entity tokens are matched against the trend key separately, so the
  // confidence boost can't be diluted by common-word noise.
  const entityHits: string[] = [];
  for (const e of entities) {
    for (const t of tokens(e)) {
      if (b.has(t) && !entityHits.includes(t)) entityHits.push(t);
    }
  }
  const titleHits: string[] = [];
  for (const t of b) if (titleTokens.has(t) && !entityHits.includes(t)) titleHits.push(t);
  return {
    shared: entityHits.length + titleHits.length,
    sample: [...entityHits, ...titleHits],
    entityHits,
  };
}

// ---------------------------------------------------------------------------
// trendsForStory — which live board items does this story relate to
// ---------------------------------------------------------------------------

export interface StoryTrendLink {
  key: string;
  title: string;
  geo: string;
  rank: number;
  momentum: TrendItem["momentum"];
  category: string;
  whyNow?: string;
  /** Deep-read room path. */
  href: string;
  /** Match strength — printed as the chip's title attribute. */
  confidence: "high" | "low";
  /** Shared tokens (for the tooltip's honesty label). */
  matchedOn: string[];
}

/** The story slice the matcher needs — full ReportEvent satisfies it. */
type MatchableStory = Pick<ReportEvent, "id" | "title"> & {
  enrichment?: Pick<NonNullable<ReportEvent["enrichment"]>, "entities">;
};

function linkFor(item: TrendItem, geo: string, score: ReturnType<typeof trendMatchScore>): StoryTrendLink {
  return {
    key: item.key,
    title: item.title,
    geo,
    rank: item.rank,
    momentum: item.momentum,
    category: item.category,
    whyNow: item.whyNow,
    href: `/trends/${encodeURIComponent(item.key)}?geo=${geo}`,
    // One entity hit (a shared org/person) or two token hits = high.
    confidence: score.entityHits.length >= 1 || score.shared >= 2 ? "high" : "low",
    matchedOn: score.sample,
  };
}

/**
 * Which items on an edition's live board — plus its recent history, so a
 * story keeps its chip through one board rotation — match a story title.
 */
export async function trendsForStory(
  story: MatchableStory,
  geo = "global",
): Promise<StoryTrendLink[]> {
  const board = await readTrendBoard(geo);
  if (!board) return [];

  // Live board first, then history boards within ~2 days (newest first), so
  // chips survive a rotation.
  const history = await readTrendHistory(geo, 12); // 12 × 4h cadence ≈ 2 days
  const boards: TrendBoard[] = [board, ...history.slice(0, 12)];
  const cutoff = Date.now() - 2 * 24 * 3_600_000;

  const byKey = new Map<string, TrendItem>();
  for (const b of boards) {
    if (b.generatedAt < cutoff) continue;
    for (const item of b.items) {
      if (!byKey.has(item.key)) byKey.set(item.key, item);
    }
  }

  const entities = story.enrichment?.entities ?? [];
  const out: StoryTrendLink[] = [];
  for (const item of byKey.values()) {
    if (isDisallowedTrend(item.title)) continue;
    const score = trendMatchScore(story.title, item.key, entities);
    if (score.shared === 0) continue;
    out.push(linkFor(item, board.geo, score));
  }

  // Strongest match first (entity hits outrank word hits via confidence),
  // then rank breaks ties (the #1 item is the bigger story).
  out.sort(
    (a, b) =>
      (b.confidence === "high" ? 1 : 0) - (a.confidence === "high" ? 1 : 0) ||
      a.rank - b.rank,
  );
  return out;
}

/**
 * Which of the given stories appear on any live board across editions —
 * the inverse direction for board cards, admin views, and the home strip.
 * Returns a map of storyId → best link (highest rank, strongest match).
 */
export async function wireMapForStories(
  stories: MatchableStory[],
  geos: string[],
): Promise<Map<string, StoryTrendLink>> {
  const map = new Map<string, StoryTrendLink>();
  for (const geo of geos) {
    const board = await readTrendBoard(geo);
    if (!board) continue;
    for (const item of board.items) {
      if (isDisallowedTrend(item.title)) continue;
      for (const story of stories) {
        const score = trendMatchScore(
          story.title,
          item.key,
          story.enrichment?.entities ?? [],
        );
        if (score.shared === 0) continue;
        const link = linkFor(item, board.geo, score);
        const existing = map.get(story.id);
        if (
          !existing ||
          (link.confidence === "high" && existing.confidence !== "high") ||
          (link.confidence === existing.confidence && link.rank < existing.rank)
        ) {
          map.set(story.id, link);
        }
      }
    }
  }
  return map;
}

// ---------------------------------------------------------------------------
// Weekly elevation — trend reaction quotes join the week's voices
// ---------------------------------------------------------------------------

const MAX_TEXT = 200;

export interface ElevatedTrendQuote {
  /** The trend's perspective-record id (trend--<geo>--<slug>). */
  recordId: string;
  key: string;
  title: string;
  edition: string;
  boardRank?: number;
  commentId: string;
  author: string;
  text: string;
  translated?: string;
  language: string;
  stance: string;
  likes: number;
  clusterSummary: string;
  captureMethod: string;
  commentsKept: number;
  commentsFetched: number;
  /** Score for sorting (stripped from the returned objects). */
  _score?: number;
}

/**
 * Pure selector: the strongest quotes from trend perspective records, ranked
 * like story quotes (likes + substance + stance weight), language-diverse.
 * `ranks` optionally maps recordId → board rank for the label.
 */
export function elevateTrendQuotes(
  records: (PerspectiveRecord | null)[],
  ranks: Map<string, number> = new Map(),
  cap = 3,
): ElevatedTrendQuote[] {
  const pool: ElevatedTrendQuote[] = [];
  for (const record of records) {
    if (!record || record.synthesis !== "clustered") continue;
    const parts = /^trend--([a-z0-9]+)--(.+)$/i.exec(record.storyId);
    if (!parts) continue; // not a trend record — the story elevator owns those
    const edition = parts[1];
    const slug = parts[2];
    const byId = new Map(record.comments.map((c) => [c.id, c]));
    for (const cluster of record.clusters) {
      for (const cid of cluster.sampleCommentIds) {
        const c = byId.get(cid);
        if (!c || c.status !== "approved") continue;
        const text = c.text.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
        if (text.length < 20) continue;
        const likes = c.likes ?? 0;
        const lengthBonus = Math.min(text.length / 80, 1.5);
        const stanceBonus = cluster.stance === "regional-lens" || cluster.stance === "correction" ? 0.5 : 0;
        pool.push({
          recordId: record.storyId,
          key: slug.replace(/-/g, " "),
          title: ranks.get(record.storyId) != null ? `#${ranks.get(record.storyId)} on the ${edition.toUpperCase()} Wire` : `On the ${edition.toUpperCase()} Wire`,
          edition,
          boardRank: ranks.get(record.storyId),
          commentId: c.id,
          author: c.author,
          text,
          translated: c.translated,
          language: c.language,
          stance: cluster.stance,
          likes,
          clusterSummary: cluster.summary,
          captureMethod: record.captureMethod,
          commentsKept: record.videos.reduce((n, v) => n + v.commentsKept, 0),
          commentsFetched: record.videos.reduce((n, v) => n + v.commentsFetched, 0),
          _score: likes + lengthBonus + stanceBonus,
        });
      }
    }
  }

  pool.sort((a, b) => (b._score ?? 0) - (a._score ?? 0));
  // Language diversity (documented rule): no language holds more than half
  // the slots when any other language exists in the pool — en included.
  const out: ElevatedTrendQuote[] = [];
  const byLang = new Map<string, number>();
  const maxPerLang = Math.max(1, Math.floor(cap / 2));
  for (const q of pool) {
    if (out.length >= cap) break;
    const used = byLang.get(q.language) ?? 0;
    const othersExist = pool.some((p) => p.language !== q.language);
    if (othersExist && used >= maxPerLang) continue;
    out.push(q);
    byLang.set(q.language, used + 1);
  }
  for (const q of out) delete q._score;
  return out;
}

/**
 * Store-backed: gather trend perspective records for the weekly's candidate
 * pool. The weekly reviews seven days, so the pool is the live boards' top
 * items PLUS items still in recent history (≈2 days) — a record survives its
 * board rotation, and a 97-comment capture should not vanish from the weekly
 * because the board moved on. Rank labels come from whichever board most
 * recently held the item.
 */
export async function weeklyTrendEntries(
  geos: string[] = ["global"],
  cap = 3,
): Promise<ElevatedTrendQuote[]> {
  const { readPerspectivesFor } = await import("./perspectives");
  const { readTrendHistory } = await import("./trendPulseStore");

  const ids: string[] = [];
  const ranks = new Map<string, number>();
  const seen = new Set<string>();
  const cutoff = Date.now() - 2 * 24 * 3_600_000;

  const collectBoard = (geo: string, items: TrendItem[]) => {
    for (const item of items.slice(0, 5)) {
      const id = trendPerspectiveId(item.key, geo);
      if (!seen.has(id)) {
        seen.add(id);
        ids.push(id);
      }
      // Live-board rank wins: it is the current truth about prominence.
      if (!ranks.has(id)) ranks.set(id, item.rank);
    }
  };

  for (const geo of geos) {
    const board = await readTrendBoard(geo);
    if (board) collectBoard(geo, board.items);
    const history = await readTrendHistory(geo, 12);
    for (const hb of history) {
      if (hb.generatedAt < cutoff) continue;
      collectBoard(geo, hb.items);
    }
  }
  if (ids.length === 0) return [];

  // Read at most 24 records — the pool is bounded by construction.
  const records = await readPerspectivesFor(ids.slice(0, 24));
  return elevateTrendQuotes(records, ranks, cap);
}

/** One-line provenance for the Wire voices, e.g. "3 quotes from 2 trends · 40 of 97 comments read". */
export function trendQuoteProvenance(quotes: ElevatedTrendQuote[]): string {
  if (quotes.length === 0) return "";
  const trends = new Set(quotes.map((q) => q.recordId));
  const read = Math.max(...quotes.map((q) => q.commentsKept));
  const fetched = Math.max(...quotes.map((q) => q.commentsFetched));
  const langs = new Set(quotes.map((q) => q.language));
  return [
    `${quotes.length} quote${quotes.length === 1 ? "" : "s"} from ${trends.size} trend${trends.size === 1 ? "" : "s"}`,
    `${read} of ${fetched} comments read`,
    langs.size > 1 ? `${langs.size} languages` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
