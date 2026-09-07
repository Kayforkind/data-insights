import { NextResponse } from "next/server";
import { archiveCount } from "@/lib/storyArchive";
import { ideaCount } from "@/lib/ideaStore";
import { sourceHealthSummary } from "@/lib/sourceHealth";
import { schedulerHealth } from "@/lib/scheduler";
import { ingestionRunSummary } from "@/lib/rawLog";
import { inspirationProviderConfig } from "@/lib/opencli";

export const dynamic = "force-dynamic";

/**
 * Operational health check. Contains no secrets: provider keys appear only as
 * booleans (configured or not), never values. Safe to expose on localhost.
 */
export async function GET() {
  const [stories, ideas, ingest] = await Promise.all([
    archiveCount(),
    ideaCount(),
    ingestionRunSummary(),
  ]);

  return NextResponse.json(
    {
      status: "ok",
      processUptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
      scheduler: schedulerHealth(),
      storage: { stories, ideas },
      ingest,
      sources: sourceHealthSummary(),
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
