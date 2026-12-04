import { NextResponse } from "next/server";
import { ensureStories } from "@/lib/report-server";
import { archiveCount, readArchiveStories } from "@/lib/storyArchive";
import { portalCard, UNLICENSED_SURFACE } from "@/lib/rights";

export const dynamic = "force-dynamic";

/**
 * GET /api/portal?limit=100&offset=0
 * Bounded pagination over the append-only archive (newest first). Defaults
 * match the previous fixed behavior (100 cards) so existing clients work
 * unchanged; callers can page deeper with offset.
 */
export async function GET(req: Request) {
  // Serve the archive; scheduler/Refresh are the only network pulls.
  await ensureStories();

  const params = new URL(req.url).searchParams;
  const limit = Math.max(1, Math.min(100, Number(params.get("limit")) || 100));
  const offset = Math.max(0, Math.min(10_000, Number(params.get("offset")) || 0));

  // readArchiveStories() already drops brand marks and repeated images, so no
  // two cards — here or on the next page — show the same picture.
  const allHot = await readArchiveStories();
  const stories = allHot.slice(offset, offset + limit);
  return NextResponse.json(
    {
      rights: UNLICENSED_SURFACE,
      total: allHot.length,
      archiveTotal: await archiveCount(),
      offset,
      limit,
      cards: stories.map(portalCard),
    },
    {
      headers: { "Cache-Control": "public, max-age=120, stale-while-revalidate=300" },
    },
  );
}
