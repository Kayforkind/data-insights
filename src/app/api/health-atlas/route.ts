import { NextResponse } from "next/server";
import { HEALTH_SECTIONS, HEALTH_WINGS } from "@/lib/health/taxonomy";
import { mergeHealthAtlasEntries, UPCOMING_HEALTH_TOPICS } from "@/lib/health/catalog/registry";
import { readDynamicHealthEntries, readHealthVlogLedger } from "@/lib/health/dailyPipeline";

export const dynamic = "force-dynamic";

/**
 * Public read-only JSON index of the free Health & Human Performance Atlas.
 * Kept strictly separate from `/api/health` (operational system status).
 */
export async function GET() {
  const [dynamicEntries, ledger] = await Promise.all([
    readDynamicHealthEntries(),
    readHealthVlogLedger(),
  ]);
  const entries = mergeHealthAtlasEntries(dynamicEntries);

  return NextResponse.json(
    {
      disclaimer:
        "Informational internet and public-literature synthesis only — not medical advice or clinical diagnosis. Always consult a licensed physician.",
      wings: HEALTH_WINGS,
      sections: HEALTH_SECTIONS,
      totalEntries: entries.length,
      queuedTopicsCount: UPCOMING_HEALTH_TOPICS.length,
      vlogAuditLedger: {
        lastScanAt: ledger.lastScanAt,
        totalScansCompleted: ledger.totalScansCompleted,
        lastVideosScanned: ledger.lastVideosScanned,
        cumulativeVideosAudited: ledger.cumulativeVideosAudited,
        lastSynthesizedSlug: ledger.lastSynthesizedSlug,
      },
      entries: entries.map((e) => ({
        slug: e.slug,
        title: e.title,
        subtitle: e.subtitle,
        sectionId: e.sectionId,
        wing: e.wing,
        updatedAt: e.updatedAt,
        trendingBadge: e.trendingBadge,
        origin: e.origin,
        symptomKeywords: e.symptomKeywords,
        vlogsReviewed: e.viralAudit.vlogsAndShortsReviewed,
        referencesCount: e.references.length,
      })),
    },
    {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      },
    },
  );
}
