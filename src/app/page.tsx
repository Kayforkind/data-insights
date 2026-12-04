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
      title: "Navigators Insights — AI, Tech, Politics & Startup Intelligence",
      description:
        "Live 38-source intelligence across 18 categories: evidence-backed story briefs, regional trend boards, and problem-first startup ideas for founders and builders.",
      alternates: { canonical: "/" },
      openGraph: {
        type: "website",
        url: "/",
        siteName: "Navigators Insights",
        title: "Navigators Insights — AI, Tech, Politics & Startup Intelligence",
        description:
          "Live 38-source intelligence across 18 categories: evidence-backed story briefs, regional trend boards, and startup ideas.",
      },
      twitter: {
        card: "summary_large_image",
        title: "Navigators Insights — AI, Tech, Politics & Startup Intelligence",
        description:
          "Live 38-source intelligence across 18 categories: evidence-backed story briefs, regional trend boards, and startup ideas.",
      },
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
