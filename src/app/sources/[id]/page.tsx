import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SOURCES } from "@/lib/types";
import type { SourceId } from "@/lib/types";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { DeskStories } from "@/components/news/DeskStories";
import { readArchiveStories } from "@/lib/storyArchive";
import { readLikes } from "@/lib/likes";
import { groupByPrimaryDesk, leadDesk, storiesFiledFrom } from "@/lib/archiveQuery";
import { categoryColor } from "@/lib/categories";
import { layoutFromSearchParam } from "@/lib/prefs";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function generateStaticParams() {
  return Object.keys(SOURCES).map((id) => ({ id }));
}

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ layout?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  if (!(id in SOURCES)) return { title: "Desk not found — Navigators Insights" };
  const stories = storiesFiledFrom(await readArchiveStories(), id as SourceId);
  const lead = leadDesk(groupByPrimaryDesk(stories));
  return {
    title: lead ? `${lead} — Navigators Insights` : "Our desks — Navigators Insights",
    description: `Everything we have archived from this source, with the desk it lands on and how often it is read.`,
    alternates: { canonical: `/sources/${id}` },
  };
}

/**
 * Intake URL kept for old links. This is not an aggregator front page for
 * Hacker News / Verge / etc. We load assessed stories from the archive and
 * file them onto our desks (topics). Each story id appears once.
 */
export default async function SourceDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  if (!(id in SOURCES)) notFound();
  const sourceId = id as SourceId;
  const initialLayout = layoutFromSearchParam((await searchParams).layout);

  const [allStories, likes] = await Promise.all([readArchiveStories(), readLikes()]);
  const stories = storiesFiledFrom(allStories, sourceId);
  const desks = groupByPrimaryDesk(stories);
  const lead = leadDesk(desks);

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="hero-grid border-b border-white/10 text-white">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.2em] text-white/60">
            <span className="inline-block h-3 w-3 rounded-full" style={{ background: lead ? categoryColor(lead) : "#c99b45" }} />
            Our desks
          </div>
          <h1 className="mt-4 font-serif-display text-3xl font-semibold text-white md:text-4xl">
            {lead ?? "Assessed stories"}
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-white/70">
            Stories we assessed and filed here. We don&apos;t reprint another site&apos;s front
            page — each piece is stored once in our archive and shown on its desk.
          </p>
          <p className="mt-4 text-sm text-white/55">
            {stories.length} {stories.length === 1 ? "story" : "stories"} · {desks.length}{" "}
            {desks.length === 1 ? "desk" : "desks"} · switch Edition, Gallery, or Digest below
          </p>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
        <DeskStories
          groups={desks}
          likes={likes}
          initialLayout={initialLayout}
          empty={
            <p className="text-[15px] leading-7 text-ink-soft">
              Nothing from this intake is in the archive yet.{" "}
              <Link href="/" className="text-indigo underline decoration-gold decoration-2 underline-offset-2">
                Open the river
              </Link>{" "}
              for stories we&apos;ve already assessed.
            </p>
          }
        />

        <div className="mt-10">
          <Link
            href="/#desks"
            className="text-sm font-medium text-indigo underline decoration-gold decoration-2 underline-offset-2 hover:text-gold"
          >
            ← All desks
          </Link>
        </div>
      </div>
    </main>
  );
}
