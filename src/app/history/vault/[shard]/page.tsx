import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { primaryCategory } from "@/lib/categories";
import { archiveStats, readVaultShard } from "@/lib/storyArchive";
import { SOURCES } from "@/lib/types";

export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ shard: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { shard } = await params;
  return {
    title: `Story Vault ${shard} — Navigators Insights`,
    description: `Permanently preserved tech intelligence stories archived in vault shard ${shard}.`,
    alternates: { canonical: `/history/vault/${shard}` },
  };
}

export default async function VaultShardPage({ params }: Props) {
  const { shard } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(shard)) {
    notFound();
  }

  const [stories, stats] = await Promise.all([readVaultShard(shard), archiveStats()]);
  if (stories.length === 0) {
    notFound();
  }

  const meta = stats.shards.find((s) => s.shard === shard);

  return (
    <main className="min-h-screen bg-background">
      <SiteNav />
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
          <div className="text-[11px] uppercase tracking-[0.24em] text-gold">
            Permanent Story Vault · Shard {shard}
          </div>
          <h1 className="mt-2 font-serif-display text-3xl font-semibold text-ink sm:text-4xl">
            Preserved Archive ({stories.length.toLocaleString("en-US")} stories)
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Zero-roll-off storage shard covering{" "}
            {meta ? `${new Date(meta.oldestAt).toISOString().slice(0, 10)} through ${new Date(meta.newestAt).toISOString().slice(0, 10)}` : shard}.
            Every permalink stays permanently live and indexed.
          </p>
          <div className="mt-4 flex flex-wrap gap-4 text-xs">
            <Link href="/history" className="text-indigo underline decoration-gold underline-offset-4">
              ← Back to Signal Archive
            </Link>
            <Link href="/search" className="text-indigo underline decoration-gold underline-offset-4">
              Search all {stats.totalCount.toLocaleString("en-US")} stories →
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-5 py-8 sm:px-8">
        <div className="divide-y divide-rule border border-rule bg-surface">
          {stories.map((story) => {
            const sourceLabel = SOURCES[story.source]?.label ?? story.source;
            const desk = primaryCategory(story.categories);
            const dateStr = new Date(story.publishedAt).toISOString().slice(0, 10);
            return (
              <article key={story.id} className="p-4 transition hover:bg-surface-2/40 sm:p-5">
                <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.14em] text-muted">
                  <span className="font-semibold text-gold">{sourceLabel}</span>
                  <span>·</span>
                  <span>{desk}</span>
                  <span>·</span>
                  <time className="tnum" dateTime={dateStr}>{dateStr}</time>
                </div>
                <h2 className="mt-1.5 font-serif-display text-lg font-medium text-ink">
                  <Link href={`/story/${story.id}`} className="hover:text-indigo hover:underline">
                    {story.title}
                  </Link>
                </h2>
                <p className="mt-1.5 line-clamp-2 text-sm text-muted">
                  {story.enrichment?.summary || story.summary}
                </p>
              </article>
            );
          })}
        </div>
      </section>
    </main>
  );
}
