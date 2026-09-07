import type { Metadata } from "next";
import { AtriumHome } from "@/components/atrium/AtriumHome";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "The Atrium — Navigators Insights",
  description: "The live news river: latest stories, desks, and themes worth watching.",
};

type Props = {
  searchParams: Promise<{ layout?: string | string[] }>;
};

/** The full lobby — the pre-launch homepage, kept at its own address. */
export default async function AtriumPage({ searchParams }: Props) {
  return <AtriumHome searchParams={searchParams} />;
}
