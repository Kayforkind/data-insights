import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { backfillStatus, startBackfill, stopBackfill } from "@/lib/backfill";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * GET  → progress counters for the admin panel.
 * POST { action: "start" | "stop", dossiers?, portraits? } → control the job.
 */
export async function GET() {
  return NextResponse.json(backfillStatus());
}

export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — send the admin token via X-Admin-Token header." },
      { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
    );
  }
  const body = (await req.json().catch(() => ({}))) as {
    action?: string;
    dossiers?: boolean;
    portraits?: boolean;
    images?: boolean;
  };

  if (body.action === "stop") {
    stopBackfill();
    return NextResponse.json({ ok: true, ...backfillStatus() });
  }
  if (body.action === "start") {
    const started = startBackfill({
      dossiers: body.dossiers,
      portraits: body.portraits,
      images: body.images,
    });
    return NextResponse.json(
      { ok: started, ...(started ? backfillStatus() : { error: "A backfill is already running." }) },
      { status: started ? 200 : 409 },
    );
  }
  return NextResponse.json({ error: "action must be start|stop" }, { status: 400 });
}
