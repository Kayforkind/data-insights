import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { getExecutionKit } from "@/lib/kits/registry";
import { clampSimulatorInput, computeKitSimulation } from "@/lib/kits/simulation";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import type { DealModel, ProductionTier, SimulationOutput } from "@/lib/kits/types";

export const dynamic = "force-dynamic";

type RouteCtx = { params: Promise<{ slug: string }> };

interface StressTestRequestBody {
  availableCashUsd?: unknown;
  episodes?: unknown;
  productionTier?: unknown;
  fxPkrPerUsd?: unknown;
  viewsPerEpMillions?: unknown;
  diasporaViewSharePct?: unknown;
  dealModel?: unknown;
  receivableDelayDays?: unknown;
  withholdingTaxPct?: unknown;
  brandSponsorshipUsd?: unknown;
  goalNote?: unknown;
}

export interface StressTestReport {
  verdict: "GO" | "CAUTION" | "RESTRUCTURE";
  headline: string;
  availableCashUsd: number;
  cashGapUsd: number;
  simulation: SimulationOutput;
  redFlags: string[];
  recommendedMoves: string[];
  goalNoteEcho?: string;
}

function evaluateStressTest(
  availableCashUsd: number,
  sim: SimulationOutput,
  goalNote?: string,
): StressTestReport {
  const redFlags: string[] = [];
  const recommendedMoves: string[] = [];

  const cashGapUsd = Math.max(0, sim.peakCashTroughUsd - availableCashUsd);

  if (cashGapUsd > 0) {
    redFlags.push(
      `Working-capital insolvency in Month ${sim.peakTroughMonth}: your $${availableCashUsd.toLocaleString("en-US")} cash reserve falls $${cashGapUsd.toLocaleString("en-US")} short of the $${sim.peakCashTroughUsd.toLocaleString("en-US")} peak cash trough.`,
    );
    recommendedMoves.push(
      `Cut initial episode order to ${Math.max(8, Math.floor((availableCashUsd / Math.max(1, sim.costPerEpisodeUsd)) * 0.7))} episodes OR pre-sell at least $${Math.ceil(cashGapUsd * 1.15).toLocaleString("en-US")} in upfront diaspora brand integrations before Shoot Day 1.`,
    );
  }

  if (sim.input.dealModel === "work-for-hire-tv") {
    redFlags.push(
      `Work-for-Hire TV trap: you are surrendering 100% of YouTube diaspora USD upside while carrying a ${sim.input.receivableDelayDays}-day broadcaster payment float for a thin ${sim.netMarginPct}% net margin.`,
    );
    recommendedMoves.push(
      "Counter with a Hybrid Digital-Retained term sheet (at least 40–45% YouTube share after recoupment) and carve out Arabic/MENA & Turkish dubbing rights.",
    );
  }

  if (sim.input.diasporaViewSharePct < 18 && sim.input.dealModel !== "work-for-hire-tv") {
    redFlags.push(
      `Low diaspora view share (${sim.input.diasporaViewSharePct}%): domestic Pakistan RPM (~$0.45) alone rarely recoups prime-time production costs without UK/US/UAE/CA eyeballs ($7.50 RPM).`,
    );
    recommendedMoves.push(
      "Ship timecoded English + Arabic YouTube subtitles on launch day and schedule premieres for UK/US/GCC evening watch windows to lift diaspora share above 22–28%.",
    );
  }

  if (sim.input.receivableDelayDays >= 120 && sim.revenueUsd.broadcastFee > 0) {
    redFlags.push(
      `Severe receivable float (${sim.input.receivableDelayDays} days): channel payment delays force you to float 100% of Months 1–4 crew & location outlays out of pocket.`,
    );
    recommendedMoves.push(
      "Insert Clause #1 (30-day overdue stop-work trigger on Episodes 21–30 masters) and verify your FBR ATL status so withholding doesn't double.",
    );
  }

  if (sim.netMarginPct < 15) {
    redFlags.push(
      `Fragile net margin (${sim.netMarginPct}%): a single 10% shoot overrun, PEMRA re-edit, or cast reschedule pushes this project into net loss.`,
    );
    recommendedMoves.push(
      "Lock 100% of Episodes 1–12 scripts BEFORE booking cast dates, and mandate separated M&E audio stems (<$1,500) to unlock $40k+ MENA dubbing licensing.",
    );
  }

  if (recommendedMoves.length < 3) {
    recommendedMoves.push(
      "Preserve clean Chain-of-Title for original OST masters and shoot 4K HDR masters so the finished series stays eligible for Netflix/MBC Shahid acquisitions.",
    );
    recommendedMoves.push(
      "Obtain bank Proceeds Realization Certificates (PRC) on all YouTube/overseas USD wires under SBP rules to optimize export tax treatment.",
    );
  }

  let verdict: StressTestReport["verdict"] = "GO";
  let headline = `Fundable Structure — Projected +$${sim.netProfitUsd.toLocaleString("en-US")} Net Profit (${sim.netMarginPct}% Margin)`;

  if (cashGapUsd > 0 || sim.netProfitUsd <= 0) {
    verdict = "RESTRUCTURE";
    headline =
      cashGapUsd > 0
        ? `Restructure Required — $${cashGapUsd.toLocaleString("en-US")} Cash Shortfall Hits in Month ${sim.peakTroughMonth}`
        : `Restructure Required — Projected Net Loss of -$${Math.abs(sim.netProfitUsd).toLocaleString("en-US")}`;
  } else if (redFlags.length >= 2 || sim.netMarginPct < 22) {
    verdict = "CAUTION";
    headline = `Viable With Guardrails — ${redFlags.length} Structural Risk${redFlags.length === 1 ? "" : "s"} Must Be Redlined First`;
  }

  return {
    verdict,
    headline,
    availableCashUsd,
    cashGapUsd,
    simulation: sim,
    redFlags,
    recommendedMoves: recommendedMoves.slice(0, 4),
    ...(goalNote ? { goalNoteEcho: goalNote } : {}),
  };
}

export async function POST(req: Request, { params }: RouteCtx) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — admin review mode" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const limit = takeToken(clientKey(req, "kitStressTest"), RATE_LIMITS.kitStressTest);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

  const { slug } = await params;
  const kit = getExecutionKit(slug);
  if (!kit) {
    return NextResponse.json({ error: "Execution kit not found" }, { status: 404 });
  }

  let body: StressTestRequestBody = {};
  try {
    body = (await req.json()) as StressTestRequestBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }

  const input = clampSimulatorInput(
    {
      episodes: body.episodes !== undefined ? Number(body.episodes) : undefined,
      productionTier: body.productionTier as ProductionTier | undefined,
      fxPkrPerUsd: body.fxPkrPerUsd !== undefined ? Number(body.fxPkrPerUsd) : undefined,
      viewsPerEpMillions:
        body.viewsPerEpMillions !== undefined ? Number(body.viewsPerEpMillions) : undefined,
      diasporaViewSharePct:
        body.diasporaViewSharePct !== undefined ? Number(body.diasporaViewSharePct) : undefined,
      dealModel: body.dealModel as DealModel | undefined,
      receivableDelayDays:
        body.receivableDelayDays !== undefined ? Number(body.receivableDelayDays) : undefined,
      withholdingTaxPct:
        body.withholdingTaxPct !== undefined ? Number(body.withholdingTaxPct) : undefined,
      brandSponsorshipUsd:
        body.brandSponsorshipUsd !== undefined ? Number(body.brandSponsorshipUsd) : undefined,
    },
    kit.simulatorDefaults,
  );

  const sim = computeKitSimulation(input);
  const rawCash = Number(body.availableCashUsd);
  const availableCashUsd = Number.isFinite(rawCash)
    ? Math.max(5_000, Math.min(5_000_000, Math.round(rawCash)))
    : Math.round(sim.totalBudgetUsd * 0.6);

  const goalNote =
    typeof body.goalNote === "string" ? body.goalNote.trim().slice(0, 280) : undefined;

  const report = evaluateStressTest(availableCashUsd, sim, goalNote);
  return NextResponse.json(report, {
    status: 200,
    headers: { "Cache-Control": "private, no-store" },
  });
}
