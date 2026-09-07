import { NextResponse } from "next/server";
import { schedulerHealth } from "@/lib/scheduler";
import { getSourceHealthAll, sourceHealthSummary } from "@/lib/sourceHealth";
import { providerMetrics } from "@/lib/enrich";
import { ingestionRunSummary } from "@/lib/rawLog";
import { archiveCount } from "@/lib/storyArchive";
import { ideaCount } from "@/lib/ideaStore";
import { readThemes } from "@/lib/themeStore";

export const dynamic = "force-dynamic";

/**
 * GET /api/metrics — observability export (JSON).
 * Scheduler heartbeat, per-source health, LLM provider counters, raw-run
 * retention summary, and archive sizes. Values only; never credentials.
 */
export async function GET() {
  const [archive, ideas, themes, raw, provider] = await Promise.all([
    archiveCount(),
    ideaCount(),
    readThemes(),
    ingestionRunSummary(),
    Promise.resolve(providerMetrics()),
  ]);
  const health = getSourceHealthAll();
  return NextResponse.json(
    {
      process: { uptimeSec: Math.round(process.uptime()), at: Date.now() },
      scheduler: schedulerHealth(),
      storage: { archive, ideas: await ideas, themes: themes.length },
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
