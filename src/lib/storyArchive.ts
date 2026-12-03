import { readDoc, writeDoc } from "./storage";
import type { ReportEvent, SocialPulse, StoryEnrichment, SourceId, StoryRevision } from "./types";
import type { StoryFingerprint } from "./incremental";
import { classifyCategories } from "./categories";
import { decodeEntities } from "./rights";
import { normalizeImageUrl } from "./imageUrl";
import { applyStoryImagePlan } from "./storyImageQuality";
import { findCanonicalDuplicate, titleKey } from "./dedup";

/**
 * Persistent, append-only story archive (JSON on disk — the local store).
 *
 * Page loads read from here. Network ingest (scheduler / Refresh) upserts only
 * new or rewritten stories by stable id and never deletes existing ones, so
 * the river survives feed rollover.
 */

const STORIES_DOC = "stories.json";

/** Hard safety valve so the file cannot grow forever (years of stories). */
const MAX_STORIES = 2_000;

type Archive = {
  stories: Record<string, ReportEvent>;
  updatedAt: number;
};

/** Normalize a URL before hashing so feed variants of the same story collide. */
function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw);
    for (const key of [...u.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|ref|at_|cmp)/i.test(key)) u.searchParams.delete(key);
    }
    u.hash = "";
    let s = u.toString();
    if (s.endsWith("/")) s = s.slice(0, -1);
    return s;
  } catch {
    return raw;
  }
}

/**
 * Stable, filesystem-safe story id derived from the source + canonical URL.
 * Unlike positional ids, the same story keeps the same id across refreshes,
 * so `/story/{id}` permalinks never break.
 */
export function stableStoryId(source: SourceId, url: string): string {
  const normalized = normalizeUrl(url);
  let h = 5381;
  for (let i = 0; i < normalized.length; i++) {
    h = ((h << 5) + h + normalized.charCodeAt(i)) | 0;
  }
  const base36 = Math.abs(h).toString(36).padStart(7, "0");
  return `${source}-${base36}`;
}

let queue: Promise<unknown> = Promise.resolve();

async function readArchive(): Promise<Archive> {
  const parsed = await readDoc<Archive>(STORIES_DOC);
  if (parsed && typeof parsed === "object" && parsed.stories) return parsed;
  // First run or corrupted file — start fresh.
  return { stories: {}, updatedAt: 0 };
}

async function writeArchive(archive: Archive): Promise<void> {
  await writeDoc(STORIES_DOC, archive);
}

/** Syndication window: the same wire story appears across sources within days. */
const DEDUP_WINDOW_MS = 7 * 24 * 3_600_000;

/** Keep at most the last 10 corrections per story. */
const MAX_REVISIONS = 10;

/**
 * Pure correction check, exported for tests: did the source materially change
 * the story since we archived it? Only a headline rewrite counts — image and
 * score refreshes are normal, and excerpt tweaks alone are noise.
 */
export function detectRevision(existing: ReportEvent, incoming: ReportEvent): StoryRevision | null {
  if (!incoming.title || titleKey(incoming.title) === titleKey(existing.title)) return null;
  return {
    previousTitle: existing.title,
    newTitle: incoming.title,
    notedAt: Date.now(),
  };
}

/** Keep filled audience comments when ingest only sends a score stub. */
export function mergeSocialPulse(
  incoming?: SocialPulse,
  existing?: SocialPulse,
): SocialPulse | undefined {
  if (!incoming) return existing;
  if (!existing) return incoming;
  if (incoming.reactions.length > 0) return incoming;
  if (existing.reactions.length > 0) {
    return {
      ...incoming,
      reactions: existing.reactions,
      commentCount: incoming.commentCount ?? existing.commentCount,
    };
  }
  return incoming;
}

/**
 * Upsert events into the archive. Existing stories are refreshed in place
 * (newer image/excerpt/score) but never removed. Brand-new stories are first
 * checked for cross-source duplicates (same wire story on two feeds): the
 * earlier-published story stays canonical and the extra source is recorded in
 * its `alsoOn`, so the archive doesn't grow duplicate cards. Returns how many
 * brand-new stories were added.
 */
export async function mergeStoriesIntoArchive(events: ReportEvent[]): Promise<number> {
  const run = queue.then(async () => {
    const archive = await readArchive();
    let added = 0;
    for (const event of events) {
      if (!event?.id) continue;
      const existing = archive.stories[event.id];
      if (existing) {
        // Already tracked — refresh in place. Enrichment always wins over the
        // (enrichment-free) synthesized event. A materially changed headline
        // is a correction: keep the old one in `revisions` for transparency.
        const revision = detectRevision(existing, event);
        archive.stories[event.id] = {
          ...existing,
          ...event,
          imageUrl: event.imageUrl || existing.imageUrl,
          excerpt: event.excerpt || existing.excerpt,
          enrichment: existing.enrichment ?? event.enrichment,
          socialPulse: mergeSocialPulse(event.socialPulse, existing.socialPulse),
          ...(revision
            ? {
                revisions: [...(existing.revisions ?? []), revision].slice(-MAX_REVISIONS),
                updatedAt: revision.notedAt,
              }
            : {}),
        };
        continue;
      }
      // Brand-new story: is it the same wire story already archived from a
      // different source? Compare only against a recent window for speed.
      const candidates = Object.values(archive.stories).filter(
        (s) => Math.abs(s.publishedAt - event.publishedAt) < DEDUP_WINDOW_MS,
      );
      const { canonical } = findCanonicalDuplicate(
        { id: event.id, title: event.title, source: event.source, publishedAt: event.publishedAt },
        candidates,
      );
      if (canonical && canonical.id !== event.id) {
        const alsoOn = canonical.alsoOn ?? [];
        if (event.source !== canonical.source && !alsoOn.includes(event.source)) {
          canonical.alsoOn = [...alsoOn, event.source];
        }
        continue; // syndicated copy — absorb into the canonical story
      }
      added += 1;
      archive.stories[event.id] = event;
    }
    // Enforce the safety cap by dropping the very oldest stories only.
    const all = Object.values(archive.stories).sort(
      (a, b) => b.publishedAt - a.publishedAt,
    );
    if (all.length > MAX_STORIES) {
      const keep = new Set(all.slice(0, MAX_STORIES).map((s) => s.id));
      archive.stories = Object.fromEntries(
        Object.entries(archive.stories).filter(([id]) => keep.has(id)),
      );
    }
    archive.updatedAt = Date.now();
    await writeArchive(archive);
    return added;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** Ground truth: every archived story, newest first, exactly as stored. */
export async function readArchiveStoriesRaw(): Promise<ReportEvent[]> {
  const archive = await readArchive();
  return Object.values(archive.stories)
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .map((s) => backfillCategories(s));
}

/**
 * Stories as readers see them: same order, but every card carries a real,
 * un-shared picture. Publisher chrome (logos, social/OG defaults) and images
 * already shown on a newer story are dropped here, so the card falls back to
 * commissioned art (or its typographic plate) instead of a blank-looking
 * tile. The stored rows are untouched — writers, the studio and the archive
 * itself use readArchiveStoriesRaw for ground truth.
 */
export async function readArchiveStories(): Promise<ReportEvent[]> {
  return applyStoryImagePlan(await readArchiveStoriesRaw());
}

export async function readStory(id: string): Promise<ReportEvent | null> {
  if (!/^[a-z0-9-]+$/i.test(id)) return null;
  const archive = await readArchive();
  const story = archive.stories[id];
  return story ? backfillCategories(story) : null;
}

/** Stories archived before categories existed get classified on read; titles
 * from older ingest runs get their HTML entities decoded for display. A
 * persisted "Other" is also recomputed — the classifier improves over time,
 * so old defaults shouldn't stick forever. */
function backfillCategories(story: ReportEvent): ReportEvent {
  const primary = story.categories?.[0];
  const needsCategories = !story.categories || story.categories.length === 0 || primary === "Other";
  const needsDecode = /&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/.test(story.title);
  const imageUrl = normalizeImageUrl(story.imageUrl) ?? story.imageUrl;
  if (!needsCategories && !needsDecode && imageUrl === story.imageUrl) return story;
  const title = needsDecode ? decodeEntities(story.title) : story.title;
  const categories = needsCategories
    ? classifyCategories(title, story.excerpt, story.source)
    : story.categories;
  return { ...story, title, categories, imageUrl };
}

/** Persist AI analysis for one story (merge-safe: only touches enrichment). */
export async function updateStoryEnrichment(
  id: string,
  enrichment: StoryEnrichment,
): Promise<void> {
  if (!/^[a-z0-9-]+$/i.test(id)) return;
  const run = queue.then(async () => {
    const archive = await readArchive();
    const story = archive.stories[id];
    if (!story) return;
    archive.stories[id] = { ...story, enrichment };
    await writeArchive(archive);
  });
  queue = run.catch(() => undefined);
  return run;
}

/** Store the story-image studio's art-direction brief on the archive row. */
export async function patchStoryImagePrompt(id: string, prompt: string): Promise<void> {
  if (!/^[a-z0-9-]+$/i.test(id)) return;
  const run = queue.then(async () => {
    const archive = await readArchive();
    const story = archive.stories[id];
    if (!story) return;
    archive.stories[id] = { ...story, storyImagePrompt: prompt };
    await writeArchive(archive);
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** Record a FOUND image (Wikipedia/Openverse) + its museum-label credit. */
export async function patchStoryFoundImage(
  updates: { id: string; imageUrl: string; credit: string }[],
): Promise<number> {
  if (updates.length === 0) return 0;
  const run = queue.then(async () => {
    const archive = await readArchive();
    let n = 0;
    for (const { id, imageUrl, credit } of updates) {
      const story = archive.stories[id];
      if (!story || story.imageUrl === imageUrl) continue;
      archive.stories[id] = { ...story, imageUrl, imageCredit: credit };
      n += 1;
    }
    if (n > 0) await writeArchive(archive);
    return n;
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function updateStorySocialPulse(
  id: string,
  socialPulse: SocialPulse,
): Promise<void> {
  if (!/^[a-z0-9-]+$/i.test(id)) return;
  const run = queue.then(async () => {
    const archive = await readArchive();
    const story = archive.stories[id];
    if (!story) return;
    archive.stories[id] = { ...story, socialPulse };
    await writeArchive(archive);
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function patchStoryImages(
  updates: { id: string; imageUrl: string }[],
): Promise<number> {
  if (updates.length === 0) return 0;
  const run = queue.then(async () => {
    const archive = await readArchive();
    let n = 0;
    for (const { id, imageUrl } of updates) {
      const story = archive.stories[id];
      if (!story || story.imageUrl === imageUrl) continue;
      archive.stories[id] = { ...story, imageUrl };
      n += 1;
    }
    if (n > 0) await writeArchive(archive);
    return n;
  });
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function archiveCount(): Promise<number> {
  const archive = await readArchive();
  return Object.keys(archive.stories).length;
}

/** Last time a merge wrote the archive (0 if it has never been written). */
export async function archiveUpdatedAt(): Promise<number> {
  const archive = await readArchive();
  return archive.updatedAt;
}

/** Compact map used to skip unchanged feed items during incremental ingest. */
export async function storyFingerprints(): Promise<Map<string, StoryFingerprint>> {
  const archive = await readArchive();
  const fingerprints = new Map<string, StoryFingerprint>();
  for (const story of Object.values(archive.stories)) {
    fingerprints.set(story.id, { title: story.title, imageUrl: story.imageUrl });
  }
  return fingerprints;
}
