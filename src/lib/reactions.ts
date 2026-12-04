import { readDoc, writeDoc } from "./storage";
import { extractCanonicalStoryId } from "./storySlug";

/**
 * Multi-reaction store: { [storyId]: { like, insight, spark } }.
 *
 * Extends the original like-only model. The legacy likes.json (a flat
 * { id: number } map) is migrated once into the `like` column so no prior
 * engagement is lost. Client keeps per-browser "did I react" state in
 * localStorage; the server owns the aggregate counts.
 */

export const REACTION_TYPES = ["like", "insight", "spark"] as const;
export type ReactionType = (typeof REACTION_TYPES)[number];

export interface ReactionCounts {
  like: number;
  insight: number;
  spark: number;
}

const REACTIONS_DOC = "reactions.json";
const LEGACY_DOC = "likes.json";

let queue: Promise<unknown> = Promise.resolve();

function zero(): ReactionCounts {
  return { like: 0, insight: 0, spark: 0 };
}

/** Pure delta math, exported for tests. */
export function applyReaction(
  counts: ReactionCounts,
  type: ReactionType,
  on: boolean,
): ReactionCounts {
  const next = { ...counts };
  next[type] = Math.max(0, (next[type] ?? 0) + (on ? 1 : -1));
  return next;
}

async function migrateLegacyLikes(target: Record<string, ReactionCounts>): Promise<void> {
  const legacy = await readDoc<Record<string, number>>(LEGACY_DOC);
  if (!legacy) return;
  for (const [id, n] of Object.entries(legacy)) {
    if (Number.isFinite(n) && n > 0 && !target[id]) {
      target[id] = { ...zero(), like: n };
    }
  }
}

async function readAll(): Promise<Record<string, ReactionCounts>> {
  const parsed = await readDoc<Record<string, Partial<ReactionCounts>>>(REACTIONS_DOC);
  if (parsed && typeof parsed === "object") {
    const out: Record<string, ReactionCounts> = {};
    for (const [id, c] of Object.entries(parsed)) {
      out[id] = { like: c.like ?? 0, insight: c.insight ?? 0, spark: c.spark ?? 0 };
    }
    return out;
  }
  // first run — migrate legacy likes into the fresh store
  const fresh: Record<string, ReactionCounts> = {};
  await migrateLegacyLikes(fresh);
  if (Object.keys(fresh).length > 0) await writeAll(fresh);
  return {};
}

async function writeAll(counts: Record<string, ReactionCounts>): Promise<void> {
  await writeDoc(REACTIONS_DOC, counts);
}

export async function readReactions(): Promise<Record<string, ReactionCounts>> {
  return readAll();
}

export async function readReactionsFor(idOrSlug: string): Promise<ReactionCounts> {
  const id = extractCanonicalStoryId(idOrSlug);
  if (!/^[a-z0-9-]+$/i.test(id)) return zero();
  return (await readAll())[id] ?? zero();
}

/** Toggle a reaction for a story (floored at 0). Returns the new counts. */
export async function reactToStory(
  idOrSlug: string,
  type: ReactionType,
  on: boolean,
): Promise<ReactionCounts> {
  const id = extractCanonicalStoryId(idOrSlug);
  if (!/^[a-z0-9-]+$/i.test(id)) throw new Error("invalid story id");
  if (!REACTION_TYPES.includes(type)) throw new Error("invalid reaction type");
  const run = queue.then(async () => {
    const all = await readAll();
    const next = applyReaction(all[id] ?? zero(), type, on);
    all[id] = next;
    await writeAll(all);
    return next;
  });
  queue = run.catch(() => undefined);
  return run;
}
