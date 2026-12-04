import { NextResponse } from "next/server";
import { clientIp, clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import {
  isNonHumanUserAgent,
  isPrefetchApiRequest,
  normalizeStoryViewId,
  readStoryViewsFor,
  recordStoryView,
  type ViewerKind,
} from "@/lib/storyViews";

export const dynamic = "force-dynamic";

const DEDUP_WINDOW_MS = 30_000;
const MAX_DEDUP_KEYS = 5_000;
const recentViews = new Map<string, number>();

function isDuplicateRecentView(key: string, now: number): boolean {
  const last = recentViews.get(key);
  if (last !== undefined && now - last < DEDUP_WINDOW_MS) {
    return true;
  }
  if (recentViews.size >= MAX_DEDUP_KEYS) {
    recentViews.clear();
  }
  recentViews.set(key, now);
  return false;
}

/** GET /api/stories/[id]/view — read live total, human, and non-human view counts. */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id: rawId } = await ctx.params;
  const id = normalizeStoryViewId(rawId);
  if (!id) {
    return NextResponse.json({ ok: false, error: "invalid_story_id" }, { status: 400 });
  }
  const views = await readStoryViewsFor(id);
  return NextResponse.json(
    { ok: true, id, views },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

/**
 * POST /api/stories/[id]/view — record a story view (human browser or non-human client)
 * with 30-second per-IP dedup so StrictMode double-mounts or accidental refreshes
 * do not inflate counts.
 */
export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const rate = takeToken(clientKey(req, "story-view"), RATE_LIMITS.storyView);
  if (!rate.ok) return tooManyRequests(rate.retryAfterSec);

  const { id: rawId } = await ctx.params;
  const id = normalizeStoryViewId(rawId);
  if (!id) {
    return NextResponse.json({ ok: false, error: "invalid_story_id" }, { status: 400 });
  }

  if (isPrefetchApiRequest(req.headers)) {
    const views = await readStoryViewsFor(id);
    return NextResponse.json(
      { ok: true, id, skipped: "prefetch", views },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const kind: ViewerKind = isNonHumanUserAgent(req.headers.get("user-agent"))
    ? "nonHuman"
    : "human";
  const now = Date.now();
  const dedupKey = `${clientIp(req)}:${id}:${kind}`;

  const views = isDuplicateRecentView(dedupKey, now)
    ? await readStoryViewsFor(id)
    : await recordStoryView(id, kind, now);

  return NextResponse.json(
    { ok: true, id, kind, views },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
