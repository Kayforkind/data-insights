import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { runDailyHealthVlogSynthesis } from "@/lib/health/dailyPipeline";

export const dynamic = "force-dynamic";

/**
 * Admin-protected trigger to execute an immediate 100-YouTube-Vlog/Shorts +
 * PubMed/Wikimedia Health Atlas synthesis pass.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — send the admin token via X-Admin-Token header." },
      { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
    );
  }

  let synthesizeNextTopic = true;
  try {
    const body = (await req.json()) as { synthesizeNextTopic?: boolean };
    if (typeof body?.synthesizeNextTopic === "boolean") {
      synthesizeNextTopic = body.synthesizeNextTopic;
    }
  } catch {
    // empty body ok
  }

  const result = await runDailyHealthVlogSynthesis({
    force: true,
    synthesizeNextTopic,
  });

  return NextResponse.json({ ok: true, ...result });
}
