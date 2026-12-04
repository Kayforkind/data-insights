import { reactToStory } from "./reactions";
import { readStoryViewsFor, readStoryViewTotals } from "./storyViews";

/**
 * Engagement count facade — cards and legacy `/api/likes` now expose total
 * story views (human browsers + non-human crawlers/AI agents, seeded from
 * legacy `reactions.like` so historical counts are preserved).
 * `likeStory` stays intact for backward compatibility with `/api/stories/[id]/like`.
 */

export async function readLikes(): Promise<Record<string, number>> {
  return readStoryViewTotals();
}

export async function readLike(id: string): Promise<number> {
  return (await readStoryViewsFor(id)).total;
}

/** Adjust a story's legacy like count (floored at 0). Returns the new count. */
export async function likeStory(id: string, liked: boolean): Promise<number> {
  const counts = await reactToStory(id, "like", liked);
  return counts.like;
}
