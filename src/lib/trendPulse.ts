import { readArchiveStories } from "./storyArchive";
import { collectGlobalCandidates, collectRegionalCandidates, type TrendCandidate } from "./trendPulseCollect";
import { synthesizeBoard } from "./trendPulseSynth";
import { effectiveGeos, type TrendGeo } from "./trendGeos";
import {
  applyDeltas,
  nextRunAt,
  readTrendBoard,
  readTrendHistory,
  saveTrendBoard,
  type TrendBoard,
} from "./trendPulseStore";
import type { ReportEvent } from "./types";

/**
 * TrendPulse pipeline (Obsidian: Trends/00 plan §5, extended for editions).
 *
 * One cycle = shared global collectors run ONCE → per-edition regional
 * collectors + one FreeLLMAPI synthesis pass each → deltas from that
 * edition's real history → persist per-geo. Called by the scheduler when any
 * edition's `nextRunAt` passes (default every 4h) and by the admin run-now
 * action. A module-level promise guard keeps overlapping ticks from stacking
 * cycles.
 *
 * The body lives in `runCycleWith` — every dependency (collectors,
 * synthesis, geo list, bridge pass, archive) is a parameter — so tests can
 * run a full in-memory cycle with deterministic fixtures and zero network.
 * `runTrendPulseCycle` is the production wiring of that core.
 */

export const TREND_INTERVAL_HOURS = Number(process.env.TRENDS_INTERVAL_HOURS) || 4;

export interface TrendCycleResult {
  ok: boolean;
  boards: {
    geo: string;
    ok: boolean;
    boardNumber?: number;
    items?: number;
    model?: string | null;
    sources?: string[];
    degraded?: boolean;
    error?: string;
  }[];
  /** Deep-read bridge summary (top trends → perspectives engine). */
  perspectives?: { attempted: number; captured: number; synthesized: number; notes: string[] };
  durationMs: number;
  error?: string;
}

/** Injectable dependencies — all optional, defaulting to the real networked ones. */
export interface CycleDeps {
  /** Shared global collectors (HN, Reddit, YouTube, own archive). */
  collectGlobal?: () => Promise<{ candidates: TrendCandidate[]; sources: string[] }>;
  /** Per-edition regional collectors (Google Trends/News, Wikipedia). */
  collectRegional?: (
    geo: TrendGeo,
    stories: ReportEvent[],
  ) => Promise<{ candidates: TrendCandidate[]; sources: string[] }>;
  /** Board synthesis (FreeLLMAPI pass or a deterministic fixture). */
  synthesize?: (
    candidates: TrendCandidate[],
    stories: ReportEvent[],
    geo: TrendGeo,
  ) => Promise<{ items: import("./trendPulseStore").TrendItem[]; model: string | null }>;
  /** The archive the synthesis cross-links against. */
  readStories?: () => Promise<ReportEvent[]>;
  /** The geo list (default: effectiveGeos()). */
  geos?: TrendGeo[];
  /** The perspectives bridge pass (per-edition). */
  bridgePass?: (geo: string, limit: number) => Promise<{
    total: number;
    captured: number;
    synthesized: number;
    notes: string[];
  }>;
  /** Bridge budget override (tests: 0..2). Default: env / 4. */
  bridgeBudget?: number;
  /**
   * Bridge execution mode. "await" (default) runs the perspectives bridge
   * inside this call and includes its tally in the result — what tests and
   * direct callers want. "off" skips it here so a production wrapper can
   * run it under a separate guard (see runTrendPulseCycle: the wedge fix —
   * deep reads take 20–30 min and must not hold the board-cycle guard).
   */
  bridge?: "await" | "off";
  /** Skip the inter-edition pacing sleep (tests). */
  immediate?: boolean;
}

export async function runCycleWith(deps: CycleDeps = {}): Promise<TrendCycleResult> {
  const startedAt = Date.now();
  const geos = deps.geos ?? effectiveGeos();
  const results: TrendCycleResult["boards"] = [];

  // Shared global collection — once, not per edition.
  const stories = deps.readStories ? await deps.readStories() : await readArchiveStories();
  const global = deps.collectGlobal
    ? await deps.collectGlobal()
    : await collectGlobalCandidates();

  for (const geo of geos) {
    // Polite pacing between editions: the regional surfaces throttle per-IP
    // in bursts (observed live), so space the editions out slightly.
    if (!deps.immediate) await new Promise((r) => setTimeout(r, 1_200));
    try {
      const regional = deps.collectRegional
        ? await deps.collectRegional(geo, stories)
        : await collectRegionalCandidates(geo, stories);
      const candidates = [...global.candidates, ...regional.candidates];
      const sources = [...new Set([...global.sources, ...regional.sources])];
      const externalFailed = sources.filter((s) => s !== "archive").length === 0;

      const { items, model } = deps.synthesize
        ? await deps.synthesize(candidates, stories, geo)
        : await synthesizeBoard(candidates, stories, geo);

      const prev = await readTrendBoard(geo.id);
      const history = await readTrendHistory(geo.id);
      const stamped = applyDeltas(items, prev, history, TREND_INTERVAL_HOURS);

      const board: TrendBoard = {
        generatedAt: startedAt,
        nextRunAt: nextRunAt(TREND_INTERVAL_HOURS, startedAt),
        durationMs: Date.now() - startedAt,
        model,
        sources,
        degraded: externalFailed,
        boardNumber: (prev?.boardNumber ?? 0) + 1,
        geo: geo.id,
        items: stamped,
      };
      await saveTrendBoard(board);
      results.push({
        geo: geo.id, ok: true, boardNumber: board.boardNumber,
        items: board.items.length, model, sources, degraded: board.degraded,
      });
    } catch (err) {
      results.push({
        geo: geo.id, ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // Perspectives bridge (plan §10): top board items get the same deep read
  // as news stories. Global budget (default 4 deep reads per cycle, 0
  // disables) so 10+ editions can't blow the YouTube quota in one pass.
  // Awaited here so tests and direct runCycleWith callers see the tally;
  // the production cycle passes bridge:"off" and hands this section its own
  // guard below (startTrendBridgeBackground) — the boards must never wait
  // on a 20-minute deep-read pass to finish.
  const perspectives = { attempted: 0, captured: 0, synthesized: 0, notes: [] as string[] };
  if (process.env.TRENDS_PERSPECTIVES_ENABLED !== "0" && (deps.bridge ?? "await") !== "off") {
    Object.assign(perspectives, await runBridgeSection(results, {
      bridgePass: deps.bridgePass,
      budget: deps.bridgeBudget,
    }));
  }

  return {
    ok: results.some((r) => r.ok),
    boards: results,
    perspectives,
    durationMs: Date.now() - startedAt,
  };
}

/**
 * The bridge section proper: per-edition deep-read passes under one global
 * budget. Shared by the awaited test path and the production background path.
 */
async function runBridgeSection(
  results: TrendCycleResult["boards"],
  opts: { bridgePass?: CycleDeps["bridgePass"]; budget?: number } = {},
): Promise<NonNullable<TrendCycleResult["perspectives"]>> {
  const perspectives = { attempted: 0, captured: 0, synthesized: 0, notes: [] as string[] };
  const budgetCfg = opts.budget ?? Number(process.env.TRENDS_PERSPECTIVES_BUDGET ?? 4);
  let budgetLeft = Number.isFinite(budgetCfg) && budgetCfg > 0 ? Math.floor(budgetCfg) : 0;
  if (budgetLeft <= 0) return perspectives;
  for (const r of results) {
    if (!r.ok || budgetLeft <= 0) continue;
    const perPass = Math.min(Number(process.env.TRENDS_PERSPECTIVES_PER_PASS) || 2, budgetLeft);
    const status = opts.bridgePass
      ? await opts.bridgePass(r.geo, perPass)
      : await (async () => {
          const { runTrendPerspectivesPass } = await import("./trendPerspectives");
          return runTrendPerspectivesPass(r.geo, perPass);
        })();
    budgetLeft -= status.total;
    perspectives.attempted += status.total;
    perspectives.captured += status.captured;
    perspectives.synthesized += status.synthesized;
    for (const n of status.notes) perspectives.notes.push(`[${r.geo}] ${n}`);
  }
  if (perspectives.attempted > 0) {
    console.log(
      `[trends] perspectives bridge: ${perspectives.captured} captured, ${perspectives.synthesized} synthesized of ${perspectives.attempted} attempted`,
    );
  }
  return perspectives;
}

let running: Promise<TrendCycleResult> | null = null;
let bridgeRunning: Promise<NonNullable<TrendCycleResult["perspectives"]>> | null = null;

/**
 * Fire the perspectives bridge under its own guard, without waiting on it.
 * A second overlapping call is skipped (the 4h cadence makes the next pass
 * non-urgent; stacking deep reads would just burn quota).
 */
export function startTrendBridgeBackground(boards: TrendCycleResult["boards"]): void {
  if (bridgeRunning) {
    console.log("[trends] perspectives bridge already running — this cycle's pass skipped");
    return;
  }
  const exec = runBridgeSection(boards).finally(() => {
    bridgeRunning = null;
  });
  bridgeRunning = exec;
  void exec.catch((err) => console.error("[trends] perspectives bridge failed:", err));
}

/**
 * The production cycle: real collectors, real synthesis, real bridge.
 *
 * Boards are guarded, collected, synthesized, and persisted as one awaited
 * unit — that whole phase is minutes. The perspectives bridge then runs in
 * the background under its own guard, so run-now requests and the scheduler
 * tick never queue behind a 20–30 minute deep-read pass (the wedged-guard
 * incident in the dev log, session 7).
 */
export async function runTrendPulseCycle(): Promise<TrendCycleResult> {
  if (running) return running;
  const exec = async (): Promise<TrendCycleResult> => {
    const result = await runCycleWith({ bridge: "off" });
    if (result.ok) {
      startTrendBridgeBackground(result.boards);
      result.perspectives?.notes.push(
        "deep-read bridge started in the background — board coverage updates as it completes",
      );
    }
    return result;
  };
  running = exec().finally(() => {
    running = null;
  });
  return running;
}

/** Due editions for the scheduler tick + admin status. */
export async function dueGeos(): Promise<string[]> {
  const geos = effectiveGeos();
  const due: string[] = [];
  for (const geo of geos) {
    const board = await readTrendBoard(geo.id);
    if (!board || board.nextRunAt <= Date.now()) due.push(geo.id);
  }
  return due;
}

/** Status for the admin panel / health: per-edition board + cadence. */
export async function trendPulseStatus(): Promise<{
  intervalHours: number;
  geos: {
    geo: string;
    hasBoard: boolean;
    generatedAt?: number;
    nextRunAt?: number;
    dueNow: boolean;
    boardNumber?: number;
  }[];
  anyDue: boolean;
}> {
  const geos = effectiveGeos();
  const rows = await Promise.all(
    geos.map(async (geo) => {
      const board = await readTrendBoard(geo.id);
      return {
        geo: geo.id,
        hasBoard: !!board,
        generatedAt: board?.generatedAt,
        nextRunAt: board?.nextRunAt,
        dueNow: !board || board.nextRunAt <= Date.now(),
        boardNumber: board?.boardNumber,
      };
    }),
  );
  return { intervalHours: TREND_INTERVAL_HOURS, geos: rows, anyDue: rows.some((r) => r.dueNow) };
}
