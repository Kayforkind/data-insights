import type { ReportEvent } from "./types";

/**
 * Related-story graph: which archived stories belong next to this one?
 *
 * Score = shared topics (3 each) + shared categories (2 each, max 2 counted)
 * + shared significant title tokens (1 each, max 3) + same source (1)
 * + syndicated on the same other source (1). Requires a minimum score so we
 * never show unrelated filler. Pure and testable.
 */

const STOPWORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "but", "by", "for", "from", "has",
  "have", "in", "is", "it", "its", "of", "on", "or", "that", "the", "to", "was",
  "were", "will", "with", "new", "says", "after", "over", "amid",
]);

function titleTokens(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length > 2 && !STOPWORDS.has(t)),
  );
}

export interface RelatedHit {
  story: ReportEvent;
  score: number;
  reasons: string[];
}

export function relatedStories(
  story: ReportEvent,
  pool: ReportEvent[],
  limit = 4,
): RelatedHit[] {
  const storyTokens = titleTokens(story.title);
  const storyCats = new Set(story.categories ?? []);
  const storyAlsoOn = new Set(story.alsoOn ?? []);

  const hits: RelatedHit[] = [];
  for (const other of pool) {
    if (other.id === story.id) continue;
    let score = 0;
    const reasons: string[] = [];

    const sharedTopics = other.topics.filter((t) => story.topics.includes(t));
    if (sharedTopics.length > 0) {
      score += 3 * sharedTopics.length;
      reasons.push(sharedTopics.slice(0, 2).join(" + "));
    }

    let catBoost = 0;
    for (const c of other.categories ?? []) {
      if (storyCats.has(c) && catBoost < 4) {
        catBoost += 2;
        if (!reasons.includes(c)) reasons.push(c);
      }
    }
    score += catBoost;

    let tokenBoost = 0;
    for (const token of titleTokens(other.title)) {
      if (storyTokens.has(token) && tokenBoost < 3) tokenBoost += 1;
    }
    score += tokenBoost;

    if (other.source === story.source) {
      score += 1;
      reasons.push("same source");
    }
    // Syndication is symmetric: either side may record the shared outlet.
    if (
      storyAlsoOn.has(other.source) ||
      (other.alsoOn ?? []).includes(story.source) ||
      (other.alsoOn ?? []).some((s) => storyAlsoOn.has(s))
    ) {
      score += 1;
      reasons.push("syndicated together");
    }

    if (score >= 3) {
      hits.push({ story: other, score, reasons: reasons.slice(0, 3) });
    }
  }

  hits.sort(
    (a, b) => b.score - a.score || b.story.publishedAt - a.story.publishedAt,
  );
  return hits.slice(0, limit);
}
