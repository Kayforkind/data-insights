import { primaryCategory } from "./categories";
import type { NewsCategory, ReportEvent, SourceId, Topic } from "./types";

/**
 * Presentation queries over the on-disk story archive.
 * One story id appears at most once — the archive is the store; we never
 * re-list a syndicated copy as a second card.
 */

export function uniqueByStoryId(stories: ReportEvent[]): ReportEvent[] {
  const seen = new Set<string>();
  const out: ReportEvent[] = [];
  for (const story of stories) {
    if (!story.id || seen.has(story.id)) continue;
    seen.add(story.id);
    out.push(story);
  }
  return out;
}

/** Stories whose canonical intake is this feed. Syndicated copies stay on the canonical card. */
export function storiesFiledFrom(stories: ReportEvent[], source: SourceId): ReportEvent[] {
  return uniqueByStoryId(stories.filter((story) => story.source === source)).sort(
    (a, b) => b.publishedAt - a.publishedAt,
  );
}

export function storiesOnTopic(stories: ReportEvent[], topic: Topic): ReportEvent[] {
  return uniqueByStoryId(stories.filter((story) => (story.topics ?? []).includes(topic))).sort(
    (a, b) => b.publishedAt - a.publishedAt,
  );
}

export function storiesOnDesk(stories: ReportEvent[], desk: NewsCategory): ReportEvent[] {
  return uniqueByStoryId(
    stories.filter((story) => primaryCategory(story.categories) === desk),
  ).sort((a, b) => b.publishedAt - a.publishedAt);
}

/** Page hero: the busiest real desk, not the leftover Other bucket. */
export function leadDesk(
  groups: { desk: NewsCategory; stories: ReportEvent[] }[],
): NewsCategory | undefined {
  return groups.find((group) => group.desk !== "Other")?.desk ?? groups[0]?.desk;
}

export function groupByPrimaryDesk(
  stories: ReportEvent[],
): { desk: NewsCategory; stories: ReportEvent[] }[] {
  const buckets = new Map<NewsCategory, ReportEvent[]>();
  for (const story of uniqueByStoryId(stories)) {
    const desk = primaryCategory(story.categories);
    const list = buckets.get(desk) ?? [];
    list.push(story);
    buckets.set(desk, list);
  }
  return [...buckets.entries()]
    .map(([desk, grouped]) => ({
      desk,
      stories: grouped.sort((a, b) => b.publishedAt - a.publishedAt),
    }))
    .sort((a, b) => b.stories.length - a.stories.length || a.desk.localeCompare(b.desk));
}
