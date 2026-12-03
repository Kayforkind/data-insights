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

/**
 * Stories filed onto a desk by membership, not by lead desk.
 *
 * A story carries every desk it belongs to, so /category/x shows all of them —
 * which is the honest definition of "what is on this desk". The Atrium's desk
 * tiles counted lead-desk membership instead, so a story whose lead desk was
 * Politics appeared as 6 stories on /category/state-domestic and 0 on the tile,
 * and readers were right to read that as broken. Both now ask this function.
 */
export function storiesFiledOnDesk(stories: ReportEvent[], desk: NewsCategory): ReportEvent[] {
  return uniqueByStoryId(
    stories.filter((story) => (story.categories ?? []).includes(desk)),
  ).sort((a, b) => b.publishedAt - a.publishedAt);
}

/** One pass for every desk's size, on the same definition the desk pages use. */
export function deskCounts(stories: ReportEvent[]): Map<NewsCategory, number> {
  const counts = new Map<NewsCategory, number>();
  for (const story of uniqueByStoryId(stories)) {
    for (const desk of new Set(story.categories ?? [])) {
      counts.set(desk, (counts.get(desk) ?? 0) + 1);
    }
  }
  return counts;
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
