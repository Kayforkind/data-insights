import { NextResponse } from "next/server";
import { schedulerHealth } from "@/lib/scheduler";
import { getSourceHealthAll, sourceHealthSummary } from "@/lib/sourceHealth";
import { providerMetrics } from "@/lib/enrich";
import { ingestionRunSummary } from "@/lib/rawLog";
import { archiveStats } from "@/lib/storyArchive";
import { ideaStats } from "@/lib/ideaStore";
import { readThemes } from "@/lib/themeStore";

export const dynamic = "force-dynamic";

/**
 * GET /api/metrics — observability export (JSON).
 * Scheduler heartbeat, per-source health, LLM provider counters, raw-run
 * retention summary, and archive sizes (hot + permanent cold vault).
 */
export async function GET() {
  const [storyStats, ideaArchiveStats, themes, raw, provider] = await Promise.all([
    archiveStats(),
    ideaStats(),
    readThemes(),
    ingestionRunSummary(),
    Promise.resolve(providerMetrics()),
  ]);
  const health = getSourceHealthAll();
  return NextResponse.json(
    {
      process: { uptimeSec: Math.round(process.uptime()), at: Date.now() },
      scheduler: schedulerHealth(),
      storage: {
        archive: storyStats.totalCount,
        archiveHot: storyStats.hotCount,
        archiveVault: storyStats.vaultCount,
        archiveShards: storyStats.vaultShardCount,
        ideas: ideaArchiveStats.totalCount,
        ideasHot: ideaArchiveStats.hotCount,
        ideasVault: ideaArchiveStats.vaultCount,
        themes: themes.length,
      },
      rawIngestion: raw,
      sources: {
        summary: sourceHealthSummary(),
        perSource: health.map((h) => ({
          id: h.id,
          attempts: h.attempts,
          failures: h.failures,
          consecutiveFailures: h.consecutiveFailures,
          avgLatencyMs: h.avgLatencyMs ?? null,
          lastError: h.lastError ?? null,
          lastSuccessAt: h.lastSuccessAt ?? null,
        })),
      },
      providers: Object.fromEntries(
        Object.entries(provider).map(([name, m]) => [name, { ...m }]),
      ),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
