import { readDoc, writeDoc } from "./storage";
import { ideaConvictionScore, ideaIdFor, upgradeIdeaQuality } from "./ideaQuality";
import { extractCanonicalIdeaId } from "./ideaSlug";
import type { GeneratedIdea, NewsCategory } from "./types";

export { ideaIdFor };

export type IdeaSortKey = "conviction" | "newest" | "signal" | "novelty";

/**
 * Persistent hot + sharded-cold startup idea archive.
 *
 * `ideas.json` holds the newest `HOT_IDEA_LIMIT` (2,000) ideas for fast
 * `/ideas` board pagination. Overflow ideas spill automatically into monthly
 * sequential shards (`ideas-vault-YYYY-MM-01.json`, capped at 1,500 per shard)
 * indexed by `ideas-vault-index.json` **before** trimming the hot document,
 * so zero startup ideas roll off or get lost.
 */

const IDEAS_DOC = "ideas.json";
const IDEAS_VAULT_INDEX_DOC = "ideas-vault-index.json";
const IDEAS_VAULT_PREFIX = "ideas-vault-";

/** Fast hot working set held in `ideas.json`. */
export const HOT_IDEA_LIMIT = 2_000;

/** Hard cap per cold shard so every KV value stays ~3–4 MB (<25 MB limit). */
export const MAX_IDEAS_PER_SHARD = 1_500;

type IdeaArchive = {
  ideas: Record<string, GeneratedIdea>;
  updatedAt: number;
};

export interface IdeaVaultShardMeta {
  shard: string;
  month: string;
  count: number;
  updatedAt: number;
}

export interface IdeaVaultIndex {
  byId: Record<string, string>;
  byStoryId: Record<string, string[]>;
  shards: Record<string, IdeaVaultShardMeta>;
  updatedAt: number;
}

interface IdeaVaultShard {
  shard: string;
  month: string;
  ideas: Record<string, GeneratedIdea>;
  updatedAt: number;
}

export interface IdeaArchiveStats {
  hotCount: number;
  vaultCount: number;
  totalCount: number;
  vaultShardCount: number;
  updatedAt: number;
}

let queue: Promise<unknown> = Promise.resolve();
let allIdeasCache: { at: number; ideas: GeneratedIdea[] } | null = null;
const ALL_IDEAS_CACHE_TTL_MS = 15_000;

function utcMonthKey(ms: number): string {
  const d = new Date(Number.isFinite(ms) && ms > 0 ? ms : Date.now());
  return d.toISOString().slice(0, 7);
}

async function readArchive(fresh = false): Promise<IdeaArchive> {
  return (
    (await readDoc<IdeaArchive>(IDEAS_DOC, { fresh })) ?? { ideas: {}, updatedAt: 0 }
  );
}

async function writeArchive(archive: IdeaArchive): Promise<void> {
  await writeDoc(IDEAS_DOC, archive, { compact: true });
}

async function readVaultIndex(fresh = false): Promise<IdeaVaultIndex> {
  const parsed = await readDoc<IdeaVaultIndex>(IDEAS_VAULT_INDEX_DOC, { fresh });
  if (parsed && typeof parsed === "object" && parsed.byId && parsed.shards) {
    return {
      byId: parsed.byId,
      byStoryId: parsed.byStoryId ?? {},
      shards: parsed.shards,
      updatedAt: parsed.updatedAt ?? 0,
    };
  }
  return { byId: {}, byStoryId: {}, shards: {}, updatedAt: 0 };
}

function selectShardForMonth(
  index: IdeaVaultIndex,
  month: string,
  maxPerShard: number,
): string {
  const existing = Object.values(index.shards)
    .filter((s) => s.month === month)
    .sort((a, b) => a.shard.localeCompare(b.shard));
  for (let i = existing.length - 1; i >= 0; i -= 1) {
    if (existing[i].count < maxPerShard) return existing[i].shard;
  }
  return `${month}-${String(existing.length + 1).padStart(2, "0")}`;
}

async function spillIdeasToVault(
  overflow: GeneratedIdea[],
  index: IdeaVaultIndex,
  maxPerShard: number,
): Promise<void> {
  if (overflow.length === 0) return;
  const now = Date.now();
  const shardCache = new Map<string, IdeaVaultShard>();

  const loadShard = async (shardKey: string, month: string): Promise<IdeaVaultShard> => {
    const cached = shardCache.get(shardKey);
    if (cached) return cached;
    const disk = await readDoc<IdeaVaultShard>(`${IDEAS_VAULT_PREFIX}${shardKey}.json`, { fresh: true });
    const doc: IdeaVaultShard =
      disk && typeof disk === "object" && disk.ideas
        ? disk
        : { shard: shardKey, month, ideas: {}, updatedAt: now };
    shardCache.set(shardKey, doc);
    return doc;
  };

  for (const idea of overflow) {
    if (!idea?.id) continue;
    const month = utcMonthKey(idea.generatedAt);
    const assigned = index.byId[idea.id];
    const shardKey = assigned ?? selectShardForMonth(index, month, maxPerShard);
    const shardDoc = await loadShard(shardKey, index.shards[shardKey]?.month ?? month);
    shardDoc.ideas[idea.id] = { ...shardDoc.ideas[idea.id], ...idea };
    shardDoc.updatedAt = now;

    index.byId[idea.id] = shardKey;
    const storyShards = index.byStoryId[idea.storyId] ?? [];
    if (!storyShards.includes(shardKey)) {
      index.byStoryId[idea.storyId] = [...storyShards, shardKey];
    }
    index.shards[shardKey] = {
      shard: shardKey,
      month: shardDoc.month,
      count: Object.keys(shardDoc.ideas).length,
      updatedAt: now,
    };
  }

  index.updatedAt = now;

  for (const [shardKey, doc] of shardCache) {
    await writeDoc(`${IDEAS_VAULT_PREFIX}${shardKey}.json`, doc, { compact: true });
  }
  await writeDoc(IDEAS_VAULT_INDEX_DOC, index, { compact: true });
}

/**
 * Upsert ideas (dedupe by id). Existing ideas are refreshed in place; excess
 * beyond `hotLimit` spills into permanent KV shards before trimming hot state.
 */
export async function upsertIdeas(
  ideas: GeneratedIdea[],
  opts?: { hotLimit?: number; maxPerShard?: number },
): Promise<number> {
  const hotLimit = Math.max(1, opts?.hotLimit ?? HOT_IDEA_LIMIT);
  const maxPerShard = Math.max(1, opts?.maxPerShard ?? MAX_IDEAS_PER_SHARD);
  const run = queue.then(async () => {
    const [archive, vaultIndex] = await Promise.all([
      readArchive(true),
      readVaultIndex(true),
    ]);
    let added = 0;
    for (const idea of ideas) {
      if (!idea?.id) continue;
      if (!archive.ideas[idea.id]) {
        if (vaultIndex.byId[idea.id]) continue;
        added += 1;
      }
      archive.ideas[idea.id] = { ...archive.ideas[idea.id], ...idea };
    }
    const all = Object.values(archive.ideas).sort((a, b) => b.generatedAt - a.generatedAt);
    if (all.length > hotLimit) {
      const overflow = all.slice(hotLimit);
      await spillIdeasToVault(overflow, vaultIndex, maxPerShard);
      const keep = new Set(all.slice(0, hotLimit).map((i) => i.id));
      archive.ideas = Object.fromEntries(
        Object.entries(archive.ideas).filter(([id]) => keep.has(id)),
      );
    }
    archive.updatedAt = Date.now();
    await writeArchive(archive);
    allIdeasCache = null;
    return added;
  });
  queue = run.catch(() => undefined);
  return run;
}

/** All hot ideas, upgraded for display quality, newest generation first. */
export async function readIdeas(): Promise<GeneratedIdea[]> {
  const archive = await readArchive();
  return Object.values(archive.ideas)
    .map((idea) => upgradeIdeaQuality(idea))
    .sort((a, b) => b.generatedAt - a.generatedAt);
}

/**
 * Full uncapped idea archive merging hot `ideas.json` with all permanent cold
 * monthly shards (`ideas-vault-*.json`). Uses a 15s in-isolate cache cleared
 * immediately on `upsertIdeas` so paging and filtering stay fast with zero
 * 2,000-item ceiling.
 */
export async function readAllIdeas(opts?: { fresh?: boolean }): Promise<GeneratedIdea[]> {
  const now = Date.now();
  if (!opts?.fresh && allIdeasCache && now - allIdeasCache.at < ALL_IDEAS_CACHE_TTL_MS) {
    return allIdeasCache.ideas;
  }

  const [archive, index] = await Promise.all([
    readArchive(opts?.fresh),
    readVaultIndex(opts?.fresh),
  ]);
  const shardKeys = Object.keys(index.shards);
  const shards =
    shardKeys.length > 0
      ? await Promise.all(
          shardKeys.map((key) =>
            readDoc<IdeaVaultShard>(`${IDEAS_VAULT_PREFIX}${key}.json`, { fresh: opts?.fresh }),
          ),
        )
      : [];

  const merged = new Map<string, GeneratedIdea>();
  for (const shard of shards) {
    if (!shard?.ideas) continue;
    for (const idea of Object.values(shard.ideas)) {
      if (idea?.id) merged.set(idea.id, upgradeIdeaQuality(idea));
    }
  }
  // Hot archive always supersedes cold shard copies on duplicate IDs.
  for (const idea of Object.values(archive.ideas)) {
    if (idea?.id) merged.set(idea.id, upgradeIdeaQuality(idea));
  }

  const sorted = [...merged.values()].sort((a, b) => b.generatedAt - a.generatedAt);
  allIdeasCache = { at: now, ideas: sorted };
  return sorted;
}

/** Sort ideas deterministically by conviction, market signal, novelty, or newest. */
export function sortIdeas(
  ideas: readonly GeneratedIdea[],
  sort: IdeaSortKey = "conviction",
): GeneratedIdea[] {
  const copy = [...ideas];
  if (sort === "conviction") {
    copy.sort((a, b) => {
      const diff = ideaConvictionScore(b) - ideaConvictionScore(a);
      return diff !== 0 ? diff : b.generatedAt - a.generatedAt;
    });
  } else if (sort === "signal") {
    copy.sort((a, b) => {
      const diff = b.marketSignal - a.marketSignal;
      return diff !== 0 ? diff : ideaConvictionScore(b) - ideaConvictionScore(a);
    });
  } else if (sort === "novelty") {
    copy.sort((a, b) => {
      const diff = b.novelty - a.novelty;
      return diff !== 0 ? diff : ideaConvictionScore(b) - ideaConvictionScore(a);
    });
  } else {
    copy.sort((a, b) => b.generatedAt - a.generatedAt);
  }
  return copy;
}

/**
 * Look up one idea by raw ID or SEO slug across the hot archive first and
 * cold monthly shards second so every permanent `/ideas/[slug]` URL resolves.
 */
export async function readIdeaById(slugOrId: string): Promise<GeneratedIdea | null> {
  const id = extractCanonicalIdeaId(slugOrId);
  if (!id) return null;
  const archive = await readArchive();
  const hotHit = archive.ideas[id];
  if (hotHit) return upgradeIdeaQuality(hotHit);

  const index = await readVaultIndex();
  const shardKey = index.byId[id];
  if (!shardKey) return null;
  const shard = await readDoc<IdeaVaultShard>(`${IDEAS_VAULT_PREFIX}${shardKey}.json`);
  const vaulted = shard?.ideas?.[id];
  return vaulted ? upgradeIdeaQuality(vaulted) : null;
}

/**
 * One page of ideas across the full uncapped archive (hot + cold vault shards),
 * sorted server-side with optional category and keyword filtering.
 */
export async function readIdeaPage(
  limit = 24,
  offset = 0,
  sort: IdeaSortKey = "conviction",
  opts?: { category?: string; query?: string },
): Promise<{ ideas: GeneratedIdea[]; total: number; vaultTotal: number }> {
  const all = await readAllIdeas();
  const cat = opts?.category?.trim() || "";
  const q = opts?.query?.trim().toLowerCase() || "";

  let filtered = all;
  if (cat && cat !== "All") {
    filtered = filtered.filter((i) => i.categories.includes(cat as NewsCategory));
  }
  if (q) {
    filtered = filtered.filter((i) => {
      const hay = [
        i.title,
        i.problem,
        i.description,
        i.audience ?? "",
        i.storyTitle,
        i.format ?? "",
        i.topics.join(" "),
        i.categories.join(" "),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  const ordered = sortIdeas(filtered, sort);
  const start = Math.max(0, Math.min(offset, ordered.length));
  return {
    ideas: ordered.slice(start, start + Math.max(0, limit)),
    total: ordered.length,
    vaultTotal: all.length,
  };
}

/** Ideas sparked by one specific story (searches hot archive + cold shards). */
export async function readIdeasForStory(storyId: string): Promise<GeneratedIdea[]> {
  const [hot, index] = await Promise.all([readIdeas(), readVaultIndex()]);
  const matches = new Map<string, GeneratedIdea>();
  for (const idea of hot) {
    if (idea.storyId === storyId) matches.set(idea.id, idea);
  }
  const shardKeys = index.byStoryId[storyId] ?? [];
  if (shardKeys.length > 0) {
    const shards = await Promise.all(
      shardKeys.map((key) => readDoc<IdeaVaultShard>(`${IDEAS_VAULT_PREFIX}${key}.json`)),
    );
    for (const shard of shards) {
      if (!shard?.ideas) continue;
      for (const idea of Object.values(shard.ideas)) {
        if (idea.storyId === storyId && !matches.has(idea.id)) {
          matches.set(idea.id, upgradeIdeaQuality(idea));
        }
      }
    }
  }
  return [...matches.values()].sort((a, b) => b.generatedAt - a.generatedAt);
}

/** Story ids that already have at least one idea across hot + vault archives. */
export async function storyIdsWithIdeas(): Promise<Set<string>> {
  const [all, index] = await Promise.all([readIdeas(), readVaultIndex()]);
  const ids = new Set(all.map((i) => i.storyId));
  for (const storyId of Object.keys(index.byStoryId)) {
    ids.add(storyId);
  }
  return ids;
}

/** Hot window + permanent cold vault statistics for startup ideas. */
export async function ideaStats(): Promise<IdeaArchiveStats> {
  const [archive, index] = await Promise.all([readArchive(), readVaultIndex()]);
  const hotIds = new Set(Object.keys(archive.ideas));
  let vaultCount = 0;
  for (const id of Object.keys(index.byId)) {
    if (!hotIds.has(id)) vaultCount += 1;
  }
  return {
    hotCount: hotIds.size,
    vaultCount,
    totalCount: hotIds.size + vaultCount,
    vaultShardCount: Object.keys(index.shards).length,
    updatedAt: Math.max(archive.updatedAt || 0, index.updatedAt || 0),
  };
}

export async function ideaCount(): Promise<number> {
  return (await ideaStats()).totalCount;
}
