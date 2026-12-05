import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { runDailyHealthVlogSynthesis } from "@/lib/health/dailyPipeline";

export const dynamic = "force-dynamic";

/**
 * Admin-protected trigger to synthesize 1 to 30 queued Health & Mind Atlas
 * dossiers with PubMed, Wikimedia Commons, and YouTube verification.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — send the admin token via X-Admin-Token header." },
      { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
    );
  }

  let synthesizeNextTopic = true;
  let batchSize = 1;
  try {
    const body = (await req.json()) as {
      synthesizeNextTopic?: boolean;
      batchSize?: number;
    };
    if (typeof body?.synthesizeNextTopic === "boolean") {
      synthesizeNextTopic = body.synthesizeNextTopic;
    }
    if (typeof body?.batchSize === "number" && Number.isFinite(body.batchSize)) {
      batchSize = Math.max(1, Math.min(30, Math.floor(body.batchSize)));
    }
  } catch {
    // empty body ok
  }

  const result = await runDailyHealthVlogSynthesis({
    force: true,
    synthesizeNextTopic,
    batchSize,
  });

  return NextResponse.json({ ok: true, ...result });
}
