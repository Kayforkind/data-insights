import { NextResponse } from "next/server";
import { archiveCount } from "@/lib/storyArchive";
import { ideaCount } from "@/lib/ideaStore";
import { sourceHealthSummary } from "@/lib/sourceHealth";
import { schedulerHealth } from "@/lib/scheduler";
import { ingestionRunSummary } from "@/lib/rawLog";
import { inspirationProviderConfig } from "@/lib/opencli";
import { runWatchdog } from "@/lib/opsWatchdog";

export const dynamic = "force-dynamic";

/**
 * Operational health check. Contains no secrets: provider keys appear only as
 * booleans (configured or not), never values. Safe to expose on localhost —
 * and on the edge, where the watchdog section is the honest answer to "is the
 * unattended pipeline actually alive": heartbeat age plus any live alerts.
 */
export async function GET() {
  const [stories, ideas, ingest, watchdog] = await Promise.all([
    archiveCount(),
    ideaCount(),
    ingestionRunSummary(),
    runWatchdog().catch(() => null),
  ]);

  const degraded = watchdog ? !watchdog.ok : false;
  return NextResponse.json(
    {
      status: degraded ? "degraded" : "ok",
      processUptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      scheduler: schedulerHealth(),
      storage: { stories, ideas },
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
      providers: {
        openrouter: Boolean(process.env.OPENROUTER_API_KEY),
        groq: Boolean(process.env.GROQ_API_KEY),
        kilocode: Boolean(process.env.KILOCODE_API_KEY),
        inspiration: inspirationProviderConfig(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
