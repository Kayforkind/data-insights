import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Wall-clock this tick aims to stay inside. The Worker cap is 300s; the tick
 * plans for less so the final heartbeat has time to be written. Overridable
 * for tests and unusual deployments.
 */
const TICK_BUDGET_MS = Math.max(60_000, Number(process.env.SCHEDULER_TICK_BUDGET_MS) || 240_000);

/**
 * Rough wall clock one trend edition costs.
 *
 * Measured from the production runs: 1.2s of inter-edition pacing, the
 * regional and global collectors, one synthesis pass, and persistence. The
 * tick uses it to ask for the number of editions it can finish, rather than
 * for the whole due list — a request that is guaranteed to be cut off is how
 * the tail of the edition list starved while the head was rebuilt every cycle.
 */
const EDITION_COST_MS = Math.max(5_000, Number(process.env.TREND_EDITION_COST_MS) || 55_000);

/**
 * Editions this tick can rebuild, leaving the heartbeat its own runway.
 * The floor of one means a trends tick always advances at least one board.
 */
function editionsThatFit(remainingMs: number): number {
  const spendable = remainingMs - 60_000;
  return Math.max(1, Math.floor(spendable / EDITION_COST_MS));
}

/**
 * POST /api/scheduler/tick — the cron entry point (runbook §4, step 3).
 *
 * On Cloudflare, a Cron Trigger calls this route with the SCHEDULER_SECRET
 * header; locally, operators can run one tick by hand. The work is the same
 * pipeline the in-process loop runs — this route simply makes it invocable
 * from outside the process, which is what Workers need.
 *
 * The in-process setInterval loop stays for local dev; on Workers it does
 * nothing (isolate timers are unreliable), and this route takes over.
 *
 * Shape of the request, learned from an 11-hour silent outage:
 *
 *  - The heartbeat is CHECKPOINTED after the core pipeline, not only at the
 *    end. Nine sequential steps in one capped request meant a tick that died
 *    mid-way looked identical to a cron that never fired — and everything
 *    after the dying step silently never ran.
 *  - Every non-core step is guarded on its own; one failing or hanging step
 *    can no longer take the trends boards or the heartbeat with it.
 *  - The three heavy LLM synthesis steps run in a ROTATION (one per tick, or
 *    pinned with ?rot=0|1|2) — three 150s budget chains plus ideas plus
 *    themes plus perspectives plus art plus trends cannot fit in one request,
 *    and the steps that lost that race were invisible.
 */
export async function POST(req: Request) {
  const expected = process.env.SCHEDULER_SECRET?.trim();
  if (!expected) {
    return NextResponse.json(
      { ok: false, error: "scheduler_secret_not_configured" },
      { status: 503 },
    );
  }
  const provided =
    req.headers.get("x-scheduler-secret")?.trim() ||
    new URL(req.url).searchParams.get("secret")?.trim() ||
    "";
  if (provided !== expected) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }

  const startedAt = Date.now();
  const steps: Record<string, string | number> = {};
  const phaseRemaining = () => Math.max(0, TICK_BUDGET_MS - (Date.now() - startedAt));

  // Heartbeat + watchdog (opsWatchdog): records what the tick did, then the
  // watchdog checks the recorded truth and pages ntfy if something is wrong.
  // Runs on BOTH paths — a failed tick is exactly when alerting matters — and
  // is safe to call more than once per tick: each write supersedes the last.
  const recordOps = async (ok: boolean, error?: string) => {
    try {
      const [{ recordHeartbeat, runWatchdog, deliverAlerts }, { providerMetrics }] = await Promise.all([
        import("@/lib/opsWatchdog"),
        import("@/lib/enrich"),
      ]);
      const raw = providerMetrics();
      await recordHeartbeat({
        ok,
        error,
        durationMs: Date.now() - startedAt,
        steps,
        providers: Object.fromEntries(
          Object.entries(raw).map(([name, m]) => [name, { success: m.success, failure: m.failure, breakerTrips: m.breakerTrips }]),
        ),
      });
      const wd = await runWatchdog();
      if (!wd.ok) await deliverAlerts(wd.alerts);
      return wd.alerts;
    } catch (opsErr) {
      console.warn("[scheduler] ops watchdog pass failed:", opsErr instanceof Error ? opsErr.message : String(opsErr));
      return [];
    }
  };

  /** One non-core step, guarded: its failure is recorded, never fatal. */
  const step = async (name: string, fn: () => Promise<number | string | undefined>) => {
    try {
      const value = await fn();
      if (value !== undefined) steps[name] = value;
    } catch (err) {
      console.warn(`[scheduler] ${name} pass failed:`, err instanceof Error ? err.message : String(err));
    }
  };

  try {
    // Rotation first: the slot decides which heavy step owns this tick.
    // Four slots: ideas, themes, perspectives, trends. Pinned by ?rot= for
    // operators; otherwise it advances every 30 minutes, so each heavy step
    // gets the stage every two hours — which is what made trends feasible at
    // all, since a trends cycle competes with the briefing for the same cap
    // and used to lose it silently, every tick, for eleven hours.
    const autoSlot = Math.floor(Date.now() / 1_800_000);
    const requested = Number(new URL(req.url).searchParams.get("rot"));
    const slot = ((Number.isFinite(requested) ? requested : autoSlot) % 4 + 4) % 4;
    steps.phase = ["ideas", "themes", "perspectives", "trends"][slot];

    // Liveness checkpoint FIRST: this tick exists and which heavy step owns
    // it. The cap can fall anywhere — including inside a trends cycle that
    // rebuilds five boards before dying — and this is what keeps the
    // watchdog's heartbeat-stale rule honest about the difference between a
    // dead cron and a busy one.
    await recordOps(true);

    // ---- The heavy step owns the freshest wall clock ----------------
    // On the trends slot the boards run FIRST: they cross-link against the
    // archive, not against this tick's ingest, and a forced briefing (~2 min)
    // followed by two full-budget chains is exactly how three previous
    // attempts left the boards starving while every earlier step "succeeded".
    if (process.env.TRENDS_ENABLED !== "0" && slot === 3 && phaseRemaining() > 60_000) {
      await step("trends", async () => {
        const { runTrendPulseCycle } = await import("@/lib/trendPulse");
        // Sized to the runway, not to the backlog. A cycle that takes the whole
        // due list can never finish inside the Worker cap, and the boards it
        // did write are the only ones that move — so each tick rebuilds the
        // stalest editions that actually fit and the next one continues down
        // the list. Returns 0 when every edition is within its cadence.
        const limit = editionsThatFit(phaseRemaining());
        const result = await runTrendPulseCycle({ limit });
        const okBoards = result.boards.filter((b) => b.ok);
        if (okBoards.length === 0) {
          console.warn(`[scheduler] trends cycle failed: ${result.error ?? result.boards.map((b) => b.error).join("; ")}`);
        }
        return okBoards.length;
      });
    } else if (process.env.TRENDS_ENABLED !== "0" && slot !== 3 && phaseRemaining() > 75_000) {
      // Backlog catch-up: 11 editions on a 4h cadence outstrip a single slot
      // every 2 hours (~1.5/hr vs 2.75/hr needed). When any edition has missed
      // a full interval, draft an ordinary tick to advance up to 2 stalest boards.
      await step("trendsCatchup", async () => {
        const { isEditionOverdue, runTrendPulseCycle, trendBacklog } = await import("@/lib/trendPulse");
        const backlog = await trendBacklog();
        if (!isEditionOverdue(backlog.worstStaleMs)) return undefined;
        const limit = Math.min(2, editionsThatFit(phaseRemaining()));
        const result = await runTrendPulseCycle({ limit });
        const okBoards = result.boards.filter((b) => b.ok);
        return okBoards.length;
      });
    }

    // ---- Core pipeline: the tick's reason to exist ------------------
    // The forced briefing is the other two-minute monolith. On the trends
    // slot the boards may have eaten most of the cap — a re-ingest cut off at
    // the Worker limit helps nobody, so it waits for the next tick (30 min)
    // rather than dying half-done at 300s.
    if (phaseRemaining() > 90_000) {
      const { loadDailyReport } = await import("@/lib/report-server");
      const report = await loadDailyReport({ force: true });
      steps.briefing = report.totalEvents;
    } else {
      // Named for what actually happened, not for the usual cause: the slot
      // that ran first is not always the one that spent the clock.
      steps.briefing = `deferred — ${steps.phase ?? "this"} slot used the wall clock`;
    }

    // Checkpoint: the heavy step and the briefing are on the record before
    // anything that can hang, so even a wedged enrich leaves a heartbeat
    // younger than 2.5h.
    await recordOps(true);

    // Assessments are capped to what the rest of the request can afford: the
    // briefing already spent most of the wall clock, and six stories at up to
    // 150s of chain each is how a tick used to die at the Worker cap with the
    // trends boards and the heartbeat still unwritten. Two stories per tick
    // at the 30-minute cadence out-assesses the old 6-and-die in an hour.
    if (phaseRemaining() > 60_000) {
      const { enrichTopStories } = await import("@/lib/enrich");
      const enrichment = await enrichTopStories(2, {
        budgetMs: Math.min(90_000, Math.max(45_000, Math.round(phaseRemaining() / 3))),
      });
      // Reported apart so a tick can never look productive while every
      // assessment it wrote was the deterministic stub.
      steps.assessed = enrichment.assessed;
      steps.fellBack = enrichment.fellBack;
    }

    if (slot === 0) {
      await step("ideas", async () => {
        const { generateIdeasBatch } = await import("@/lib/ideaEngine");
        return generateIdeasBatch(2);
      });
    } else if (slot === 1) {
      await step("themes", async () => {
        const { synthesizeThemes } = await import("@/lib/themeSynthesis");
        return synthesizeThemes(1);
      });
    } else if (slot === 2) {
      await step("perspectives", async () => {
        const { runPerspectivesPass } = await import("@/lib/perspectivePipeline");
        const pass = await runPerspectivesPass(Number(process.env.PERSPECTIVES_PER_TICK) || 3);
        return pass.synthesized;
      });
    }

    await step("edgeConfirm", async () => {
      const { runEdgeConfirmPass } = await import("@/lib/edgeConfirm");
      return (await runEdgeConfirmPass()).reviewed;
    });

    // Story art pass: give every story that still lacks a real picture one —
    // a found photo first, an illustration second (lib/storyImages.ts).
    // Bounded, best-effort, and only when there is time to upload: a gateway
    // failure leaves feed images and typographic plates in place until the
    // next tick, but a cut-off tick must not look like a finished pass.
    if (process.env.STORY_IMAGES_ENABLED !== "0" && phaseRemaining() > 45_000) {
      await step("storyImages", async () => {
        const { runStoryImagePass, imagesPerTick } = await import("@/lib/storyImages");
        const art = await runStoryImagePass(imagesPerTick());
        return art.found + art.painted;
      });
    }

    // Daily Health & Mind Atlas 100-YouTube-Vlog/Shorts synthesis (self-guarded to ~24h cadence).
    if (phaseRemaining() > 55_000) {
      await step("healthAtlas", async () => {
        const { runDailyHealthVlogSynthesis } = await import("@/lib/health/dailyPipeline");
        const scan = await runDailyHealthVlogSynthesis({ force: false, synthesizeNextTopic: true });
        if (!scan.ran) return undefined;
        return `${scan.videosScanned} vids${scan.synthesizedSlug ? ` + ${scan.synthesizedSlug}` : ""}`;
      });
    }

    // Instant Search Indexing (IndexNow + Google WebSub): push newly ingested
    // canonical URLs and notify Google's feed hub whenever content updated.
    if (phaseRemaining() > 8_000) {
      await step("instantIndex", async () => {
        const { notifyFreshInsightsContent } = await import("@/lib/instantIndex");
        const res = await notifyFreshInsightsContent({
          note: "cron-tick",
          timeoutMs: 5500,
        });
        return res.submitted;
      });
    }

    // Flush any isolate-buffered story view counters (human + non-human) to KV.
    await step("flushViews", async () => {
      const { flushStoryViews } = await import("@/lib/storyViews");
      return flushStoryViews();
    });

    const alerts = await recordOps(true);
    return NextResponse.json({
      ok: true,
      durationMs: Date.now() - startedAt,
      steps,
      alerts: alerts.length > 0 ? alerts : undefined,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const alerts = await recordOps(false, message);
    return NextResponse.json(
      {
        ok: false,
        error: message,
        durationMs: Date.now() - startedAt,
        steps,
        alerts: alerts.length > 0 ? alerts : undefined,
      },
      { status: 500 },
    );
  }
}

export async function GET(req: Request) {
  // Health probe: same auth, no work — confirms the secret and route work.
  const expected = process.env.SCHEDULER_SECRET?.trim();
  if (!expected) {
    return NextResponse.json({ ok: false, error: "scheduler_secret_not_configured" }, { status: 503 });
  }
  const provided =
    req.headers.get("x-scheduler-secret")?.trim() ||
    new URL(req.url).searchParams.get("secret")?.trim() ||
    "";
  if (provided !== expected) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ ok: true, mode: "external-cron" });
}
