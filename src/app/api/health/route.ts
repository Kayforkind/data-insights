import { NextResponse } from "next/server";
import { archiveStats } from "@/lib/storyArchive";
import { ideaStats } from "@/lib/ideaStore";
import { sourceHealthSummary } from "@/lib/sourceHealth";
import { schedulerHealth } from "@/lib/scheduler";
import { ingestionRunSummary } from "@/lib/rawLog";
import { inspirationProviderConfig } from "@/lib/opencli";
import { runWatchdog } from "@/lib/opsWatchdog";
import { isEditionOverdue, trendBacklog, TREND_INTERVAL_HOURS } from "@/lib/trendPulse";

export const dynamic = "force-dynamic";

/**
 * Operational health check. Contains no secrets: provider keys appear only as
 * booleans (configured or not), never values. Safe to expose on localhost —
 * and on the edge, where the watchdog section is the honest answer to "is the
 * unattended pipeline actually alive": heartbeat age plus any live alerts.
 */
export async function GET() {
  const [storyStats, ideaArchiveStats, ingest, watchdog, backlog] = await Promise.all([
    archiveStats(),
    ideaStats(),
    ingestionRunSummary(),
    runWatchdog().catch(() => null),
    trendBacklog().catch(() => null),
  ]);

  const degraded = watchdog ? !watchdog.ok : false;
  return NextResponse.json(
    {
      status: degraded ? "degraded" : "ok",
      processUptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      scheduler: schedulerHealth(),
      storage: {
        stories: storyStats.totalCount,
        storiesHot: storyStats.hotCount,
        storiesVault: storyStats.vaultCount,
        ideas: ideaArchiveStats.totalCount,
        ideasHot: ideaArchiveStats.hotCount,
        ideasVault: ideaArchiveStats.vaultCount,
      },
      ingest,
      sources: sourceHealthSummary(),
      watchdog: watchdog
        ? {
            ok: watchdog.ok,
            alerts: watchdog.alerts,
            lastTickAt: watchdog.heartbeat?.at ?? null,
            lastTickOk: watchdog.heartbeat?.ok ?? null,
            lastTickSteps: watchdog.heartbeat?.steps ?? null,
          }
        : null,
      // The trends fleet's real backlog, not a due-count. An edition a full
      // cadence behind is the signal that the configured cadence outruns what
      // the scheduler can serve — a fact about capacity that "2 editions due"
      // cannot express, and the only honest way to tell a busy fleet from a
      // broken one.
      trends: backlog
        ? {
            cadenceHours: TREND_INTERVAL_HOURS,
            dueNow: backlog.dueNow,
            worstStaleHours:
              backlog.worstStaleMs === Number.POSITIVE_INFINITY
                ? null
                : Number((backlog.worstStaleMs / 3_600_000).toFixed(1)),
            worstGeo: backlog.worstGeo,
            overdue: isEditionOverdue(backlog.worstStaleMs),
          }
        : null,
      providers: {
        // FreeLLMAPI is first in the enrichment chain, so its absence from
        // this list is what made a keyless cloud deploy look like "the chain
        // is broken" instead of "the first provider has no key".
        freellmapi: Boolean(process.env.FREELLMAPI_API_KEY),
        openrouter: Boolean(process.env.OPENROUTER_API_KEY),
        groq: Boolean(process.env.GROQ_API_KEY),
        kilocode: Boolean(process.env.KILOCODE_API_KEY),
        inspiration: inspirationProviderConfig(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
