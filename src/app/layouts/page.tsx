import type { Metadata } from "next";
import Link from "next/link";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { LayoutSwitcher } from "@/components/layouts/LayoutSwitcher";
import { loadLayoutExampleData } from "@/lib/layoutExamples";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Layout Preview — Navigators Insights",
  robots: { index: false, follow: false },
};

export default async function LayoutGalleryPage() {
  const data = await loadLayoutExampleData();

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <LayoutSwitcher />
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        <p className="text-[10px] uppercase tracking-[0.3em] text-gold">Front door candidate</p>
        <h1 className="mt-2 font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          The Fusion
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted">
          The surviving layout: the printed masthead, drop-cap lead and numbered brief up top;
          below, every desk becomes a run of image-led tiles and the day ends on a picture wall.
          Renders the same live archive — {data.totals.stories} stories, {data.totals.desks} desks,
          today&apos;s briefing.
        </p>
        <Link
          href="/layouts/fusion"
          className="mt-6 inline-block border border-gold/40 px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.18em] text-gold transition hover:bg-gold/10"
        >
          Open The Fusion →
        </Link>
      </div>
    </main>
  );
}
