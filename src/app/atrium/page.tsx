import type { Metadata } from "next";
import { AtriumHome } from "@/components/atrium/AtriumHome";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "The River — today's founder-relevant stories — Navigators Insights",
  description:
    "The live river: founder-relevant stories ranked by substance rather than arrival, with near-duplicates folded into one card that names every source.",
  alternates: { canonical: "/atrium" },
};

type Props = {
  searchParams: Promise<{ layout?: string | string[] }>;
};

/** The full lobby — the pre-launch homepage, kept at its own address. */
export default async function AtriumPage({ searchParams }: Props) {
  return <AtriumHome searchParams={searchParams} />;
}
