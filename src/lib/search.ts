import type { NewsCategory, ReportEvent, Topic } from "./types";

/**
 * Full-text search over the archive. Pure and dependency-free:
 * - AND semantics: every query token must match somewhere.
 * - Weighted fields: title > topics/categories/entities > summary/excerpt.
 * - Recency tiebreak: fresher stories edge out equally relevant older ones.
 *
 * Runs entirely in-process over the (capped) archive — no external index
 * needed at this scale. Semantic/embedding search remains a roadmap item;
 * this lexical scorer is honest about what it is and fully testable.
 */

/** The fields we search, with weights (higher = stronger match signal). */
const FIELD_WEIGHTS = {
  title: 6,
  topics: 4,
  categories: 3,
  entities: 3,
  keyPoints: 2,
  summary: 2,
  excerpt: 2,
  significance: 1,
  source: 1,
} as const;

type SearchableField = keyof typeof FIELD_WEIGHTS;

export interface SearchFilters {
  category?: NewsCategory;
  topic?: Topic;
  limit?: number;
  offset?: number;
}

export interface SearchHit {
  story: ReportEvent;
  score: number;
  /** Which fields matched (deduped, for the UI to show "matched in title"). */
  matchedIn: SearchableField[];
}

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from", "has",
  "have", "in", "is", "it", "its", "of", "on", "or", "that", "the", "to", "was",
  "were", "will", "with", "what", "when", "why", "how", "who",
]);

export function tokenize(query: string): string[] {
  return query
    .toLowerCase()
    .split(/[^a-z0-9+#]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

function haystack(story: ReportEvent): Record<SearchableField, string> {
  return {
    title: story.title.toLowerCase(),
    topics: story.topics.join(" ").toLowerCase(),
    categories: (story.categories ?? []).join(" ").toLowerCase(),
    entities: (story.enrichment?.entities ?? []).join(" ").toLowerCase(),
    keyPoints: (story.enrichment?.keyPoints ?? []).join(" ").toLowerCase(),
    summary: `${story.summary} ${story.enrichment?.summary ?? ""}`.toLowerCase(),
    excerpt: (story.excerpt ?? "").toLowerCase(),
    significance: (story.enrichment?.significance ?? story.why ?? "").toLowerCase(),
    source: story.source.toLowerCase(),
  };
}

/**
 * Score one story against the token list. Returns null when any token fails
 * to match (AND semantics — a story missing one token is not a hit).
 */
export function scoreStory(
  story: ReportEvent,
  tokens: string[],
  now = Date.now(),
): { score: number; matchedIn: SearchableField[] } | null {
  const fields = haystack(story);
  let score = 0;
  const matchedIn = new Set<SearchableField>();
  for (const token of tokens) {
    let tokenBest = 0;
    for (const field of Object.keys(FIELD_WEIGHTS) as SearchableField[]) {
      if (fields[field].includes(token)) {
        tokenBest = Math.max(tokenBest, FIELD_WEIGHTS[field]);
        matchedIn.add(field);
      }
    }
    if (tokenBest === 0) return null; // AND semantics
    score += tokenBest;
  }
  // Recency tiebreak: up to +4 for a story from the last 48h, decaying.
  const ageHours = Math.max(0, (now - story.publishedAt) / 3_600_000);
  score += Math.max(0, 4 - ageHours / 12);
  return { score: Math.round(score * 10) / 10, matchedIn: [...matchedIn] };
}

export function searchStories(
  stories: ReportEvent[],
  query: string,
  filters: SearchFilters = {},
): { total: number; hits: SearchHit[] } {
  const tokens = tokenize(query);
  const now = Date.now();
  const scored: SearchHit[] = [];
  for (const story of stories) {
    if (filters.category && !(story.categories ?? []).includes(filters.category)) continue;
    if (filters.topic && !story.topics.includes(filters.topic)) continue;
    if (tokens.length === 0) continue;
    const result = scoreStory(story, tokens, now);
    if (result) scored.push({ story, ...result });
  }
  scored.sort((a, b) => b.score - a.score || b.story.publishedAt - a.story.publishedAt);
  const limit = Math.max(1, Math.min(50, filters.limit ?? 20));
  const offset = Math.max(0, Math.min(10_000, filters.offset ?? 0));
  return { total: scored.length, hits: scored.slice(offset, offset + limit) };
}
