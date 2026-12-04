import type { Metadata } from "next";
import { loadLayoutExampleData } from "@/lib/layoutExamples";
import { FusionLayout } from "@/components/layouts/FusionLayout";
import { AtriumHome } from "@/components/atrium/AtriumHome";
import { buildPageMetadata } from "@/lib/seoMeta";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * The front door — The Fusion (BroadSheet × Gallery), promoted from the
 * layout gallery.
 *
 * The launch switch stays: LAUNCH_MODE!=1 renders the under-development
 * splash instead of the building. The old atrium homepage remains at
 * /atrium for the operator.
 */
export function launchMode(): boolean {
  return process.env.LAUNCH_MODE === "1";
}

export async function generateMetadata(): Promise<Metadata> {
  if (launchMode()) {
    return buildPageMetadata({
      title: "Navigators Insights — Global News, Analytics & Idea Engine",
      description:
        "One-stop intelligence across AI, markets, crypto, government, fraud safety, insurance, cosmos, science, and world religions — from multiple verified sources.",
      path: "/",
      rssPath: "/feed.xml",
    });
  }
  return {
    title: "Navigators Insights — opening soon",
    description: "Something worth reading is being built here.",
    robots: { index: false, follow: false },
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ layout?: string | string[] }>;
}) {
  if (launchMode()) {
    const data = await loadLayoutExampleData();
    return <FusionLayout data={data} />;
  }
  void searchParams;
  return <AtriumHome searchParams={searchParams} />;
}
