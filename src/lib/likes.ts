import { readReactions, reactToStory, type ReactionCounts } from "./reactions";

/**
 * Legacy like facade — now a thin delegate over the multi-reaction store
 * (lib/reactions.ts). Kept so the /api/likes and /api/stories/[id]/like
 * contracts stay unchanged while reactions.json is the single source of truth.
 */

export async function readLikes(): Promise<Record<string, number>> {
  const all: Record<string, ReactionCounts> = await readReactions();
  return Object.fromEntries(
    Object.entries(all)
      .map(([id, c]) => [id, c.like] as const)
      .filter(([, n]) => n > 0),
  );
}

export async function readLike(id: string): Promise<number> {
  const counts = await readReactions();
  return counts[id]?.like ?? 0;
}

/** Adjust a story's like count (floored at 0). Returns the new count. */
export async function likeStory(id: string, liked: boolean): Promise<number> {
  const counts = await reactToStory(id, "like", liked);
  return counts.like;
}
