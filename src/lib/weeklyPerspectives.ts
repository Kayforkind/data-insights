import type { PerspectiveRecord } from "./perspectives";

/**
 * Weekly quote elevation (roadmap item: "strongest perspective quotes
 * elevated into the weekly review").
 *
 * The weekly review has spoken in aggregates — themes, coverage, shares. This
 * module adds the one thing aggregates can't carry: what actual people said.
 * Selection is deterministic and honest:
 *
 * - Only approved comments from `clustered` records (a cluster summary gives
 *   the quote its context on the page).
 * - Ranked by likes with a language-diversity guarantee (no language holds
 *   more than half the slots when others exist).
 * - Each quote ≤200 chars, pointing back at its story and stance cluster.
 * - `n of m comments read` and capture method print with the section, per the
 *   house honesty rules.
 */

export interface ElevatedQuote {
  storyId: string;
  commentId: string;
  author: string;
  /** Original text, capped. */
  text: string;
  /** Machine translation when the original is not English (original kept). */
  translated?: string;
  language: string;
  stance: string;
  likes: number;
  /** Story title for the link card. */
  storyTitle: string;
  /** The cluster summary this quote belongs to — context on the page. */
  clusterSummary: string;
  captureMethod: string;
  /** Comments kept vs fetched for the source story (honesty label). */
  commentsKept: number;
  commentsFetched: number;
}

const MAX_TEXT = 200;
const MAX_QUOTES = 6;

function score(q: { likes: number; text: string; stance: string }): number {
  // Liked, substantive, on-topic text rises; very short quips sink.
  const lengthBonus = Math.min(q.text.length / 80, 1.5);
  const stanceBonus = q.stance === "regional-lens" || q.stance === "correction" ? 0.5 : 0;
  return (q.likes ?? 0) + lengthBonus + stanceBonus;
}

/** Pure selection over records for the week's stories. */
export function elevateQuotes(
  stories: { id: string; title: string }[],
  records: (PerspectiveRecord | null)[],
  cap = MAX_QUOTES,
): ElevatedQuote[] {
  const titles = new Map(stories.map((s) => [s.id, s.title]));
  const pool: (ElevatedQuote & { _score: number })[] = [];

  for (const record of records) {
    if (!record || record.synthesis !== "clustered") continue;
    const storyId = record.storyId;
    const storyTitle = titles.get(storyId) ?? storyId;
    const byId = new Map(record.comments.map((c) => [c.id, c]));
    for (const cluster of record.clusters) {
      for (const cid of cluster.sampleCommentIds) {
        const c = byId.get(cid);
        if (!c || c.status !== "approved") continue;
        const text = c.text.replace(/\s+/g, " ").trim().slice(0, MAX_TEXT);
        if (text.length < 20) continue;
        pool.push({
          storyId,
          commentId: c.id,
          author: c.author,
          text,
          translated: c.translated,
          language: c.language,
          stance: cluster.stance,
          likes: c.likes ?? 0,
          storyTitle,
          clusterSummary: cluster.summary,
          captureMethod: record.captureMethod,
          commentsKept: record.videos.reduce((n, v) => n + v.commentsKept, 0),
          commentsFetched: record.videos.reduce((n, v) => n + v.commentsFetched, 0),
          _score: score({ likes: c.likes ?? 0, text, stance: cluster.stance }),
        });
      }
    }
  }

  // Rank, then enforce language diversity: no language holds more than half
  // the slots when any other language exists in the pool (en included) —
  // this is the documented rule, and now the actual one.
  pool.sort((a, b) => b._score - a._score);
  const out: (ElevatedQuote & { _score: number })[] = [];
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
  return out.map(({ _score, ...q }) => q);
}

/** One-line provenance for the section header, e.g. "42 comments read across 3 stories". */
export function quoteProvenance(quotes: ElevatedQuote[]): string {
  if (quotes.length === 0) return "";
  const stories = new Set(quotes.map((q) => q.storyId));
  const read = Math.max(...quotes.map((q) => q.commentsKept));
  const fetched = Math.max(...quotes.map((q) => q.commentsFetched));
  const langs = new Set(quotes.map((q) => q.language));
  return [
    `${quotes.length} quotes from ${stories.size} stor${stories.size === 1 ? "y" : "ies"}`,
    `${read} of ${fetched} comments read`,
    langs.size > 1 ? `${langs.size} languages` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
