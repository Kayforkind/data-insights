/**
 * Autonomous operation loop.
 *
 * Started once per server process via src/instrumentation.ts. Every
 * SCHEDULE_MS it incrementally re-ingests sources (HTTP 304 + skip known
 * story ids), merges new stories into the append-only archive, and enriches
 * the newest un-analyzed stories. Page loads read the archive and do not
 * pull feeds. The client-side 90s poll in LiveNewsPanel picks up whatever
 * this loop produces, so open pages refresh without any user action.
 */

export function isWorkersRuntime(): boolean {
  return (
    Symbol.for("__cloudflare-context__") in globalThis ||
    typeof (globalThis as { WebSocketPair?: unknown }).WebSocketPair !== "undefined"
  );
}

const SCHEDULE_MS = 5 * 60_000; // 5 minutes

let started = false;

/**
 * Real heartbeat, surfaced by /api/health — not inferred from logs.
 * Lives on globalThis because in dev the instrumentation bundle and route
 * bundles get separate module instances; the shared object keeps the truth
 * in one place.
 */
type Heartbeat = {
  ticks: number;
  lastTickAt: number;
  lastTickOk: boolean;
  lastTickMs: number;
  lastError: string | null;
};

function heartbeat(): Heartbeat {
  const g = globalThis as { __diSchedulerHeartbeat?: Heartbeat };
  g.__diSchedulerHeartbeat ??= {
    ticks: 0,
    lastTickAt: 0,
    lastTickOk: false,
    lastTickMs: 0,
    lastError: null,
  };
  return g.__diSchedulerHeartbeat;
}

export function schedulerHealth() {
  const g = globalThis as { __diSchedulerStarted?: boolean };
  return { armed: started || !!g.__diSchedulerStarted, ...heartbeat() };
}

async function tick(): Promise<void> {
  const startedAt = Date.now();
  try {
    const { archiveCount } = await import("./storyArchive");
    const before = await archiveCount();
    const { loadDailyReport } = await import("./report-server");
    const report = await loadDailyReport({ force: true });
    const after = await archiveCount();
    console.log(
      `[scheduler] briefing ${report.totalEvents} from ${report.sourcesUsed.length} sources (${report.sourcesFailed.length} failed); archive ${before} → ${after}`,
    );

    const { enrichTopStories } = await import("./enrich");
    const pass = await enrichTopStories(6);
    if (pass.assessed > 0) console.log(`[scheduler] assessed ${pass.assessed} stories`);
    // A stub is a visible failure, not a quiet success: every fallback means
    // no model answered and the board will show "From the publisher".
    if (pass.fellBack > 0) {
      console.warn(
        `[scheduler] ${pass.fellBack} of ${pass.attempted} assessments fell back to the stub — no provider answered`,
      );
    }

    // Push newly archived/assessed URLs to IndexNow + Google WebSub hub.
    try {
      const { notifyFreshInsightsContent } = await import("./instantIndex");
      const indexed = await notifyFreshInsightsContent({ note: "local-tick", timeoutMs: 5500 });
      if (indexed.submitted > 0) {
        console.log(
          `[scheduler] instant-index: pushed ${indexed.submitted} URL(s) (IndexNow ${indexed.indexNowStatus ?? "—"}, WebSub ${indexed.webSubStatus ?? "—"})`,
        );
      }
    } catch (err) {
      console.warn("[scheduler] instant-index pass failed:", err instanceof Error ? err.message : err);
    }

    // Distill ideas from the freshest assessments (problem-first, story-linked).
    const { generateIdeasBatch } = await import("./ideaEngine");
    const ideas = await generateIdeasBatch(2);
    if (ideas > 0) console.log(`[scheduler] sparked ${ideas} ideas`);

    // Synthesize cross-story themes when 2+ recent stories share a section.
    const { synthesizeThemes } = await import("./themeSynthesis");
    const themes = await synthesizeThemes(1);
    if (themes > 0) console.log(`[scheduler] synthesized ${themes} cross-story theme(s)`);

    const { readArchiveStories, patchStoryImages } = await import("./storyArchive");
    const { hydrateImagelessEvents } = await import("./feedImage");
    const imageless = (await readArchiveStories())
      .filter((story) => !story.imageUrl)
      .slice(0, 12)
      .map((story) => ({ id: story.id, url: story.url, source: story.source, imageUrl: story.imageUrl }));
    const filled = await hydrateImagelessEvents(imageless);
    const patched = await patchStoryImages(filled);
    if (patched > 0) console.log(`[scheduler] hydrated ${patched} story image(s)`);

    // Inspiration of the Day is autonomous: research queued leaders, refresh
    // stale media studies, and feature the next ready person without requiring
    // an admin page visit. Long-running web/LLM work is queued and does not
    // block this scheduler tick.
    try {
      const { runAutomaticInspiration } = await import("./inspiration/pipeline");
      const result = await runAutomaticInspiration();
      if (result.queued) console.log(`[scheduler] inspiration: researching ${result.queued}`);
      if (result.refreshed) console.log(`[scheduler] inspiration: refreshing ${result.refreshed}`);
      if (result.featured) console.log(`[scheduler] inspiration: ${result.featured} featured`);
    } catch (err) {
      console.warn("[scheduler] inspiration pass failed:", err instanceof Error ? err.message : err);
    }

    // Perspectives pass: comment capture + synthesis for the top stories.
    // Quota-aware (youtubeQuota.ts); every stage degrades independently.
    if (process.env.PERSPECTIVES_ENABLED !== "0") {
      try {
        const { runPerspectivesPass } = await import("./perspectivePipeline");
        const pass = await runPerspectivesPass(Number(process.env.PERSPECTIVES_PER_TICK) || 3);
        if (pass.captured > 0 || pass.synthesized > 0) {
          console.log(
            `[scheduler] perspectives: ${pass.captured} captured, ${pass.synthesized} synthesized (${pass.skipped} skipped)`,
          );
        }
      } catch (err) {
        console.warn("[scheduler] perspectives pass failed:", err instanceof Error ? err.message : err);
      }
    }

    // Typed-edge confirm pass: a small LLM batch reviews the newest unreviewed
    // heuristic story edges (confirm/retype/dismiss). Failures are counted,
    // never fatal — unverified heuristic edges keep rendering.
    if (process.env.EDGES_CONFIRM_ENABLED !== "0") {
      try {
        const { runEdgeConfirmPass } = await import("./edgeConfirm");
        const confirmRun = await runEdgeConfirmPass();
        if (confirmRun.reviewed > 0) {
          console.log(
            `[scheduler] edge confirm: ${confirmRun.reviewed} reviewed (${confirmRun.confirmed} confirmed, ${confirmRun.retyped} retyped, ${confirmRun.dismissed} dismissed)`,
          );
        }
      } catch (err) {
        console.warn("[scheduler] edge confirm pass failed:", err instanceof Error ? err.message : err);
      }
    }

    // Story art pass: give every story that still lacks a real picture one —
    // a found photo first, an illustration second (lib/storyImages.ts).
    // Bounded, best-effort; the same pass the edge tick runs.
    if (process.env.STORY_IMAGES_ENABLED !== "0") {
      try {
        const { runStoryImagePass, imagesPerTick } = await import("./storyImages");
        const art = await runStoryImagePass(imagesPerTick());
        if (art.found > 0 || art.painted > 0 || art.briefed > 0) {
          console.log(
            `[scheduler] story images: ${art.found} found, ${art.painted} painted, ${art.briefed} briefed`,
          );
        }
      } catch (err) {
        console.warn("[scheduler] story-images pass failed:", err instanceof Error ? err.message : err);
      }
    }

    // TrendPulse: the client-facing trending board runs on its own cadence
    // (default 4h, TRENDS_INTERVAL_HOURS). The 5-min tick only checks whether
    // the stored nextRunAt has passed, so the cadence is honest and restart-
    // safe. A failed cycle leaves the previous board in place.
    try {
      const { dueGeos, runTrendPulseCycle } = await import("./trendPulse");
      const due = process.env.TRENDS_ENABLED !== "0" ? await dueGeos() : [];
      if (due.length > 0) {
        const result = await runTrendPulseCycle();
        const okBoards = result.boards.filter((b) => b.ok);
        if (okBoards.length > 0) {
          console.log(
            `[scheduler] trends: ${okBoards.length}/${result.boards.length} editions updated (${okBoards.map((b) => `${b.geo}#${b.boardNumber}${b.degraded ? "↓" : ""}`).join(", ")}, model ${okBoards[0]?.model ?? "deterministic"}) in ${(result.durationMs / 1000).toFixed(1)}s`,
          );
        } else {
          console.warn(`[scheduler] trends cycle failed: ${result.error ?? result.boards.map((b) => b.error).join("; ")}`);
        }
      }
    } catch (err) {
      console.warn("[scheduler] trends pass failed:", err instanceof Error ? err.message : err);
    }

    // Daily store backup (local Node filesystem only — Workers persist in STORE_KV).
    if (!isWorkersRuntime()) {
      try {
        const { backupStoresDaily } = await import(/* turbopackIgnore: true */ "./backup");
        const backup = await backupStoresDaily();
        if (backup.ran && backup.result) {
          console.log(
            `[scheduler] backup: ${backup.result.copied.length} stores → ${backup.result.stamp}` +
              (backup.result.pruned.length ? ` (pruned ${backup.result.pruned.length} old)` : ""),
          );
        }
      } catch (err) {
        console.warn("[scheduler] backup failed:", err instanceof Error ? err.message : err);
      }
    }

    const hb = heartbeat();
    hb.ticks += 1;
    hb.lastTickAt = startedAt;
    hb.lastTickOk = true;
    hb.lastTickMs = Date.now() - startedAt;
    hb.lastError = null;

    // Persist the ops heartbeat (opsWatchdog) so /api/health's watchdog
    // section reports local truth, not just edge truth. No steps map here —
    // the local loop logs instead, and the watchdog only evaluates steps
    // it actually received.
    try {
      const { recordHeartbeat } = await import("./opsWatchdog");
      const { providerMetrics } = await import("./enrich");
      await recordHeartbeat({
        ok: true,
        durationMs: Date.now() - startedAt,
        providers: Object.fromEntries(
          Object.entries(providerMetrics()).map(([name, m]) => [
            name,
            { success: m.success, failure: m.failure, breakerTrips: m.breakerTrips },
          ]),
        ),
      });
    } catch {
      // Watchdog persistence must never break the loop.
    }
  } catch (err) {
    const hb = heartbeat();
    hb.lastTickAt = startedAt;
    hb.lastTickOk = false;
    hb.lastTickMs = Date.now() - startedAt;
    hb.lastError = err instanceof Error ? err.message : String(err);
    console.error("[scheduler] tick failed:", hb.lastError);
    try {
      const { recordHeartbeat } = await import("./opsWatchdog");
      await recordHeartbeat({ ok: false, error: hb.lastError ?? "unknown", durationMs: Date.now() - startedAt });
    } catch {
      // Watchdog persistence must never break the loop.
    }
  } finally {
    console.log(`[scheduler] tick done in ${((Date.now() - startedAt) / 1000).toFixed(1)}s`);
  }
}

export function startScheduler(): void {
  // On Cloudflare Workers, scheduled ingestion runs strictly via the Cron Trigger
  // (POST /api/scheduler/tick). Never arm isolate timers under nodejs_compat, which
  // otherwise causes every warm edge isolate to over-poll feeds and trigger 429s.
  if (isWorkersRuntime()) return;
  const g = globalThis as { __diSchedulerStarted?: boolean };
  if (started || g.__diSchedulerStarted) return;
  started = true;
  g.__diSchedulerStarted = true;

  // First run shortly after boot so the site has fresh data on first visit;
  // then every SCHEDULE_MS forever.
  setTimeout(() => void tick(), 5_000);
  setInterval(() => void tick(), SCHEDULE_MS);
  console.log(`[scheduler] autonomous loop armed (every ${SCHEDULE_MS / 60_000} min)`);
}
