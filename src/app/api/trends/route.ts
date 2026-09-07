import { NextResponse } from "next/server";
import { readArchiveStories } from "@/lib/storyArchive";
import { ensureStories } from "@/lib/report-server";
import { computeTrends } from "@/lib/trends";
import { readThemes } from "@/lib/themeStore";

export const dynamic = "force-dynamic";

/**
 * GET /api/trends
 * Topic/category momentum (last 24h vs 6-day baseline) plus the persisted
 * cross-story themes. Live posts only — daily/weekly reports stay unexposed.
 */
export async function GET() {
  await ensureStories();
  const stories = await readArchiveStories();
  const trends = computeTrends(stories);
  const themes = await readThemes();
  return NextResponse.json(
    {
      ok: true,
      generatedAt: Date.now(),
      trends,
      themes: themes.slice(0, 12),
    },
    { headers: { "Cache-Control": "public, max-age=120, stale-while-revalidate=300" } },
  );
}
