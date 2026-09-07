import type { SourceId } from "./types";

/**
 * Cross-source story deduplication.
 *
 * Feeds syndicate: the same wire story often appears on TechCrunch, Engadget,
 * and The Verge within hours. Each source has its own stable id (source+URL),
 * so without this pass the archive grows duplicate cards for one event.
 *
 * Strategy at merge time: normalize the title (case/punctuation/stopwords) and
 * compare against recently seen titles. Exact normalized matches — or very
 * high token overlap between similar-length titles — collapse into the
 * canonical (earliest-published) story, recording the extra source in
 * `alsoOn` instead of creating a second card.
 */

/** Words that carry no identity for dedup purposes. */
const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "but", "of", "on", "in", "for", "to", "with",
  "at", "by", "from", "as", "is", "are", "was", "were", "be", "been", "it",
  "its", "this", "that", "these", "those", "new", "report", "reports", "says",
  "said", "after", "over", "into", "up", "about", "amid", "how", "why", "what",
  "will", "can", "could", "may", "might", "us", "uk",
]);

export function titleKey(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
    .sort()
    .join(" ");
}

function tokens(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s]/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length > 1 && !STOPWORDS.has(w)),
  );
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const t of a) if (b.has(t)) shared += 1;
  return shared / (a.size + b.size - shared);
}

/**
 * True when two titles very likely describe the same story. Exact normalized
 * match always wins; otherwise require high token overlap AND comparable
 * length so "Model S refresh ships" never matches a long distinct headline.
 */
export function areDuplicateTitles(a: string, b: string): boolean {
  const ta = tokens(a);
  const tb = tokens(b);
  if (ta.size === 0 || tb.size === 0) return false;
  const lenRatio = Math.min(ta.size, tb.size) / Math.max(ta.size, tb.size);
  if (lenRatio < 0.5) return false;
  const sim = jaccard(ta, tb);
  if (sim >= 0.85) return true;
  return titleKey(a) === titleKey(b) && sim >= 0.6;
}

export interface DedupCandidate {
  id: string;
  title: string;
  source: SourceId;
  publishedAt: number;
  alsoOn?: SourceId[];
}

export interface DedupDecision {
  /** Existing story that should absorb the incoming event, if any. */
  canonical: DedupCandidate | null;
}

/**
 * Find the existing archive story an incoming event duplicates. The incoming
 * event never wins: the earlier-published story stays canonical so permalinks
 * and likes stay stable; the new source is recorded in the canonical's
 * `alsoOn`.
 */
export function findCanonicalDuplicate(
  incoming: DedupCandidate,
  existing: DedupCandidate[],
): DedupDecision {
  let best: DedupCandidate | null = null;
  for (const cand of existing) {
    if (cand.source === incoming.source && cand.id === incoming.id) continue;
    if (!areDuplicateTitles(incoming.title, cand.title)) continue;
    // Prefer the earliest story; break near-ties deterministically by id.
    if (!best || cand.publishedAt < best.publishedAt ||
        (cand.publishedAt === best.publishedAt && cand.id < best.id)) {
      best = cand;
    }
  }
  return { canonical: best };
}
