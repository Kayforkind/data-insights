import { deleteDoc, docStore, readDoc, writeDoc } from "./storage";
import { geoById } from "./trendGeos";

/**
 * TrendPulse — the client-facing "Trending now" board (Obsidian: Trends/00 plan).
 *
 * Two documents per cycle through the storage adapter (files locally, KV on
 * Cloudflare, zero caller changes):
 * - `trendpulse-current.json` — the live board + provenance (model, sources,
 *   nextRunAt powering the page countdown),
 * - `trendpulse-history/<hyphenated-ISO>.json` — one immutable snapshot per
 *   cycle, pruned to the newest TREND_HISTORY_KEEP boards on each write.
 *
 * Item identity is the normalized title key (`trendKey`), so consecutive
 * boards can be diffed honestly: `applyDeltas` stamps each item with its
 * previous rank and how long it has persisted, computed from real history —
 * never guessed.
 */

export type TrendMomentum = "breaking" | "surging" | "rising";

export interface TrendMentions {
  google?: number;
  wikipedia?: number;
  gnews?: number;
  hackernews?: number;
  reddit?: number;
  youtube?: number;
  archive?: number;
  /** NewsNow hot lists: Product Hunt, GitHub trending, Steam (global editions). */
  newsnow?: number;
}

export interface TrendItem {
  /** Stable identity across boards — the normalized title. */
  key: string;
  rank: number;
  title: string;
  category: string;
  /** Two sentences in our voice. */
  summary: string;
  /** Deep 3-4 sentence analysis: mechanics, stakeholders, and why it could succeed or move markets/policy. */
  analysis?: string;
  /** Concrete collector signals and context examined for this trend. */
  evidenceNotes?: string[];
  momentum: TrendMomentum;
  mentions: TrendMentions;
  /** Why it is on the board today, grounded in the collected evidence. */
  whyNow?: string;
  /** Related stories from our own archive (cross-links into /story/<id>). */
  storyIds: string[];
  /** Delta vs the previous board: rank there, or undefined = new entry. */
  prevRank?: number;
  /** How long it has held a spot, in days (boards × cadence). */
  daysOn?: number;
}

export interface TrendBoard {
  generatedAt: number;
  /** generatedAt + cadence — the countdown's source of truth. */
  nextRunAt: number;
  durationMs: number;
  /** Which pool member synthesized the board; null = deterministic fallback. */
  model: string | null;
  /** Collector ids that actually returned rows. */
  sources: string[];
  /** True when every external collector failed — archive-only, labeled. */
  degraded: boolean;
  boardNumber: number;
  /** Edition id (ISO-3166 alpha-2 or `global`). */
  geo: string;
  items: TrendItem[];
}

// ---------------------------------------------------------------------------
// Identity
// ---------------------------------------------------------------------------

/** Normalize a title into the stable cross-board key. */
export function trendKey(title: string): string {
  const norm = title.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
  // Keep letters (incl. CJK/Arabic/Devanagari) and digits; drop punctuation
  // and symbols. Non-ASCII letters must survive: regional Wikipedia titles
  // (e.g. Urdu) live on these keys.
  const cleaned = norm
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .slice(0, 80);
  if (cleaned) return cleaned;
  // Nothing survived (emoji/symbols only) — a stable digest keeps identity
  // without leaking symbols into keys.
  return `x${hash32(norm).toString(36)}`;
}

/** FNV-1a 32-bit — stable across processes, no crypto dependency needed. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

// ---------------------------------------------------------------------------
// Deltas — computed from real history, pure + testable
// ---------------------------------------------------------------------------

/**
 * Stamp items with their movement against the previous board and the running
 * history (newest first). `prevRank` = rank on the previous board (undefined
 * when new); `daysOn` = consecutive boards holding the item × the cadence,
 * reported in days (1 decimal). Honest by construction: a first-ever board
 * has no deltas and shows none.
 */
export function applyDeltas(
  items: TrendItem[],
  prev: TrendBoard | null,
  history: TrendBoard[],
  intervalHours: number,
): TrendItem[] {
  const prevRanks = new Map<string, number>();
  if (prev) for (const it of prev.items) prevRanks.set(it.key, it.rank);

  // Consecutive-board streaks: walk prev → history (newest first) and stop
  // counting at the first board where the item is absent. Boards are at a
  // fixed cadence, so streak × interval = time on the board.
  const boardsInOrder = prev ? [prev, ...history] : history;
  const streakFor = (key: string): number => {
    let n = 0;
    for (const board of boardsInOrder) {
      if (board.items.some((i) => i.key === key)) n++;
      else break;
    }
    return n;
  };

  return items.map((it) => ({
    ...it,
    prevRank: prevRanks.get(it.key),
    daysOn: streakFor(it.key) > 0
      ? Math.round((streakFor(it.key) * intervalHours) / 24 * 10) / 10
      : undefined,
  }));
}

// ---------------------------------------------------------------------------
// Persistence — via the storage adapter
// ---------------------------------------------------------------------------

const HISTORY_BASE = "trendpulse-history--";
/** Per-edition document names (the adapter's list() is prefix-based). */
function currentDoc(geo: string): string {
  return `trendpulse-current--${geo}.json`;
}
function historyPrefix(geo: string): string {
  return `${HISTORY_BASE}${geo}--`;
}
function historyDocName(geo: string, now: number): string {
  const iso = new Date(now).toISOString().replace(/[:.]/g, "-");
  return `${historyPrefix(geo)}${iso}.json`;
}
export const TREND_HISTORY_KEEP = 24; // ~4 days at the default 4h cadence (keeps KV lean)

/**
 * Direct board read without legacy fallback — used by persistence and scheduler
 * cadence checks (`saveTrendBoard`, `dueGeosOrdered`, `trendBacklog`) so newly
 * created macro-region boards compile immediately on the next tick.
 */
export async function readTrendBoardDirect(geo = "global"): Promise<TrendBoard | null> {
  return readDoc<TrendBoard>(currentDoc(geo));
}

/**
 * Reader-facing board lookup: resolves macro-region aliases (`gb` → `EU`) and
 * falls back to `legacyFallbackGeo` before a new macro-region completes its
 * first cron compile so visitors and watchdogs never hit an empty board.
 */
export async function readTrendBoard(geo = "global"): Promise<TrendBoard | null> {
  const direct = await readDoc<TrendBoard>(currentDoc(geo));
  if (direct) return direct;
  const resolved = geoById(geo);
  if (!resolved) return null;
  if (resolved.id !== geo) {
    const canonical = await readDoc<TrendBoard>(currentDoc(resolved.id));
    if (canonical) return canonical;
  }
  if (resolved.legacyFallbackGeo && resolved.legacyFallbackGeo !== geo) {
    return readDoc<TrendBoard>(currentDoc(resolved.legacyFallbackGeo));
  }
  return null;
}

/** Direct history lookup without legacy fallback (used by cycle delta computation). */
export async function readTrendHistoryDirect(
  geo = "global",
  limit = TREND_HISTORY_KEEP,
): Promise<TrendBoard[]> {
  const names = await docStore().list(historyPrefix(geo));
  const boards: TrendBoard[] = [];
  for (const name of names.slice(0, limit)) {
    const board = await readDoc<TrendBoard>(name);
    if (board && Array.isArray(board.items)) boards.push(board);
  }
  return boards;
}

/** History snapshots for one edition, newest first. Excludes the current board. */
export async function readTrendHistory(geo = "global", limit = TREND_HISTORY_KEEP): Promise<TrendBoard[]> {
  const direct = await readTrendHistoryDirect(geo, limit);
  if (direct.length > 0) return direct;
  const resolved = geoById(geo);
  if (!resolved) return [];
  if (resolved.id !== geo) {
    const canonical = await readTrendHistoryDirect(resolved.id, limit);
    if (canonical.length > 0) return canonical;
  }
  if (resolved.legacyFallbackGeo && resolved.legacyFallbackGeo !== geo) {
    return readTrendHistoryDirect(resolved.legacyFallbackGeo, limit);
  }
  return [];
}

/**
 * Persist a finished cycle: previous current becomes a history snapshot,
 * the new board becomes current, and history is pruned. Serialized through
 * the project's promise-queue pattern so concurrent runs cannot interleave.
 */
let queue: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export async function saveTrendBoard(board: TrendBoard): Promise<void> {
  await enqueue(async () => {
    const current = await readTrendBoardDirect(board.geo);
    if (current) {
      await writeDoc(historyDocName(board.geo, current.generatedAt), current);
    }
    await writeDoc(currentDoc(board.geo), board);
    // Prune this edition's history: delete oldest snapshots beyond TREND_HISTORY_KEEP,
    // capped at 15 deletes per write so a backlog drains smoothly inside KV free limits.
    const names = await docStore().list(historyPrefix(board.geo));
    const excess = names.slice(TREND_HISTORY_KEEP).reverse().slice(0, 15);
    for (const name of excess) {
      await deleteDoc(name).catch(() => undefined);
    }
  });
}

/** All editions that have ever had a board (for the switcher + admin). */
export async function knownGeos(): Promise<string[]> {
  const names = await docStore().list("trendpulse-current--");
  return names
    .map((n) => n.replace("trendpulse-current--", "").replace(".json", ""))
    .filter((g) => /^[a-z]{2,7}$/i.test(g));
}

/** The next scheduled run for a board generated now. */
export function nextRunAt(intervalHours: number, now = Date.now()): number {
  return now + intervalHours * 3_600_000;
}

// ---------------------------------------------------------------------------
// Perspectives bridge identity (lib/trendPerspectives.ts)
// ---------------------------------------------------------------------------

/**
 * Stable perspective-record id for a trend item: `trend--<geo>--<slug>`.
 * Deterministic, so the board can link to the deep-read room before the
 * first capture runs (the room renders its honest empty state meanwhile).
 * The slug is store-safe: the perspectives store validates ids against
 * `[a-z0-9-]`, so spaces/punctuation fold to hyphens ("toxic 2026 film" →
 * "toxic-2026-film").
 */
export function trendPerspectiveId(key: string, geo = "global"): string {
  const ascii = key.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
  // CJK keys slugify to "" — fall back to a stable hash so the perspectives
  // store's [a-z0-9-] id rule still holds for every board item.
  const slug = ascii || `x${hash32(key).toString(36)}`;
  return `trend--${geo.toLowerCase()}--${slug}`;
}

/** Inverse of `trendPerspectiveId` for display/back-links. */
export function trendPerspectiveIdParts(id: string): { key: string; geo: string } | null {
  const m = /^trend--([a-z0-9]+)--(.+)$/i.exec(id);
  if (!m) return null;
  return { geo: m[1], key: m[2] };
}
