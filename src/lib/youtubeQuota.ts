import { readDoc, writeDoc, updateDoc } from "./storage";

/**
 * YouTube API daily quota ledger (plan note 07 — critique fix #1).
 *
 * search.list costs 100 units/query; commentThreads costs 1 unit/call. The
 * free daily quota is 10,000 units. This ledger records every billable call
 * (persisted so restarts don't reset the day) and tells the perspectives
 * pipeline when to degrade: ≥80% of budget → watchlist-only discovery;
 ≥100% → comment capture via the API is refused (yt-dlp fallback may still run).
 *
 * Document shape: { "YYYY-MM-DD": { search: n, commentThreads: n } } — one line
 * per day, old days pruned on write. Persisted via the storage adapter
 * (storage.ts) so it moves to KV/D1 unchanged on Cloudflare.
 */

const QUOTA_DOC = "youtubeQuota.json";
export const DAILY_QUOTA = 10_000;

export interface QuotaDay {
  search: number;
  commentThreads: number;
}

type QuotaFile = Record<string, QuotaDay>;

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function quotaDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

// The quota book is written by several processes (server, CLI probes,
// tests) — every read here bypasses the parse cache via updateDoc/raw reads
// so cross-process read-your-writes always holds.
async function readAll(): Promise<QuotaFile> {
  return (await readDoc<QuotaFile>(QUOTA_DOC, { fresh: true })) ?? {};
}

async function writeAll(file: QuotaFile): Promise<void> {
  await writeDoc(QUOTA_DOC, file);
}

function prune(file: QuotaFile): QuotaFile {
  const keys = Object.keys(file).sort();
  if (keys.length <= 7) return file;
  for (const key of keys.slice(0, keys.length - 7)) delete file[key];
  return file;
}

export const QUOTA_COSTS = { search: 100, commentThreads: 1 } as const;

/** Record billable usage for today. Returns the day's totals after the write. */
export async function recordQuota(kind: keyof typeof QUOTA_COSTS, count = 1): Promise<QuotaDay> {
  return enqueue(async () =>
    updateDoc<QuotaFile>(QUOTA_DOC, {}, (file) => {
      prune(file);
      const key = quotaDayKey();
      const day = file[key] ?? { search: 0, commentThreads: 0 };
      day[kind] += count * QUOTA_COSTS[kind];
      file[key] = day;
      return file;
    }).then((file) => file[quotaDayKey()]),
  );
}

/** Units used today across all kinds. */
export async function quotaUsedToday(now = new Date()): Promise<number> {
  const file = await readAll();
  const day = file[quotaDayKey(now)];
  if (!day) return 0;
  return (day.search ?? 0) + (day.commentThreads ?? 0);
}

export type QuotaMode = "full" | "watchlist-only" | "exhausted";

/** ≥80% → watchlist-only; ≥100% → exhausted. */
export async function quotaMode(now = new Date()): Promise<QuotaMode> {
  const used = await quotaUsedToday(now);
  if (used >= DAILY_QUOTA) return "exhausted";
  if (used >= DAILY_QUOTA * 0.8) return "watchlist-only";
  return "full";
}

/** In-memory probe for tests and the command center. */
export async function quotaSnapshot(now = new Date()): Promise<{
  used: number;
  budget: number;
  mode: QuotaMode;
  day: QuotaDay;
}> {
  const file = await readAll();
  const day = file[quotaDayKey(now)] ?? { search: 0, commentThreads: 0 };
  const used = (day.search ?? 0) + (day.commentThreads ?? 0);
  const mode: QuotaMode = used >= DAILY_QUOTA ? "exhausted" : used >= DAILY_QUOTA * 0.8 ? "watchlist-only" : "full";
  return { used, budget: DAILY_QUOTA, mode, day };
}
