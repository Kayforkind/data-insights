"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IdeaCard } from "@/components/ideas/IdeaCard";
import { categoryColor } from "@/lib/categories";
import type { GeneratedIdea, NewsCategory } from "@/lib/types";

type SortKey = "newest" | "novelty" | "signal";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "newest", label: "Newest" },
  { key: "novelty", label: "Most novel" },
  { key: "signal", label: "Strongest signal" },
];

export function IdeaExplorer({
  ideas,
  total,
}: {
  ideas: GeneratedIdea[];
  /** Every idea in the archive — `ideas` is only the first page. */
  total: number;
}) {
  const router = useRouter();
  const [board, setBoard] = useState<GeneratedIdea[]>(ideas);
  const [loadingMore, setLoadingMore] = useState(false);
  const [active, setActive] = useState<string>("All");
  const [sort, setSort] = useState<SortKey>("newest");
  const [sparking, setSparking] = useState(false);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  /**
   * The board used to server-render every idea the archive held — 13.5 MB of
   * HTML on the real data set, for a page most people read the top of. It now
   * ships one page and fetches the next on request; the filter counts come from
   * the same page, and the header says exactly how many are not loaded yet.
   */
  async function loadMore() {
    if (loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await fetch(`/api/ideas?offset=${board.length}&limit=24`, { cache: "no-store" });
      const data = (await res.json()) as { ideas?: GeneratedIdea[] };
      const next = data.ideas ?? [];
      setBoard((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        return [...prev, ...next.filter((i) => !seen.has(i.id))];
      });
      if (next.length === 0) setMessage("That is every idea in the archive.");
    } catch {
      setMessage("Could not load more ideas — try again.");
    } finally {
      setLoadingMore(false);
    }
  }

  const categories = useMemo(() => {
    const counts = new Map<NewsCategory, number>();
    for (const idea of board) {
      const c = idea.categories[0];
      if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [board]);

  const visible = useMemo(() => {
    const filtered = active === "All" ? board : board.filter((i) => i.categories[0] === active);
    const sorted = [...filtered];
    if (sort === "novelty") sorted.sort((a, b) => b.novelty - a.novelty);
    else if (sort === "signal") sorted.sort((a, b) => b.marketSignal - a.marketSignal);
    else sorted.sort((a, b) => b.generatedAt - a.generatedAt);
    return sorted;
  }, [board, active, sort]);

  async function spark() {
    if (sparking) return;
    setSparking(true);
    setMessage(null);
    try {
      const res = await fetch("/api/ideas/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ limit: 3 }),
      });
      const data = (await res.json()) as { generated?: number; error?: string };
      setMessage(
        data.generated
          ? `⚡ ${data.generated} new idea${data.generated === 1 ? "" : "s"} sparked`
          : data.error ?? "Nothing new to spark right now — new stories land every 5 minutes.",
      );
      startTransition(() => router.refresh());
    } catch {
      setMessage("Spark failed — try again in a moment.");
    } finally {
      setSparking(false);
    }
  }

  return (
    <section id="ideas" className="scroll-mt-24">
      {/* Controls */}
      <div className="flex flex-col gap-3 border-b border-rule pb-3 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setActive("All")}
            className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
              active === "All"
                ? "bg-navy text-white"
                : "border border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold"
            }`}
          >
            All <span className="tnum opacity-70">{total}</span>
          </button>
          {categories.map(([cat, count]) => (
            <button
              key={cat}
              onClick={() => setActive(cat)}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
                active === cat
                  ? "text-white"
                  : "border border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold"
              }`}
              style={active === cat ? { background: categoryColor(cat) } : undefined}
            >
              <span
                aria-hidden
                className="h-1.5 w-1.5 rounded-full"
                style={{ background: active === cat ? "#fff" : categoryColor(cat) }}
              >
              </span>
              {cat} <span className="tnum opacity-70">{count}</span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-sm border border-rule">
            {SORTS.map((s) => (
              <button
                key={s.key}
                onClick={() => setSort(s.key)}
                className={`whitespace-nowrap px-2.5 py-1.5 text-[11px] font-medium transition sm:px-3 sm:text-[11.5px] ${
                  sort === s.key ? "bg-navy text-white" : "bg-surface text-ink-soft hover:text-gold"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button
            onClick={spark}
            disabled={sparking || pending}
            className="gold-gradient inline-flex items-center gap-2 rounded-sm px-4 py-2 text-[12.5px] font-semibold text-navy-deep transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-60"
          >
            {sparking || pending ? (
              <>
                <span className="h-3 w-3 animate-spin rounded-full border-2 border-navy-deep/40 border-t-navy-deep" />
                Sparking…
              </>
            ) : (
              <>⚡ Spark ideas</>
            )}
          </button>
        </div>
      </div>

      {message ? (
        <p className="mt-3 rounded-sm border border-gold/40 bg-gold/10 px-3 py-2 text-[12.5px] text-ink">
          {message}
        </p>
      ) : null}

      {/* Grid */}
      {visible.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((idea) => (
            <IdeaCard key={idea.id} idea={idea} />
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-md border border-dashed border-rule bg-surface p-12 text-center">
          <span aria-hidden className="text-4xl">💡</span>
          <p className="mt-3 font-serif-display text-2xl text-ink">No ideas here yet.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Press <strong>⚡ Spark ideas</strong> — the engine reads the highest-signal assessments
            and distills problem-first ideas. It also does this on its own every 5 minutes.
          </p>
        </div>
      )}

      {board.length > 0 && board.length < total ? (
        <div className="mt-8 flex flex-col items-center gap-2">
          <button
            onClick={loadMore}
            disabled={loadingMore}
            className="rounded-sm border border-rule bg-surface px-5 py-2.5 text-[13px] font-semibold text-ink transition hover:border-gold hover:text-gold disabled:opacity-60"
          >
            {loadingMore ? "Loading…" : `Load more ideas (${total - board.length} not shown)`}
          </button>
          <p className="text-[11.5px] text-muted">
            Showing {board.length} of {total} — filters and sorting apply to the ideas loaded so far.
          </p>
        </div>
      ) : null}
    </section>
  );
}
