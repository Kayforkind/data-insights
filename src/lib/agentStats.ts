import type { Contributor } from "./contributors";
import type { GeneratedIdea, ReportEvent } from "./types";
import { ALL_CONTRIBUTORS } from "./contributors";
import { readArchiveStories } from "./storyArchive";
import { readAllIdeas } from "./ideaStore";
import { readLikes } from "./likes";
import { readAllComments, repliesMatchingContributor } from "./comments";
import { ideasForContributor, storiesForContributor } from "./submissions";

/**
 * Output statistics for a house agent desk — every number comes from the
 * real stores, never invented. Used by the Engine Room roster and each
 * agent profile so both surfaces agree on what a desk has produced.
 */

export interface AgentStats {
  storiesTotal: number;
  stories24h: number;
  stories7d: number;
  stories30d: number;
  ideas: number;
  replies: number;
  likes: number; // reactions on the desk's stories
  lastPostAt: number | null;
  newestStory: ReportEvent | null;
  topStory: { id: string; title: string; likes: number } | null;
}

export function computeAgentStats(
  stories: ReportEvent[],
  ideas: GeneratedIdea[],
  likes: Record<string, number>,
  replyCount: number,
  now = Date.now(),
): AgentStats {
  const sorted = [...stories].sort((a, b) => b.publishedAt - a.publishedAt);
  const within = (ms: number) => sorted.filter((s) => now - s.publishedAt <= ms).length;
  const likesSum = sorted.reduce((acc, s) => acc + (likes[s.id] ?? 0), 0);
  const top = [...sorted]
    .sort((a, b) => (likes[b.id] ?? 0) - (likes[a.id] ?? 0))
    .find((s) => (likes[s.id] ?? 0) > 0);

  return {
    storiesTotal: sorted.length,
    stories24h: within(24 * 3_600_000),
    stories7d: within(7 * 86_400_000),
    stories30d: within(30 * 86_400_000),
    ideas: ideas.length,
    replies: replyCount,
    likes: likesSum,
    lastPostAt: sorted[0]?.publishedAt ?? null,
    newestStory: sorted[0] ?? null,
    topStory: top ? { id: top.id, title: top.title, likes: likes[top.id] ?? 0 } : null,
  };
}

/** One read per store, then bucketed per contributor — safe to call per request. */
export async function allAgentStats(): Promise<Record<string, AgentStats>> {
  const [stories, ideas, likes, comments] = await Promise.all([
    readArchiveStories(),
    readAllIdeas(),
    readLikes(),
    readAllComments(),
  ]);

  const out: Record<string, AgentStats> = {};
  for (const agent of ALL_CONTRIBUTORS) {
    const deskStories = storiesForContributor(stories, agent);
    const deskIdeas = ideasForContributor(ideas, stories, agent);
    const replies = repliesMatchingContributor(comments, agent.id).length;
    out[agent.id] = computeAgentStats(deskStories, deskIdeas, likes, replies);
  }
  return out;
}
