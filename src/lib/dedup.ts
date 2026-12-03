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
  return [...tokenList(title)].sort().join(" ");
}

/** The significant words in a headline, in order. */
function tokenList(title: string): string[] {
  return title
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
}

function tokens(title: string): Set<string> {
  return new Set(tokenList(title));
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

/**
 * Render-time clustering.
 *
 * Merge-time dedup (`findCanonicalDuplicate`) can only compare a new event
 * against what is already archived, so it happily keeps the second and third
 * outlet that arrived inside the same poll. The home page then showed the same
 * event three times — the audit's "Waymo ×2". This pass runs over what is
 * about to be rendered, where the whole set is finally visible at once.
 */
export interface Clusterable {
  id: string;
  title: string;
  source: SourceId;
  publishedAt: number;
  alsoOn?: SourceId[] | null;
}

export interface StoryCluster<T extends Clusterable> {
  /** The card to render — the first (highest-ranked) member of the cluster. */
  primary: T;
  duplicates: T[];
  /** Every source that ran the story, primary first, de-duplicated. */
  sources: SourceId[];
}

/**
 * Fold near-duplicate stories into one cluster each, preserving input order:
 * call it on a relevance-ranked list and the strongest member becomes the card.
 *
 * The obvious implementation — for each story, scan every cluster so far — is
 * quadratic, and the home page hands this the whole archive: 2,000 stories took
 * 18.5 seconds of CPU on the real data set, which is more than a Cloudflare
 * Worker is allowed to spend on one request. It did not fail loudly; the page
 * simply streamed an empty suspense boundary and the homepage went blank in
 * production. So candidates are now generated from an inverted token index,
 * and `areDuplicateTitles` remains the only judge of what actually matches.
 *
 * Two guards keep the index honest and cheap:
 * - Tokens carried by most of the corpus ("openai", "google") generate nothing;
 *   they cannot discriminate between two headlines anyway.
 * - Only stories published within a week of each other are compared. A story
 *   and its rewrite are hours apart; two headlines that share words six months
 *   apart are two different events.
 */
const MAX_TOKEN_DOCUMENTS = 40;
const CLUSTER_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function clusterStories<T extends Clusterable>(stories: readonly T[]): StoryCluster<T>[] {
  const prepared = stories.map((story) => ({ story, words: tokenList(story.title) }));

  // Inverted index: token → the stories containing it (bounded per token).
  const postings = new Map<string, number[]>();
  for (let i = 0; i < prepared.length; i += 1) {
    for (const word of new Set(prepared[i].words)) {
      const list = postings.get(word);
      if (list) {
        if (list.length <= MAX_TOKEN_DOCUMENTS) list.push(i);
      } else {
        postings.set(word, [i]);
      }
    }
  }

  const clusterOf = new Array<number>(prepared.length).fill(-1);
  const clusters: StoryCluster<T>[] = [];

  for (let i = 0; i < prepared.length; i += 1) {
    if (clusterOf[i] !== -1) continue;
    const { story, words } = prepared[i];

    // Candidate clusters: those sharing at least one discriminating token with
    // this story and close enough in time to be the same event.
    const shared = new Map<number, number>();
    for (const word of new Set(words)) {
      const list = postings.get(word);
      if (!list || list.length > MAX_TOKEN_DOCUMENTS) continue;
      for (const j of list) {
        if (j >= i) continue;
        const other = prepared[j].story;
        if (Math.abs(other.publishedAt - story.publishedAt) > CLUSTER_WINDOW_MS) continue;
        shared.set(j, (shared.get(j) ?? 0) + 1);
      }
    }

    let target = -1;
    for (const j of shared.keys()) {
      const candidate = clusterOf[j];
      if (candidate === -1) continue;
      // `areDuplicateTitles` is the authority; the shared-token count is only
      // a cheap reason to ask it. First match wins, so the result does not
      // depend on Map iteration order beyond input order.
      if (areDuplicateTitles(story.title, clusters[candidate].primary.title)) {
        target = candidate;
        break;
      }
    }

    if (target === -1) {
      clusterOf[i] = clusters.length;
      clusters.push({
        primary: story,
        duplicates: [],
        sources: [story.source, ...(story.alsoOn ?? [])].filter((s, k, arr) => arr.indexOf(s) === k),
      });
      continue;
    }

    clusterOf[i] = target;
    const cluster = clusters[target];
    cluster.duplicates.push(story);
    for (const source of [story.source, ...(story.alsoOn ?? [])]) {
      if (!cluster.sources.includes(source)) cluster.sources.push(source);
    }
  }
  return clusters;
}



/**
 * The real venue matters: two stories about "Las Vegas" that are otherwise
 * dissimilar are not duplicates, and `areDuplicateTitles` already refuses them.
 * These helpers only name what the cluster found, for the card UI.
 */
export function otherSourcesInCluster<T extends Clusterable>(
  cluster: StoryCluster<T>,
): SourceId[] {
  return cluster.sources.filter((s) => s !== cluster.primary.source);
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
