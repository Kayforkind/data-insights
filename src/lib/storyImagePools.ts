import { readDoc, writeDoc } from "./storage";
import type { FoundImage } from "./storyImageResolve";

/**
 * The concept pool book.
 *
 * The breadth tier is cheap per story but NOT per search: Wikimedia throttles
 * bursts from an IP, and Openverse allows just 200 anonymous requests a day.
 * So a search is done once and its candidates are kept, then drained one
 * story at a time — a search that returns eight usable pictures fills eight
 * cards before the next phrase is tried.
 *
 * Because the book is persisted (the same document store as the archive: file
 * locally, KV on Cloudflare), the cost is paid once for the whole queue
 * instead of once per pass, and the scheduler's later ticks keep drawing on
 * what earlier ticks fetched. Entries expire after `POOL_TTL_MS` so the art
 * stays current — a stale pool would sooner or later run dry anyway, since
 * every candidate in it gets claimed by a story.
 */

const POOL_DOC = "story-image-pools.json";

/** How long a fetched pool stays usable. */
export const POOL_TTL_MS = 14 * 24 * 60 * 60 * 1000;

/** Hard cap on stored pools, newest kept — the doc must stay small. */
export const MAX_STORED_POOLS = 400;

export interface ImagePoolEntry {
  /** When the search ran (ms epoch). */
  at: number;
  items: FoundImage[];
}

export interface ImagePoolDoc {
  /** search phrase → candidates, with when they were fetched. */
  pools: Record<string, ImagePoolEntry>;
}

const EMPTY: ImagePoolDoc = { pools: {} };

export async function readImagePools(): Promise<ImagePoolDoc> {
  const doc = await readDoc<ImagePoolDoc>(POOL_DOC);
  if (!doc || typeof doc !== "object" || !doc.pools || typeof doc.pools !== "object") return EMPTY;
  return doc;
}

/**
 * The pools worth searching in: unexpired and non-empty. Empty entries are
 * deliberately not "fresh" — a search that found nothing (or was throttled)
 * should be retried next pass, not remembered as a dead end.
 */
export function freshPools(doc: ImagePoolDoc, now = Date.now()): Map<string, FoundImage[]> {
  const pools = new Map<string, FoundImage[]>();
  for (const [phrase, entry] of Object.entries(doc.pools ?? {})) {
    if (!entry || typeof entry.at !== "number") continue;
    if (now - entry.at > POOL_TTL_MS) continue;
    if (!Array.isArray(entry.items) || entry.items.length === 0) continue;
    pools.set(phrase, entry.items);
  }
  return pools;
}

/**
 * Merge this run's searches back into the book: newly fetched phrases get a
 * fresh timestamp, everything else keeps its own, expired entries are dropped
 * and the oldest are trimmed past the cap. Empty results are not stored (see
 * `freshPools`), so a throttled pass leaves no scar.
 */
export async function writeImagePools(
  doc: ImagePoolDoc,
  pools: ReadonlyMap<string, FoundImage[]>,
  refreshed: ReadonlySet<string>,
  now = Date.now(),
): Promise<void> {
  const merged = new Map<string, ImagePoolEntry>();
  for (const [phrase, entry] of Object.entries(doc.pools ?? {})) {
    if (!entry || typeof entry.at !== "number") continue;
    if (now - entry.at > POOL_TTL_MS) continue;
    merged.set(phrase, entry);
  }
  for (const phrase of refreshed) {
    const items = pools.get(phrase);
    if (!items || items.length === 0) continue;
    merged.set(phrase, { at: now, items });
  }
  const kept = [...merged.entries()]
    .sort((a, b) => b[1].at - a[1].at)
    .slice(0, MAX_STORED_POOLS);
  await writeDoc(POOL_DOC, { pools: Object.fromEntries(kept) } satisfies ImagePoolDoc);
}

/** Total candidates the book can still hand out — for the admin desk. */
export function poolDepth(doc: ImagePoolDoc, now = Date.now()): { phrases: number; candidates: number } {
  const pools = freshPools(doc, now);
  let candidates = 0;
  for (const items of pools.values()) candidates += items.length;
  return { phrases: pools.size, candidates };
}
