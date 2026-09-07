import { NextResponse } from "next/server";
import { loadDailyReport } from "@/lib/report-server";
import { archiveCount, readArchiveStories } from "@/lib/storyArchive";
import { portalCard, UNLICENSED_SURFACE } from "@/lib/rights";
import { clientKey, RATE_LIMITS, takeToken, tooManyRequests } from "@/lib/rateLimit";
import { isAdminRequest } from "@/lib/adminAuth";

export const dynamic = "force-dynamic";

/**
 * A full re-ingest takes seconds and touches every source, so two guards:
 * 1. Per-IP token bucket (2 burst, 1/min sustained).
 * 2. An in-process concurrency guard so simultaneous callers share one run —
 *    the second caller gets the completed result instead of stacking work.
 */
let refreshInFlight: Promise<{ report: Awaited<ReturnType<typeof loadDailyReport>>; before: number; after: number }> | null = null;

export async function POST(req: Request) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — send the admin token via X-Admin-Token header." },
      { status: 401, headers: { "WWW-Authenticate": "X-Admin-Token" } },
    );
  }
  const limit = takeToken(clientKey(req, "refresh"), RATE_LIMITS.refresh);
  if (!limit.ok) return tooManyRequests(limit.retryAfterSec);

  const before = await archiveCount();
  let after = before;
  let report;
  if (refreshInFlight) {
    ({ report, after } = await refreshInFlight);
  } else {
    refreshInFlight = (async () => {
      const r = await loadDailyReport({ force: true });
      return { report: r, before, after: await archiveCount() };
    })();
    try {
      ({ report, after } = await refreshInFlight);
    } finally {
      refreshInFlight = null;
    }
  }

  // Serve the full archive (newest first), not just this run's top slice,
  // so clients keep older stories when updating in place.
  const stories = (await readArchiveStories()).slice(0, 100);
  const withImages = stories.filter((event) => event.imageUrl).length;

  return NextResponse.json({
    ok: true,
    generatedAt: report.generatedAt,
    totalEvents: report.totalEvents,
    archivedStories: after,
    addedCount: Math.max(0, after - before),
    withImages,
    rights: UNLICENSED_SURFACE,
    cards: stories.map(portalCard),
  });
}
