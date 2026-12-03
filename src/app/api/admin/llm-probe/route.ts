import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import {
  analyzeStory,
  benchedModels,
  isRealAssessment,
  probeProviders,
  qualityGateReason,
  recentAttempts,
  type ProviderProbe,
} from "@/lib/enrich";
import { readArchiveStories } from "@/lib/storyArchive";
import type { ReportEvent } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * GET /api/admin/llm-probe — "why is every story falling back to the stub?"
 *
 * Two modes, because they answer different questions:
 *
 *   ?mode=chain (default)  Can each provider in the chain answer at all? A
 *                          trivial {"ok":true} ping per provider, plus how much
 *                          of the newest archive carries a real assessment.
 *
 *   ?mode=real             Run the *actual* assessment path — article fetch,
 *                          the real prompt, the real quality gate — on the
 *                          newest stubbed story, and return the chain's black
 *                          box. A provider that pings fine can still fail this:
 *                          it may answer without usable JSON, or answer and
 *                          fail the gate. Without this, "the chain is broken"
 *                          and "the model's summary was 44 characters" look
 *                          identical from outside the worker.
 *
 * Admin-only: both modes make outbound calls, so neither may be publicly
 * triggerable.
 */
export async function GET(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — send the admin token via X-Admin-Token header." },
      { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
    );
  }

  const params = new URL(req.url).searchParams;
  const started = Date.now();

  // Reading debt: of the newest stories — the ones the front page and the
  // trends board actually show — how many are assessed, stubbed, or untouched.
  const stories = await readArchiveStories();
  const newest = [...stories].sort((a, b) => b.publishedAt - a.publishedAt).slice(0, 100);
  const coverage = {
    newest: newest.length,
    assessed: newest.filter((s) => isRealAssessment(s.enrichment)).length,
    stubbed: newest.filter((s) => s.enrichment && !isRealAssessment(s.enrichment)).length,
    none: newest.filter((s) => !s.enrichment).length,
  };

  // ?id=<storyId> targets one story; otherwise the newest one still stubbed.
  const wanted = params.get("id")?.trim();
  const target: ReportEvent | undefined = wanted
    ? newest.find((s) => s.id === wanted) ?? stories.find((s) => s.id === wanted)
    : newest.find((s) => !isRealAssessment(s.enrichment));

  if (params.get("mode") === "real") {
    if (!target) {
      return NextResponse.json(
        { error: "No story to assess — the archive has none matching that id." },
        { status: 404 },
      );
    }
    const assessment = await analyzeStory(target);
    return NextResponse.json(
      {
        at: new Date().toISOString(),
        durationMs: Date.now() - started,
        mode: "real",
        story: { id: target.id, title: target.title, source: target.source, url: target.url },
        result: {
          real: isRealAssessment(assessment),
          model: assessment.model,
          gate: qualityGateReason(assessment),
          summary: assessment.summary,
          keyPoints: assessment.keyPoints,
          significance: assessment.significance,
        },
        attempts: recentAttempts(),
        benched: benchedModels(),
        coverage,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  }

  const providers: ProviderProbe[] = await probeProviders();
  return NextResponse.json(
    {
      at: new Date().toISOString(),
      durationMs: Date.now() - started,
      mode: "chain",
      anyWorking: providers.some((p) => p.working),
      providers,
      attempts: recentAttempts(),
      benched: benchedModels(),
      coverage,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
