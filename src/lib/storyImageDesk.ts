import { readArchiveStoriesRaw } from "./storyArchive";
import { storyArtWorklist, type StoryArtReason } from "./storyImageQuality";
import { poolDepth, readImagePools } from "./storyImagePools";

/**
 * The picture desk: what needs art, and how far along the studio is.
 *
 * Ground truth is the stored archive, not the reader's view — a card may hide
 * a rejected image, but the studio still has to paint over what is in the row.
 * Shared by the admin page (server-rendered first paint) and the admin API.
 */

/** How many pending stories the panel lists (the queue itself is unbounded). */
export const STORY_IMAGE_LIST_LIMIT = 24;

export interface StoryImageQueueItem {
  id: string;
  title: string;
  source: string;
  reason: StoryArtReason;
}

export interface StoryImageDeskCounts {
  total: number;
  /** Stories showing a real, un-shared publisher picture. */
  photos: number;
  /** Stories already carrying a generated illustration. */
  painted: number;
  missing: number;
  weak: number;
  duplicate: number;
  briefed: number;
}

export interface StoryImageDeskSnapshot {
  counts: StoryImageDeskCounts;
  pendingTotal: number;
  pending: StoryImageQueueItem[];
  /**
   * The art book: found pictures already searched for and waiting to be
   * claimed. Deeper is better — every candidate here is a story that can be
   * illustrated without painting or another rate-limited search.
   */
  pools: { phrases: number; candidates: number };
}

export async function storyImageDeskSnapshot(): Promise<StoryImageDeskSnapshot> {
  const stories = await readArchiveStoriesRaw();
  const { items, counts } = storyArtWorklist(stories);
  const byId = new Map(stories.map((story) => [story.id, story]));

  return {
    counts: {
      ...counts,
      painted: stories.filter((story) => story.imageUrl?.includes("/api/story-image/")).length,
    },
    pendingTotal: items.length,
    pools: poolDepth(await readImagePools()),
    pending: items.slice(0, STORY_IMAGE_LIST_LIMIT).map((item) => {
      const story = byId.get(item.id);
      return {
        id: item.id,
        reason: item.reason,
        title: story?.title ?? item.id,
        source: story?.source ?? "",
      };
    }),
  };
}
