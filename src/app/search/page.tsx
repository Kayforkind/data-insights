import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { SearchClient } from "@/components/search/SearchClient";
import { archiveCount, readArchiveStories } from "@/lib/storyArchive";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Search the archive — Navigators Insights",
  description: "Full-text search over every archived live story, assessment, entity and topic.",
  alternates: { canonical: "/search" },
  // A search results page is not a destination: indexing it fills an index with
  // query fragments.
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const sp = await searchParams;
  const initialQuery = typeof sp.q === "string" ? sp.q.trim() : "";
  const [allStories, totalArchived] = await Promise.all([
    readArchiveStories(),
    archiveCount(),
  ]);
  const recentStories = allStories
    .slice()
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, 6)
    .map((s) => ({
      id: s.id,
      title: s.title,
      source: s.source,
      publishedAt: s.publishedAt,
      category: s.categories?.[0] ?? s.topics?.[0] ?? "Signal",
      dek: s.enrichment?.summary ?? s.summary,
    }));

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <div className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
          <span className="h-px w-8 bg-gold" />
          Archive search
        </div>
        <h1 className="mt-3 font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
          Find anything the engine has seen
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">
          Weighted full-text search over {totalArchived.toLocaleString("en-US")} permanently archived stories — titles count most, then topics,
          sections and assessment entities. Older stories spill into permanent cold shards instead of rolling off, so every signal stays findable.
        </p>
        <div className="mt-6">
          <SearchClient recentStories={recentStories} initialQuery={initialQuery} />
        </div>
      </div>
    </main>
  );
}
