import type { ContentBasis, ImpactDimension, ReportEvent, SourceId, Topic } from "./types";
import { readPerspective, perspectiveIsFresh, type PerspectiveRecord } from "./perspectives";
import { processStory } from "./perspectivePipeline";
import { readTrendBoard, trendPerspectiveId, type TrendBoard, type TrendItem } from "./trendPulseStore";
import { isDisallowedTrend } from "./trendPulseCollect";

/**
 * Trends × Perspectives bridge (Obsidian: Trends/00 plan §10).
 *
 * Top board items automatically get the same deep-read the news desk gets:
 * YouTube witness discovery → comment capture (API / yt-dlp) → Reddit mining
 * → translation fill → stance-cluster synthesis — all through the existing
 * engine, untouched. A trend is stored as a *pseudo-story*: an adapter shaped
 * like ReportEvent with the stable id `trend--<edition>--<key>`.
 *
 * Honesty rules:
 * - The record id is deterministic, so the board can link to it before the
 *   first capture runs (the room shows its honest empty state meanwhile).
 * - Content-bar trend titles are refused (the board already filters them;
 *   the bridge re-checks so direct API calls can't bypass it).
 * - Every stage degrades independently; the pass never throws.
 */

// ---------------------------------------------------------------------------
// The adapter
// ---------------------------------------------------------------------------

const TREND_PSEUDO_SOURCE: SourceId = "hackernews";

/**
 * Shape a TrendItem into the ReportEvent form the perspectives engine reads.
 * `contentBasis: "title-only"` is honest — the trend is a headline + counts,
 * not an article. Impact scales with board rank: #1 on a live board is
 * definitionally the highest-attention item of the cycle.
 */
export function trendAsStory(item: TrendItem, geo = "global"): ReportEvent {
  const now = Date.now();
  return {
    id: trendPerspectiveId(item.key, geo),
    source: TREND_PSEUDO_SOURCE,
    title: item.title,
    url: item.storyIds.length > 0
      ? `/story/${item.storyIds[0]}`
      : `/search?q=${encodeURIComponent(item.title)}`,
    publishedAt: now,
    score: Math.max(1, 13 - item.rank),
    who: item.title,
    what: item.summary,
    when: new Date(now).toISOString().slice(0, 10),
    where: geo === "global" ? "Global" : `Edition ${geo.toUpperCase()}`,
    why: item.whyNow ?? "On the trending board",
    how: `Trending across ${Object.entries(item.mentions).filter(([, n]) => n > 0).length} tracked sources`,
    summary: item.summary,
    contentBasis: "title-only",
    impacts: ["Technology"] as ImpactDimension[],
    signals: [item.category, item.momentum],
    ideasWorthExploring: [],
    whatToWatch: item.whyNow ? [item.whyNow] : [],
    topics: ["Consumer Tech"] as Topic[],
    categories: ["Other"],
    enrichment: {
      summary: item.summary,
      keyPoints: [],
      significance: item.whyNow ?? "Attention spike on the trending board.",
      entities: [item.title],
      sentiment: item.momentum === "breaking" ? "negative" : "neutral",
      impactScore: Math.max(50, 100 - (item.rank - 1) * 4),
      confidence: "medium",
      whatToWatch: item.whyNow ? [item.whyNow] : [],
      model: "trend-board",
      generatedAt: now,
    },
  };
}

// ---------------------------------------------------------------------------
// Eligibility — which items on the newest board get a deep read
// ---------------------------------------------------------------------------

/** Deep-read budget per pass (cost guard, mirrors PERSPECTIVES_PER_TICK). */
export const TRENDS_PERSPECTIVES_PER_PASS = Number(process.env.TRENDS_PERSPECTIVES_PER_PASS) || 2;

export interface TrendPerspectiveStatus {
  total: number;
  captured: number;
  synthesized: number;
  skipped: number;
  notes: string[];
}

/**
 * Pure picker: which items from a board are due a deep read. Top-N by rank,
 * content-bar refused, records missing or stale (>3 days). Exported for
 * tests; `eligibleTrendItems` wraps it with real reads.
 */
export function pickDueItems(
  items: TrendItem[],
  limit: number,
  isFresh: (key: string) => boolean,
): TrendItem[] {
  const picked: TrendItem[] = [];
  if (limit <= 0) return picked;
  for (const item of items.slice(0, 10)) {
    if (isDisallowedTrend(item.title)) continue;
    if (isFresh(item.key)) continue;
    picked.push(item);
    if (picked.length >= limit) break;
  }
  return picked;
}

/** Store-backed picker for the scheduler pass. */
export async function eligibleTrendItems(geo = "global", limit = TRENDS_PERSPECTIVES_PER_PASS): Promise<TrendItem[]> {
  const board = await readTrendBoard(geo);
  if (!board) return [];
  const fresh = new Set<string>();
  for (const item of board.items) {
    const rec = await readPerspective(trendPerspectiveId(item.key, geo));
    if (rec && perspectiveIsFresh(rec)) fresh.add(item.key);
  }
  return pickDueItems(board.items, limit, (key) => fresh.has(key));
}

/** One item's full record for the detail page / board card. */
export async function readTrendPerspective(key: string, geo = "global"): Promise<PerspectiveRecord | null> {
  return readPerspective(trendPerspectiveId(key, geo));
}

/**
 * Deep-read ONE item now (admin run-now / detail-page trigger). Content-bar
 * refused; skips when a fresh record already exists.
 */
export async function processTrendItem(item: TrendItem, geo = "global"): Promise<{ ok: boolean; captured: boolean; synthesized: boolean; notes: string[] }> {
  if (isDisallowedTrend(item.title)) {
    return { ok: false, captured: false, synthesized: false, notes: ["blocked by the content bar"] };
  }
  const id = trendPerspectiveId(item.key, geo);
  const existing = await readPerspective(id);
  if (existing && perspectiveIsFresh(existing)) {
    return { ok: true, captured: false, synthesized: false, notes: ["fresh record exists"] };
  }
  const result = await processStory(trendAsStory(item, geo));
  return { ok: true, ...result };
}

/**
 * Run the perspective engine over the due items of one edition. Reuses
 * `processStory` (discover → capture → translate → synthesize) unchanged,
 * including Reddit mining inside discovery.
 */
export async function runTrendPerspectivesPass(geo = "global", limit = TRENDS_PERSPECTIVES_PER_PASS): Promise<TrendPerspectiveStatus> {
  const status: TrendPerspectiveStatus = { total: 0, captured: 0, synthesized: 0, skipped: 0, notes: [] };
  try {
    const items = await eligibleTrendItems(geo, limit);
    status.total = items.length;
    for (const item of items) {
      const id = trendPerspectiveId(item.key, geo);
      try {
        const result = await processStory(trendAsStory(item, geo));
        if (result.captured) status.captured += 1;
        if (result.synthesized) status.synthesized += 1;
        if (!result.captured && !result.synthesized) {
          status.skipped += 1;
          status.notes.push(`${item.title}: ${result.notes.length > 0 ? result.notes.join("; ") : "no capture"}`);
        } else {
          status.notes.push(`${item.title}: ok (${result.notes.join("; ") || "clean run"})`);
        }
      } catch (err) {
        status.skipped += 1;
        status.notes.push(`${item.title}: failed (${err instanceof Error ? err.message : "error"})`);
      }
    }
  } catch (err) {
    status.notes.push(`pass failed: ${err instanceof Error ? err.message : "error"}`);
  }
  return status;
}

// ---------------------------------------------------------------------------
// Board-facing status: how deep is this item's record
// ---------------------------------------------------------------------------

export type TrendPerspectiveState = "none" | "captured-only" | "clustered";

/** One-word honesty state for a board card badge. */
export function trendPerspectiveState(record: PerspectiveRecord | null): TrendPerspectiveState {
  if (!record || record.comments.length === 0) return "none";
  return record.synthesis === "clustered" ? "clustered" : "captured-only";
}

/** Count how many board items have any perspective record (admin/provenance). */
export async function trendPerspectivesCoverage(board: TrendBoard): Promise<number> {
  let n = 0;
  for (const item of board.items) {
    const rec = await readPerspective(trendPerspectiveId(item.key, board.geo));
    if (rec && rec.comments.length > 0) n += 1;
  }
  return n;
}
