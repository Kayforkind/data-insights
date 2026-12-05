import { readDoc, writeDoc } from "./storage";
import type {
  NewsCategory,
  ReportEvent,
  SocialPulse,
  SourceId,
  StoryEnrichment,
  StoryRevision,
  Topic,
} from "./types";
import type { StoryFingerprint } from "./incremental";
import { classifyCategories } from "./categories";
import { decodeEntities } from "./rights";
import { normalizeImageUrl } from "./imageUrl";
import { extractCanonicalStoryId } from "./storySlug";
import { applyStoryImagePlan } from "./storyImageQuality";
import { findCanonicalDuplicate, titleKey } from "./dedup";

/**
 * Persistent hot + sharded-cold story archive.
 *
 * `stories.json` keeps the newest `HOT_STORY_LIMIT` (2,000) stories for fast
 * home/board rendering. Whenever ingest exceeds the hot window, older stories
 * are spilled cleanly into monthly/sequential cold shards
 * (`stories-vault-YYYY-MM-01.json`, capped at 1,500 stories each), indexed in
 * `stories-vault-index.json`, and indexed for full-text search in quarterly
 * directory docs (`stories-vault-dir-YYYY-QN.json`) **before** trimming the
 * hot window — so zero stories ever roll off or get deleted.
 */

const STORIES_DOC = "stories.json";
const VAULT_INDEX_DOC = "stories-vault-index.json";
const VAULT_SHARD_PREFIX = "stories-vault-";
const VAULT_DIR_PREFIX = "stories-vault-dir-";

/** Fast hot working set held in `stories.json`. */
export const HOT_STORY_LIMIT = 2_000;

/** Hard cap per cold shard so every KV value stays ~3–4.5 MB (<25 MB limit). */
export const MAX_STORIES_PER_SHARD = 1_500;

type Archive = {
  stories: Record<string, ReportEvent>;
  updatedAt: number;
};

export interface VaultShardMeta {
  shard: string;
  month: string;
  count: number;
  oldestAt: number;
  newestAt: number;
  updatedAt: number;
}

export interface StoryVaultIndex {
  byId: Record<string, string>;
  shards: Record<string, VaultShardMeta>;
  quarters: string[];
  updatedAt: number;
}

export interface StoryVaultShard {
  shard: string;
  month: string;
  stories: Record<string, ReportEvent>;
  updatedAt: number;
}

export interface VaultDirectoryEntry {
  id: string;
  title: string;
  url: string;
  source: SourceId;
  publishedAt: number;
  summary: string;
  excerpt?: string;
  categories?: NewsCategory[];
  topics: Topic[];
  entities?: string[];
  significance?: string;
  shard: string;
}

interface VaultDirectoryDoc {
  quarter: string;
  entries: Record<string, VaultDirectoryEntry>;
  updatedAt: number;
}

export interface ArchiveStats {
  hotCount: number;
  vaultCount: number;
  totalCount: number;
  vaultShardCount: number;
  shards: VaultShardMeta[];
  updatedAt: number;
}

function utcMonthKey(ms: number): string {
  const d = new Date(Number.isFinite(ms) && ms > 0 ? ms : Date.now());
  return d.toISOString().slice(0, 7);
}

function utcQuarterKey(ms: number): string {
  const d = new Date(Number.isFinite(ms) && ms > 0 ? ms : Date.now());
  const y = d.getUTCFullYear();
  const q = Math.floor(d.getUTCMonth() / 3) + 1;
  return `${y}-Q${q}`;
}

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

async function readArchive(fresh = false): Promise<Archive> {
  const parsed = await readDoc<Archive>(STORIES_DOC, { fresh });
  if (parsed && typeof parsed === "object" && parsed.stories) return parsed;
  // First run or corrupted file — start fresh.
  return { stories: {}, updatedAt: 0 };
}

async function writeArchive(archive: Archive): Promise<void> {
  await writeDoc(STORIES_DOC, archive, { compact: true });
}

async function readVaultIndex(fresh = false): Promise<StoryVaultIndex> {
  const parsed = await readDoc<StoryVaultIndex>(VAULT_INDEX_DOC, { fresh });
  if (parsed && typeof parsed === "object" && parsed.byId && parsed.shards) {
    return {
      byId: parsed.byId,
      shards: parsed.shards,
      quarters: Array.isArray(parsed.quarters) ? parsed.quarters : [],
      updatedAt: parsed.updatedAt ?? 0,
    };
  }
  return { byId: {}, shards: {}, quarters: [], updatedAt: 0 };
}

function selectShardForMonth(
  index: StoryVaultIndex,
  month: string,
  maxPerShard: number,
): string {
  const existing = Object.values(index.shards)
    .filter((s) => s.month === month)
    .sort((a, b) => a.shard.localeCompare(b.shard));
  for (let i = existing.length - 1; i >= 0; i -= 1) {
    if (existing[i].count < maxPerShard) return existing[i].shard;
  }
  const nextNum = existing.length + 1;
  return `${month}-${String(nextNum).padStart(2, "0")}`;
}

function toDirectoryEntry(story: ReportEvent, shard: string): VaultDirectoryEntry {
  return {
    id: story.id,
    title: story.title,
    url: story.url,
    source: story.source,
    publishedAt: story.publishedAt,
    summary: story.summary.slice(0, 400),
    ...(story.excerpt ? { excerpt: story.excerpt.slice(0, 280) } : {}),
    ...(story.categories?.length ? { categories: story.categories } : {}),
    topics: story.topics,
    ...(story.enrichment?.entities?.length
      ? { entities: story.enrichment.entities.slice(0, 12) }
      : {}),
    ...(story.enrichment?.significance
      ? { significance: story.enrichment.significance.slice(0, 220) }
      : {}),
    shard,
  };
}

function recomputeShardMeta(shardKey: string, doc: StoryVaultShard, now: number): VaultShardMeta {
  const stories = Object.values(doc.stories);
  let oldestAt = Number.POSITIVE_INFINITY;
  let newestAt = 0;
  for (const s of stories) {
    if (s.publishedAt < oldestAt) oldestAt = s.publishedAt;
    if (s.publishedAt > newestAt) newestAt = s.publishedAt;
  }
  return {
    shard: shardKey,
    month: doc.month,
    count: stories.length,
    oldestAt: Number.isFinite(oldestAt) ? oldestAt : now,
    newestAt,
    updatedAt: now,
  };
}

/**
 * Persist overflow stories into sharded KV documents + quarterly search
 * directories and update `stories-vault-index.json` **before** the hot archive
 * trims them out — preserving zero-roll-off crash safety.
 */
async function spillStoriesToVault(
  overflow: ReportEvent[],
  index: StoryVaultIndex,
  maxPerShard: number,
): Promise<void> {
  if (overflow.length === 0) return;
  const now = Date.now();
  const shardCache = new Map<string, StoryVaultShard>();
  const dirCache = new Map<string, VaultDirectoryDoc>();

  const loadShard = async (shardKey: string, month: string): Promise<StoryVaultShard> => {
    const cached = shardCache.get(shardKey);
    if (cached) return cached;
    const disk = await readDoc<StoryVaultShard>(`${VAULT_SHARD_PREFIX}${shardKey}.json`, { fresh: true });
    const doc: StoryVaultShard =
      disk && typeof disk === "object" && disk.stories
        ? disk
        : { shard: shardKey, month, stories: {}, updatedAt: now };
    shardCache.set(shardKey, doc);
    return doc;
  };

  const loadDir = async (quarter: string): Promise<VaultDirectoryDoc> => {
    const cached = dirCache.get(quarter);
    if (cached) return cached;
    const disk = await readDoc<VaultDirectoryDoc>(`${VAULT_DIR_PREFIX}${quarter}.json`, { fresh: true });
    const doc: VaultDirectoryDoc =
      disk && typeof disk === "object" && disk.entries
        ? disk
        : { quarter, entries: {}, updatedAt: now };
    dirCache.set(quarter, doc);
    return doc;
  };

  for (const story of overflow) {
    if (!story?.id) continue;
    const month = utcMonthKey(story.publishedAt);
    const assigned = index.byId[story.id];
    const shardKey = assigned ?? selectShardForMonth(index, month, maxPerShard);
    const shardDoc = await loadShard(shardKey, index.shards[shardKey]?.month ?? month);
    const prev = shardDoc.stories[story.id];
    shardDoc.stories[story.id] = prev
      ? {
          ...prev,
          ...story,
          enrichment: prev.enrichment ?? story.enrichment,
          revisions: prev.revisions ?? story.revisions,
          socialPulse: mergeSocialPulse(story.socialPulse, prev.socialPulse),
        }
      : story;
    shardDoc.updatedAt = now;

    index.byId[story.id] = shardKey;
    index.shards[shardKey] = recomputeShardMeta(shardKey, shardDoc, now);

    const quarter = utcQuarterKey(story.publishedAt);
    const dirDoc = await loadDir(quarter);
    dirDoc.entries[story.id] = toDirectoryEntry(shardDoc.stories[story.id], shardKey);
    dirDoc.updatedAt = now;
    if (!index.quarters.includes(quarter)) {
      index.quarters.push(quarter);
    }
  }

  index.quarters.sort().reverse();
  index.updatedAt = now;

  // Write Shard -> Quarterly Search Dir -> Vault Index before hot trim.
  for (const [shardKey, doc] of shardCache) {
    await writeDoc(`${VAULT_SHARD_PREFIX}${shardKey}.json`, doc, { compact: true });
  }
  for (const [quarter, doc] of dirCache) {
    await writeDoc(`${VAULT_DIR_PREFIX}${quarter}.json`, doc, { compact: true });
  }
  await writeDoc(VAULT_INDEX_DOC, index, { compact: true });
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
export async function mergeStoriesIntoArchive(
  events: ReportEvent[],
  opts?: { hotLimit?: number; maxPerShard?: number },
): Promise<number> {
  const hotLimit = Math.max(1, opts?.hotLimit ?? HOT_STORY_LIMIT);
  const maxPerShard = Math.max(1, opts?.maxPerShard ?? MAX_STORIES_PER_SHARD);
  const run = queue.then(async () => {
    const [archive, vaultIndex] = await Promise.all([
      readArchive(true),
      readVaultIndex(true),
    ]);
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
      // Already archived permanently in a cold vault shard — never duplicate back into hot.
      if (vaultIndex.byId[event.id]) {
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
    // Keep the hot working window bounded at `hotLimit`, spilling overflow to
    // permanent monthly KV shards BEFORE trimming hot storage (zero roll-off).
    const all = Object.values(archive.stories).sort(
      (a, b) => b.publishedAt - a.publishedAt,
    );
    if (all.length > hotLimit) {
      const overflow = all.slice(hotLimit);
      await spillStoriesToVault(overflow, vaultIndex, maxPerShard);
      const keep = new Set(all.slice(0, hotLimit).map((s) => s.id));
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

export async function readStory(idOrSlug: string): Promise<ReportEvent | null> {
  const id = extractCanonicalStoryId(idOrSlug);
  if (!/^[a-z0-9-]+$/i.test(id)) return null;
  const archive = await readArchive();
  const hot = archive.stories[id];
  if (hot) return backfillCategories(hot);

  const index = await readVaultIndex();
  const shardKey = index.byId[id];
  if (!shardKey) return null;
  const shard = await readDoc<StoryVaultShard>(`${VAULT_SHARD_PREFIX}${shardKey}.json`);
  const cold = shard?.stories?.[id];
  return cold ? backfillCategories(cold) : null;
}

/** Read one permanent vault shard (`YYYY-MM-NN`), newest first. */
export async function readVaultShard(shard: string): Promise<ReportEvent[]> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(shard)) return [];
  const doc = await readDoc<StoryVaultShard>(`${VAULT_SHARD_PREFIX}${shard}.json`);
  if (!doc || typeof doc !== "object" || !doc.stories) return [];
  return Object.values(doc.stories)
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .map((s) => backfillCategories(s));
}

function directoryEntryToSearchableStory(entry: VaultDirectoryEntry): ReportEvent {
  const hasEnrichMeta = Boolean(entry.entities?.length || entry.significance);
  return backfillCategories({
    id: entry.id,
    source: entry.source,
    title: entry.title,
    url: entry.url,
    publishedAt: entry.publishedAt,
    who: "",
    what: entry.title,
    when: "",
    where: "",
    why: entry.significance ?? entry.summary,
    how: "",
    summary: entry.summary,
    ...(entry.excerpt ? { excerpt: entry.excerpt } : {}),
    contentBasis: "api-metadata",
    impacts: [],
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    ...(entry.categories?.length ? { categories: entry.categories } : {}),
    topics: entry.topics ?? [],
    ...(hasEnrichMeta
      ? {
          enrichment: {
            summary: entry.summary,
            keyPoints: [],
            significance: entry.significance ?? "",
            entities: entry.entities ?? [],
            sentiment: "neutral",
            impactScore: 50,
            confidence: "medium",
            whatToWatch: [],
            model: "vault-directory",
            generatedAt: entry.publishedAt,
          },
        }
      : {}),
  });
}

/**
 * Full searchable corpus across the hot window plus up to `maxQuarters`
 * permanent cold vault directory shards (deduplicated, hot wins).
 */
export async function readAllSearchableStories(maxQuarters = 8): Promise<ReportEvent[]> {
  const [hot, index] = await Promise.all([readArchiveStories(), readVaultIndex()]);
  if (index.quarters.length === 0) return hot;

  const seen = new Set(hot.map((s) => s.id));
  const quarterIds = index.quarters.slice(0, maxQuarters);
  const dirs = await Promise.all(
    quarterIds.map((q) => readDoc<VaultDirectoryDoc>(`${VAULT_DIR_PREFIX}${q}.json`)),
  );

  const combined = [...hot];
  for (const dir of dirs) {
    if (!dir || typeof dir !== "object" || !dir.entries) continue;
    for (const entry of Object.values(dir.entries)) {
      if (!entry?.id || seen.has(entry.id)) continue;
      seen.add(entry.id);
      combined.push(directoryEntryToSearchableStory(entry));
    }
  }
  return combined.sort((a, b) => b.publishedAt - a.publishedAt);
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

/** Persist AI analysis for one story (hot archive or permanent cold shard). */
export async function updateStoryEnrichment(
  id: string,
  enrichment: StoryEnrichment,
): Promise<void> {
  if (!/^[a-z0-9-]+$/i.test(id)) return;
  const run = queue.then(async () => {
    const archive = await readArchive(true);
    const story = archive.stories[id];
    if (story) {
      archive.stories[id] = { ...story, enrichment };
      await writeArchive(archive);
      return;
    }
    const index = await readVaultIndex(true);
    const shardKey = index.byId[id];
    if (!shardKey) return;
    const shard = await readDoc<StoryVaultShard>(`${VAULT_SHARD_PREFIX}${shardKey}.json`, { fresh: true });
    const cold = shard?.stories?.[id];
    if (!shard || !cold) return;
    const updatedStory: ReportEvent = { ...cold, enrichment };
    shard.stories[id] = updatedStory;
    shard.updatedAt = Date.now();
    await writeDoc(`${VAULT_SHARD_PREFIX}${shardKey}.json`, shard, { compact: true });
    const quarter = utcQuarterKey(updatedStory.publishedAt);
    const dir = await readDoc<VaultDirectoryDoc>(`${VAULT_DIR_PREFIX}${quarter}.json`, { fresh: true });
    if (dir && dir.entries[id]) {
      dir.entries[id] = toDirectoryEntry(updatedStory, shardKey);
      dir.updatedAt = shard.updatedAt;
      await writeDoc(`${VAULT_DIR_PREFIX}${quarter}.json`, dir, { compact: true });
    }
  });
  queue = run.catch(() => undefined);
  return run;
}

/** Store the story-image studio's art-direction brief on the archive row. */
export async function patchStoryImagePrompt(id: string, prompt: string): Promise<void> {
  if (!/^[a-z0-9-]+$/i.test(id)) return;
  const run = queue.then(async () => {
    const archive = await readArchive(true);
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
    const archive = await readArchive(true);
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
    const archive = await readArchive(true);
    const story = archive.stories[id];
    if (story) {
      archive.stories[id] = { ...story, socialPulse };
      await writeArchive(archive);
      return;
    }
    const index = await readVaultIndex(true);
    const shardKey = index.byId[id];
    if (!shardKey) return;
    const shard = await readDoc<StoryVaultShard>(`${VAULT_SHARD_PREFIX}${shardKey}.json`, { fresh: true });
    const cold = shard?.stories?.[id];
    if (!shard || !cold) return;
    shard.stories[id] = { ...cold, socialPulse };
    shard.updatedAt = Date.now();
    await writeDoc(`${VAULT_SHARD_PREFIX}${shardKey}.json`, shard, { compact: true });
  });
  queue = run.catch(() => undefined);
  return run;
}

export async function patchStoryImages(
  updates: { id: string; imageUrl: string }[],
): Promise<number> {
  if (updates.length === 0) return 0;
  const run = queue.then(async () => {
    const archive = await readArchive(true);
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

/** Hot window + permanent cold vault statistics. */
export async function archiveStats(): Promise<ArchiveStats> {
  const [archive, index] = await Promise.all([readArchive(), readVaultIndex()]);
  const hotIds = new Set(Object.keys(archive.stories));
  let vaultCount = 0;
  for (const id of Object.keys(index.byId)) {
    if (!hotIds.has(id)) vaultCount += 1;
  }
  const shards = Object.values(index.shards).sort(
    (a, b) => b.newestAt - a.newestAt || b.shard.localeCompare(a.shard),
  );
  return {
    hotCount: hotIds.size,
    vaultCount,
    totalCount: hotIds.size + vaultCount,
    vaultShardCount: shards.length,
    shards,
    updatedAt: Math.max(archive.updatedAt || 0, index.updatedAt || 0),
  };
}

export async function archiveCount(): Promise<number> {
  return (await archiveStats()).totalCount;
}

/** Last time a merge wrote the archive (0 if it has never been written). */
export async function archiveUpdatedAt(): Promise<number> {
  const [archive, index] = await Promise.all([readArchive(), readVaultIndex()]);
  return Math.max(archive.updatedAt || 0, index.updatedAt || 0);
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

/** Count stored stories per source across hot archive + searchable cold vault directories. */
export async function archivedCountsBySource(): Promise<Partial<Record<SourceId, number>>> {
  const stories = await readAllSearchableStories();
  const counts: Partial<Record<SourceId, number>> = {};
  for (const story of stories) {
    counts[story.source] = (counts[story.source] ?? 0) + 1;
    if (Array.isArray(story.alsoOn)) {
      for (const alt of story.alsoOn) {
        if (alt && alt !== story.source) {
          counts[alt] = (counts[alt] ?? 0) + 1;
        }
      }
    }
  }
  return counts;
}
