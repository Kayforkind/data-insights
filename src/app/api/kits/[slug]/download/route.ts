import { NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/adminAuth";
import { getExecutionKit } from "@/lib/kits/registry";
import { clampSimulatorInput } from "@/lib/kits/simulation";
import { clampGenericInput } from "@/lib/kits/archetypeSimulator";
import { compileSingleArtifact, type KitArtifactKey } from "@/lib/kits/compileArtifacts";
import type { DealModel, GenericModelId, GenericTierId, ProductionTier } from "@/lib/kits/types";

export const dynamic = "force-dynamic";

const ALLOWED_ARTIFACTS = new Set<KitArtifactKey>([
  "bundle",
  "xlsx",
  "directory",
  "redlines",
  "dossier",
  "roadmap",
  "chart-rpm",
  "chart-cashflow",
  "skill",
  "evals",
]);

type RouteCtx = { params: Promise<{ slug: string }> };

export async function GET(req: Request, { params }: RouteCtx) {
  if (!isAdminRequest(req)) {
    return NextResponse.json(
      { error: "Unauthorized — admin review mode" },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const { slug } = await params;
  const kit = getExecutionKit(slug);
  if (!kit) {
    return NextResponse.json({ error: "Execution kit not found" }, { status: 404 });
  }

  const sp = new URL(req.url).searchParams;
  const rawArt = (sp.get("artifact") ?? "bundle").toLowerCase() as KitArtifactKey;
  const artifact: KitArtifactKey = ALLOWED_ARTIFACTS.has(rawArt) ? rawArt : "bundle";

  // Optional personalized simulator parameters so downloaded `.xlsx` and `.zip`
  // workbooks reflect the exact slider configuration the user set on screen.
  const compiled = kit.archetypeSpec
    ? compileSingleArtifact(
        kit,
        artifact,
        undefined,
        clampGenericInput(
          {
            modelOption: (sp.get("model") as GenericModelId | null) ?? undefined,
            tierOption: (sp.get("tier") as GenericTierId | null) ?? undefined,
            volumeUnits: sp.has("units") ? Number(sp.get("units")) : undefined,
            unitYieldUsd: sp.has("yield") ? Number(sp.get("yield")) : undefined,
            efficiencyOrMixPct: sp.has("mix") ? Number(sp.get("mix")) : undefined,
            receivableDelayDays: sp.has("delay") ? Number(sp.get("delay")) : undefined,
            upfrontBufferOrOffsetUsd: sp.has("buffer") ? Number(sp.get("buffer")) : undefined,
          },
          kit.archetypeSpec,
        ),
      )
    : compileSingleArtifact(
        kit,
        artifact,
        clampSimulatorInput(
          {
            episodes: sp.has("episodes") ? Number(sp.get("episodes")) : undefined,
            productionTier: (sp.get("tier") as ProductionTier | null) ?? undefined,
            fxPkrPerUsd: sp.has("fx") ? Number(sp.get("fx")) : undefined,
            viewsPerEpMillions: sp.has("views") ? Number(sp.get("views")) : undefined,
            diasporaViewSharePct: sp.has("diaspora") ? Number(sp.get("diaspora")) : undefined,
            dealModel: (sp.get("deal") as DealModel | null) ?? undefined,
            receivableDelayDays: sp.has("delay") ? Number(sp.get("delay")) : undefined,
            withholdingTaxPct: sp.has("tax") ? Number(sp.get("tax")) : undefined,
            brandSponsorshipUsd: sp.has("sponsor") ? Number(sp.get("sponsor")) : undefined,
          },
          kit.simulatorDefaults,
        ),
      );

  return new Response(new Uint8Array(compiled.bytes), {
    status: 200,
    headers: {
      "Content-Type": compiled.contentType,
      "Content-Disposition": `attachment; filename="${compiled.filename}"`,
      "Cache-Control": "private, no-store",
      "X-Kit-Slug": kit.slug,
      "X-Kit-Artifact": artifact,
    },
  });
}
