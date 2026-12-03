import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { storyImageDeskSnapshot } from "@/lib/storyImageDesk";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function unauthorized() {
  return NextResponse.json(
    { error: "Unauthorized — send the admin token via X-Admin-Token header." },
    { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
  );
}

/** GET → the art queue and progress counters. */
export async function GET(req: Request) {
  if (!isAdminRequest(req)) return unauthorized();
  return NextResponse.json(await storyImageDeskSnapshot());
}

/**
 * POST { action: "paint", limit? } → one studio pass (bounded).
 *
 * Painting is the slowest call we make, so the panel repeats this request
 * until the queue drains rather than risking a worker timeout on a long loop.
 */
export async function POST(req: Request) {
  if (!isAdminRequest(req)) return unauthorized();
  const body = (await req.json().catch(() => ({}))) as { action?: string; limit?: number };
  if (body.action !== "paint") {
    return NextResponse.json({ error: "action must be paint" }, { status: 400 });
  }
  const limit = Math.max(1, Math.min(6, Number(body.limit) || 3));
  const { runStoryImagePass } = await import("@/lib/storyImages");
  const result = await runStoryImagePass(limit);
  return NextResponse.json({ ok: true, result, ...(await storyImageDeskSnapshot()) });
}
