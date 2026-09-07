import { titleKey } from "./dedup";
import { stableStoryId } from "./storyArchive";
import type { RawEvent, SourceId } from "./types";

/** Enough of an archived story to decide whether a feed item is new or changed. */
export type StoryFingerprint = {
  title: string;
  imageUrl?: string;
};

/**
 * Pull this item into the archive when it is new, the headline was rewritten,
 * or an image appeared for a story that previously had none. Score-only
 * churn (HN points) is ignored so every tick does not rewrite the store.
 */
export function shouldIngestEvent(
  incoming: { title: string; url: string; imageUrl?: string },
  existing?: StoryFingerprint,
): boolean {
  if (!incoming.url || !incoming.title) return false;
  if (!existing) return true;
  if (titleKey(incoming.title) !== titleKey(existing.title)) return true;
  if (!existing.imageUrl && incoming.imageUrl) return true;
  return false;
}

export function uniqueSourceIds(stories: { source: SourceId }[]): SourceId[] {
  const seen = new Set<SourceId>();
  const out: SourceId[] = [];
  for (const story of stories) {
    if (seen.has(story.source)) continue;
    seen.add(story.source);
    out.push(story.source);
  }
  return out;
}

/** Deduped feed items that are missing from the archive or materially changed. */
export function selectIncoming(
  events: RawEvent[],
  fingerprints: Map<string, StoryFingerprint>,
): RawEvent[] {
  const out: RawEvent[] = [];
  const seen = new Set<string>();
  for (const event of events) {
    if (!event.url || !event.title) continue;
    const id = stableStoryId(event.source, event.url);
    if (seen.has(id)) continue;
    seen.add(id);
    if (shouldIngestEvent(event, fingerprints.get(id))) out.push(event);
  }
  return out;
}
