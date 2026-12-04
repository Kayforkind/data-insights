import { docStore, readDoc, writeDoc } from "./storage";
import { readReactions, type ReactionCounts } from "./reactions";
import { extractCanonicalStoryId } from "./storySlug";

/**
 * Unified story view counter tracking BOTH human browser readers and non-human
 * crawlers / AI agents / CLI fetchers without exhausting Cloudflare KV's free
 * write budget (1,000 PUTs/day).
 *
 * Architecture:
 * - Non-human views (search crawlers, AI agents, RSS/CLI fetchers, social
 *   preview bots) are recorded server-side on SSR in `src/app/story/[id]/page.tsx`.
 * - Human views are recorded client-side once per mount via
 *   `POST /api/stories/[id]/view` (so prefetches and bots never double-count).
 * - Legacy `reactions.json` like counts seed the initial `human` baseline so
 *   historical story engagement is preserved seamlessly.
 * - Writes are buffered in isolate memory and coalesced to `story-views.json`
 *   at most once per 60 seconds (or every 25 views, or immediately on local
 *   fileDocStore / cron flush).
 */

export type ViewerKind = "human" | "nonHuman";

export interface StoryViewCounts {
  total: number;
  human: number;
  nonHuman: number;
  updatedAt: number;
}

interface StoredStoryViewRecord {
  human: number;
  nonHuman: number;
  updatedAt: number;
  seededFromLegacy?: boolean;
}

interface StoryViewsDoc {
  version: 1;
  stories: Record<string, StoredStoryViewRecord>;
}

interface PendingDelta {
  human: number;
  nonHuman: number;
  updatedAt: number;
}

interface GlobalViewsState {
  deltas: Map<string, PendingDelta>;
  pendingHits: number;
  lastFlushAt: number;
  flushing: Promise<number> | null;
}

const VIEWS_DOC = "story-views.json";
const KV_FLUSH_INTERVAL_MS = 60_000;
const KV_FLUSH_BATCH_HITS = 25;
const STORY_ID_RE = /^[a-z0-9-]+$/i;

const NON_HUMAN_UA_RE =
  /bot\b|crawl|spider|slurp|mediapartners-google|adsbot|googleother|google-inspectiontool|bingpreview|duckduck|baiduspider|yandex|sogou|exabot|facebot|facebookexternalhit|ia_archiver|gptbot|chatgpt-user|oai-searchbot|claudebot|anthropic-ai|perplexitybot|perplexity-user|ccbot|bytespider|amazonbot|applebot|petalbot|semrush|ahrefs|mj12bot|dotbot|twitterbot|linkedinbot|slackbot|discordbot|whatsapp|telegrambot|pinterest|redditbot|embedly|quora link preview|outbrain|w3c_validator|headlesschrome|phantomjs|playwright|puppeteer|selenium|curl\/|wget\/|python-requests|python-httpx|aiohttp|go-http-client|node-fetch|undici|axios\/|okhttp|java\/|libwww-perl|scrapy|feedfetcher|feedly|newsblur|inoreader|rss|powershell|invoke-webrequest/i;

function globalState(): GlobalViewsState {
  const g = globalThis as typeof globalThis & {
    __diStoryViewsState?: GlobalViewsState;
  };
  if (!g.__diStoryViewsState) {
    g.__diStoryViewsState = {
      deltas: new Map(),
      pendingHits: 0,
      lastFlushAt: 0,
      flushing: null,
    };
  }
  return g.__diStoryViewsState;
}

export function resetStoryViewsBufferForTests(): void {
  const state = globalState();
  state.deltas.clear();
  state.pendingHits = 0;
  state.lastFlushAt = 0;
  state.flushing = null;
}

export function normalizeStoryViewId(storyId: string): string | null {
  const clean = extractCanonicalStoryId(storyId).slice(0, 120);
  if (!clean || !STORY_ID_RE.test(clean)) return null;
  return clean;
}

/** True when an SSR page request is a speculative prefetch or RSC payload navigation. */
export function isPrefetchHeader(headers: Pick<Headers, "get">): boolean {
  if (headers.get("next-router-prefetch") === "1") return true;
  if (headers.get("x-middleware-prefetch") === "1") return true;
  if (headers.get("rsc") === "1") return true;
  const purpose = (headers.get("purpose") ?? "").toLowerCase();
  const secPurpose = (headers.get("sec-purpose") ?? "").toLowerCase();
  if (purpose.includes("prefetch") || secPurpose.includes("prefetch")) return true;
  return false;
}

/** True when an API request itself was triggered speculatively as a prefetch. */
export function isPrefetchApiRequest(headers: Pick<Headers, "get">): boolean {
  if (headers.get("next-router-prefetch") === "1") return true;
  const purpose = (headers.get("purpose") ?? "").toLowerCase();
  const secPurpose = (headers.get("sec-purpose") ?? "").toLowerCase();
  return purpose.includes("prefetch") || secPurpose.includes("prefetch");
}

/** True for search crawlers, AI agents, social link bots, headless browsers, and CLI HTTP clients. */
export function isNonHumanUserAgent(ua: string | null | undefined): boolean {
  if (!ua || !ua.trim()) return true;
  return NON_HUMAN_UA_RE.test(ua);
}

/** Classify an SSR page hit: returns null for prefetches/RSC, "nonHuman" for bots, or "human" for browsers. */
export function classifySsrViewer(headers: Pick<Headers, "get">): ViewerKind | null {
  if (isPrefetchHeader(headers)) return null;
  return isNonHumanUserAgent(headers.get("user-agent")) ? "nonHuman" : "human";
}

function emptyCounts(): StoryViewCounts {
  return { total: 0, human: 0, nonHuman: 0, updatedAt: 0 };
}

async function readStoredDoc(): Promise<Record<string, StoredStoryViewRecord>> {
  const parsed = await readDoc<StoryViewsDoc | Record<string, StoredStoryViewRecord>>(VIEWS_DOC);
  if (!parsed || typeof parsed !== "object") return {};
  if ("stories" in parsed && parsed.stories && typeof parsed.stories === "object") {
    return parsed.stories as Record<string, StoredStoryViewRecord>;
  }
  return {};
}

function mergeStoryRecord(
  stored: StoredStoryViewRecord | undefined,
  legacyLike: number,
  delta: PendingDelta | undefined,
): StoryViewCounts {
  const storedHuman = stored?.human ?? 0;
  const storedNonHuman = stored?.nonHuman ?? 0;
  const baseHuman = stored?.seededFromLegacy ? storedHuman : Math.max(storedHuman, legacyLike);
  const human = Math.max(0, baseHuman + (delta?.human ?? 0));
  const nonHuman = Math.max(0, storedNonHuman + (delta?.nonHuman ?? 0));
  const updatedAt = Math.max(stored?.updatedAt ?? 0, delta?.updatedAt ?? 0);
  return {
    total: human + nonHuman,
    human,
    nonHuman,
    updatedAt,
  };
}

/** Flush buffered view deltas atomically into `story-views.json`. Returns count of stories updated. */
export async function flushStoryViews(now = Date.now()): Promise<number> {
  const state = globalState();
  if (state.flushing) {
    return state.flushing;
  }
  if (state.deltas.size === 0) return 0;

  const snapshot = new Map<string, PendingDelta>();
  for (const [id, d] of state.deltas.entries()) {
    snapshot.set(id, { ...d });
  }
  state.deltas.clear();
  state.pendingHits = 0;
  state.lastFlushAt = now;

  const run = (async (): Promise<number> => {
    try {
      const [stored, reactions] = await Promise.all([
        readStoredDoc(),
        readReactions().catch((): Record<string, ReactionCounts> => ({})),
      ]);
      const next: Record<string, StoredStoryViewRecord> = { ...stored };
      let touched = 0;

      for (const [id, delta] of snapshot.entries()) {
        const prev = next[id];
        const legacyLike = reactions[id]?.like ?? 0;
        const baseHuman = prev?.seededFromLegacy ? prev.human : Math.max(prev?.human ?? 0, legacyLike);
        next[id] = {
          human: Math.max(0, baseHuman + delta.human),
          nonHuman: Math.max(0, (prev?.nonHuman ?? 0) + delta.nonHuman),
          updatedAt: Math.max(prev?.updatedAt ?? 0, delta.updatedAt),
          seededFromLegacy: true,
        };
        touched += 1;
      }

      await writeDoc(VIEWS_DOC, {
        version: 1,
        stories: next,
      });
      return touched;
    } catch {
      // Restore snapshot into buffer so transient KV blips do not drop counts.
      for (const [id, delta] of snapshot.entries()) {
        const cur = state.deltas.get(id);
        if (cur) {
          cur.human += delta.human;
          cur.nonHuman += delta.nonHuman;
          cur.updatedAt = Math.max(cur.updatedAt, delta.updatedAt);
        } else {
          state.deltas.set(id, delta);
        }
        state.pendingHits += delta.human + delta.nonHuman;
      }
      return 0;
    } finally {
      state.flushing = null;
    }
  })();

  state.flushing = run;
  return run;
}

/**
 * Record one story view (human or nonHuman) and return the updated merged counts.
 * Coalesces KV writes to stay well under Cloudflare's 1,000 PUTs/day free cap.
 */
export async function recordStoryView(
  storyId: string,
  kind: ViewerKind,
  now = Date.now(),
): Promise<StoryViewCounts> {
  const id = normalizeStoryViewId(storyId);
  if (!id) return emptyCounts();

  const state = globalState();
  const prev = state.deltas.get(id) ?? { human: 0, nonHuman: 0, updatedAt: now };
  if (kind === "human") prev.human += 1;
  else prev.nonHuman += 1;
  prev.updatedAt = Math.max(prev.updatedAt, now);
  state.deltas.set(id, prev);
  state.pendingHits += 1;

  const store = docStore();
  const shouldFlush =
    Boolean(store.stat) ||
    state.pendingHits >= KV_FLUSH_BATCH_HITS ||
    state.lastFlushAt === 0 ||
    now - state.lastFlushAt >= KV_FLUSH_INTERVAL_MS;

  if (shouldFlush) {
    await flushStoryViews(now);
  }

  return readStoryViewsFor(id);
}

/** Read merged view counts (human + nonHuman + total) for every tracked story. */
export async function readAllStoryViews(): Promise<Record<string, StoryViewCounts>> {
  const state = globalState();
  const [stored, reactions] = await Promise.all([
    readStoredDoc(),
    readReactions().catch((): Record<string, ReactionCounts> => ({})),
  ]);

  const ids = new Set<string>([
    ...Object.keys(stored),
    ...Object.keys(reactions),
    ...state.deltas.keys(),
  ]);

  const out: Record<string, StoryViewCounts> = {};
  for (const id of ids) {
    const merged = mergeStoryRecord(stored[id], reactions[id]?.like ?? 0, state.deltas.get(id));
    if (merged.total > 0) {
      out[id] = merged;
    }
  }
  return out;
}

/** Read merged view counts for one story (defaults to zeros). */
export async function readStoryViewsFor(storyId: string): Promise<StoryViewCounts> {
  const id = normalizeStoryViewId(storyId);
  if (!id) return emptyCounts();
  const state = globalState();
  const [stored, reactions] = await Promise.all([
    readStoredDoc(),
    readReactions().catch((): Record<string, ReactionCounts> => ({})),
  ]);
  return mergeStoryRecord(stored[id], reactions[id]?.like ?? 0, state.deltas.get(id));
}

/** Flat `{ [storyId]: totalViews }` map for card grids and engagement summaries. */
export async function readStoryViewTotals(): Promise<Record<string, number>> {
  const all = await readAllStoryViews();
  const totals: Record<string, number> = {};
  for (const [id, counts] of Object.entries(all)) {
    if (counts.total > 0) totals[id] = counts.total;
  }
  return totals;
}
