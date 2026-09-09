import type { Metadata } from "next";
import { loadLayoutExampleData } from "@/lib/layoutExamples";
import { FusionLayout } from "@/components/layouts/FusionLayout";
import { AtriumHome } from "@/components/atrium/AtriumHome";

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
    return {
      title: "Navigators Insights — Intelligence Platform for Founders & Innovators",
      description:
        "Live source registry, theme taxonomy, and daily synthesized scout reports for founders and innovators — structured with 5W1H and forward-looking impact analysis.",
    };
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
