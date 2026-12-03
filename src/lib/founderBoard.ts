import type { SourceId } from "./types";
import { clusterStories, otherSourcesInCluster } from "./dedup";
import type { Clusterable } from "./dedup";
import { founderFeed } from "./relevance";
import type { RelevanceInput } from "./relevance";

/**
 * The board, built once.
 *
 * Two surfaces wanted the same thing — "the stories worth a founder's morning,
 * in order, with duplicates folded" — and were each doing it differently: the
 * front page ranked by relevance, while the river showed the newest 120 by
 * arrival order and its own page description claimed ranking it did not do.
 * One builder means the two cannot drift apart again.
 *
 * The window is the important part. Clustering is cheap now, but scoring and
 * clustering a 2,000-story archive on every request is work nobody sees: the
 * board is today's board, and twenty stories from a busy morning always sit
 * inside the newest few hundred.
 */
export const BOARD_WINDOW = 400;

export interface BoardCard extends Clusterable, RelevanceInput {
  alsoOn?: SourceId[] | null;
}

export interface FounderBoard<T extends BoardCard> {
  /** Ranked, de-duplicated, consumer content excluded — the board itself. */
  ranked: T[];
  /** How many near-duplicates were folded into a card above. */
  clustered: number;
  /** How many stories the window considered. */
  windowed: number;
  /** True when the archive is larger than the window, so callers can say so. */
  truncated: boolean;
}

export function buildFounderBoard<T extends BoardCard>(
  cards: readonly T[],
  options: { window?: number; now?: number } = {},
): FounderBoard<T> {
  const window = options.window ?? BOARD_WINDOW;
  const now = options.now ?? Date.now();
  const windowed = [...cards]
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, window);
  const clustered = clusterStories(windowed).map((cluster) => ({
    ...cluster.primary,
    alsoOn: otherSourcesInCluster(cluster),
  })) as T[];
  const ranked = founderFeed(clustered, { now }).map((entry) => entry.item);
  return {
    ranked,
    clustered: windowed.length - clustered.length,
    windowed: windowed.length,
    truncated: cards.length > windowed.length,
  };
}

/**
 * Split a ranked board into a hero set and everything after it, with no id in
 * both. Callers that render several modules on one page use this instead of
 * slicing independently — which is how the same story ended up in three cards.
 */
export function splitBoard<T extends BoardCard>(
  ranked: readonly T[],
  heroSize: number,
): { hero: T[]; remainder: T[] } {
  const hero = ranked.slice(0, heroSize);
  const heroIds = new Set(hero.map((card) => card.id));
  return { hero, remainder: ranked.filter((card) => !heroIds.has(card.id)) };
}
