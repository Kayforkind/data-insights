import { readDoc, writeDoc } from "./storage";
import { defaultWatchlist, type WatchlistEntry } from "./perspectiveDiscover";

/**
 * The perspectives watchlist — named channels we always check first (plan
 * note 02 §2, admin-managed via the admin UI; env is the seed/fallback).
 *
 * Resolution order: JSON store (.data-insights/watchlist.json, edited by the
 * admin UI) → curated defaults below → env var. This keeps the engine working
 * out of the box while letting the operator add channels without a deploy.
 *
 * Channel IDs are real YouTube channel ids. When a curated entry cannot be
 * verified by the operator, it is harmless: an invalid id just returns an
 * empty/failed feed that the discovery stage skips silently.
 */

export interface WatchlistChannel extends WatchlistEntry {
  /** What kind of voice this channel contributes — shown in the admin UI. */
  kind: "named-commentator" | "regional-explainer" | "practitioner" | "reviewer";
  note?: string;
}

export const CURATED_WATCHLIST: WatchlistChannel[] = [
  {
    channelId: "UCXuqSBlHAE6Xw-yeJA0Tunw",
    label: "Linus Tech Tips",
    language: "en",
    kind: "reviewer",
    note: "Consumer-tech launches and hardware verdicts (en) — id resolved from @LinusTechTips",
  },
  {
    channelId: "UCWFKCr40YwOZQx8FHU_ZqqQ",
    label: "JerryRigEverything",
    language: "en",
    kind: "reviewer",
    note: "Teardowns and durability evidence (en) — id resolved from @JerryRigEverything",
  },
  {
    channelId: "UCBJycsmduvYEL83R_U4JriQ",
    label: "Marques Brownlee (MKBHD)",
    language: "en",
    kind: "reviewer",
    note: "Gadget reviews; feed verified live (en)",
  },
  {
    channelId: "UCsBjURrPoezykLs9EqgamOA",
    label: "Fireship",
    language: "en",
    kind: "practitioner",
    note: "Dev-tool practitioner takes (en) — id resolved from @Fireship",
  },
  {
    channelId: "UCNtP7fHXCPgeGHpJ0N1s7qA",
    label: "GNN",
    language: "ur",
    kind: "regional-explainer",
    note: "Pakistani news commentary (ur) — id resolved from @GNNOfficial; operator should confirm it is the intended GNN desk",
  },
];

/**
 * Effective watchlist: admin store → curated → env. Admin deletions win over
 * curated defaults: if the operator removes a curated channel we must not
 * resurrect it on the next read.
 */
export async function effectiveWatchlist(): Promise<WatchlistChannel[]> {
  const store = await readWatchlistStore();
  if (store.loaded) {
    return store.channels;
  }
  const env = defaultWatchlist().map((e) => ({ ...e, kind: "practitioner" as const }));
  return [...CURATED_WATCHLIST, ...env];
}

// ---------------------------------------------------------------------------
// Store: watchlist.json — admin-edited, atomic writes, via the storage adapter
// ---------------------------------------------------------------------------

const WATCHLIST_DOC = "watchlist.json";

export interface WatchlistStore {
  loaded: boolean;
  channels: WatchlistChannel[];
}

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function readWatchlistStore(): Promise<WatchlistStore> {
  const parsed = await readDoc<{ channels?: WatchlistChannel[]; updatedAt?: number }>(WATCHLIST_DOC);
  if (parsed && Array.isArray(parsed.channels)) {
    return { loaded: true, channels: parsed.channels.filter(isChannel) };
  }
  return { loaded: false, channels: [] };
}

function isChannel(v: unknown): v is WatchlistChannel {
  const c = v as WatchlistChannel;
  return (
    !!c &&
    typeof c.channelId === "string" && /^[a-zA-Z0-9_-]{12,}$/.test(c.channelId) &&
    typeof c.label === "string" && c.label.length > 0 &&
    typeof c.language === "string" && c.language.length >= 2 &&
    typeof c.kind === "string"
  );
}

export async function saveWatchlist(channels: WatchlistChannel[]): Promise<void> {
  const clean = channels.filter(isChannel);
  await enqueue(async () => {
    await writeDoc(WATCHLIST_DOC, { channels: clean, updatedAt: Date.now() });
  });
}

export async function addWatchlistChannel(input: Omit<WatchlistChannel, "kind"> & { kind?: WatchlistChannel["kind"] }): Promise<WatchlistStore> {
  const store = await readWatchlistStore();
  // Initialize the store with the curated defaults on first admin edit, so
  // removing a curated entry later "sticks".
  const base = store.loaded ? store.channels : [...CURATED_WATCHLIST];
  const next = [...base.filter((c) => c.channelId !== input.channelId)];
  next.push({
    channelId: input.channelId,
    label: input.label,
    language: input.language,
    kind: input.kind ?? "practitioner",
    note: input.note,
  });
  await saveWatchlist(next);
  return readWatchlistStore();
}

export async function removeWatchlistChannel(channelId: string): Promise<WatchlistStore> {
  const store = await readWatchlistStore();
  const base = store.loaded ? store.channels : [...CURATED_WATCHLIST];
  await saveWatchlist(base.filter((c) => c.channelId !== channelId));
  return readWatchlistStore();
}
