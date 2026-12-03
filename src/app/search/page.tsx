import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { SearchClient } from "@/components/search/SearchClient";

export const metadata: Metadata = {
  title: "Search the archive — Navigators Insights",
  description: "Full-text search over every archived live story, assessment, entity and topic.",
  alternates: { canonical: "/search" },
  // A search results page is not a destination: indexing it fills an index with
  // query fragments.
  robots: { index: false, follow: true },
};

export default function SearchPage() {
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
          Weighted full-text search over the append-only archive — titles count most, then topics,
          sections and assessment entities. Nothing is deleted, so old stories stay findable.
        </p>
        <div className="mt-6">
          <SearchClient />
        </div>
      </div>
    </main>
  );
}
