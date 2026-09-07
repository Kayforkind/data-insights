import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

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

  // One tick's worth of pipeline, in the same order as the local loop.
  const startedAt = Date.now();
  const steps: Record<string, string | number> = {};
  try {
    const { loadDailyReport } = await import("@/lib/report-server");
    const report = await loadDailyReport({ force: true });
    steps.briefing = report.totalEvents;

    const { enrichTopStories } = await import("@/lib/enrich");
    steps.enriched = await enrichTopStories(6);

    const { generateIdeasBatch } = await import("@/lib/ideaEngine");
    steps.ideas = await generateIdeasBatch(2);

    const { synthesizeThemes } = await import("@/lib/themeSynthesis");
    steps.themes = await synthesizeThemes(1);

    const { runPerspectivesPass } = await import("@/lib/perspectivePipeline");
    const pass = await runPerspectivesPass(Number(process.env.PERSPECTIVES_PER_TICK) || 3);
    steps.perspectives = pass.synthesized;

    const { runEdgeConfirmPass } = await import("@/lib/edgeConfirm");
    steps.edgeConfirm = (await runEdgeConfirmPass()).reviewed;

    // TrendPulse: run LAST so a slow cycle can't starve the core pipeline.
    // Boards persist per-edition inside the loop, so even if the tick hits its
    // duration cap, every completed edition is saved and the next tick
    // continues where this one left off (dueGeos drives the cadence).
    if (process.env.TRENDS_ENABLED !== "0") {
      try {
        const { dueGeos, runTrendPulseCycle } = await import("@/lib/trendPulse");
        const due = await dueGeos();
        if (due.length > 0) {
          const result = await runTrendPulseCycle();
          const okBoards = result.boards.filter((b) => b.ok);
          steps.trends = okBoards.length;
          if (okBoards.length === 0) {
            console.warn(`[scheduler] trends cycle failed: ${result.error ?? result.boards.map((b) => b.error).join("; ")}`);
          }
        }
      } catch (err) {
        console.warn("[scheduler] trends pass failed:", err instanceof Error ? err.message : String(err));
      }
    }

    return NextResponse.json({
      ok: true,
      durationMs: Date.now() - startedAt,
      steps,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : String(err),
        durationMs: Date.now() - startedAt,
        steps,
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
