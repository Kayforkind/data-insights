import { NextResponse } from "next/server";
import { listExecutionKits, UPCOMING_KIT_QUEUE } from "@/lib/kits/registry";
import { absUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";

export async function GET() {
  const kits = listExecutionKits().map((k) => ({
    slug: k.slug,
    badge: k.badge,
    title: k.title,
    subtitle: k.subtitle,
    sector: k.sector,
    jurisdiction: k.jurisdiction,
    completenessScore: k.completenessScore,
    standaloneValueUsd: k.standaloneValueUsd,
    launchPriceUsd: k.launchPriceUsd,
    updatedIso: k.updatedIso,
    url: absUrl(`/kits/${k.slug}`),
    downloadBundleUrl: absUrl(`/api/kits/${k.slug}/download?artifact=bundle`),
    downloadXlsxUrl: absUrl(`/api/kits/${k.slug}/download?artifact=xlsx`),
    downloadSkillUrl: absUrl(`/api/kits/${k.slug}/download?artifact=skill`),
    downloadEvalsUrl: absUrl(`/api/kits/${k.slug}/download?artifact=evals`),
    stressTestEndpoint: absUrl(`/api/kits/${k.slug}/stress-test`),
    stats: {
      challengedClaims: k.challengedClaims.length,
      verifiedDirectoryEntities: k.directory.length,
      contractRedlines: k.contractRedlines.length,
      creatorHooks: k.creatorHooks.length,
      evalScenarios: k.evalScenarios.length,
      deliverableCount: k.manifest.length,
    },
  }));

  return NextResponse.json(
    {
      kits,
      upcomingQueue: UPCOMING_KIT_QUEUE,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600",
      },
    },
  );
}
