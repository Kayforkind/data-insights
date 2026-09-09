import type { Metadata } from "next";
import { loadLayoutExampleData } from "@/lib/layoutExamples";
import { FusionLayout } from "@/components/layouts/FusionLayout";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Layout: The Fusion — Navigators Insights",
  robots: { index: false, follow: false },
};

export default async function LayoutFusion() {
  const data = await loadLayoutExampleData();
  return <FusionLayout data={data} />;
}
