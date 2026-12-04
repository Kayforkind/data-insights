"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IdeaCard } from "@/components/ideas/IdeaCard";
import { categoryColor } from "@/lib/categories";
import type { GeneratedIdea, NewsCategory } from "@/lib/types";

type SortKey = "conviction" | "newest" | "signal" | "novelty";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "conviction", label: "Top conviction" },
  { key: "newest", label: "Newest" },
  { key: "signal", label: "Strongest signal" },
  { key: "novelty", label: "Most novel" },
];

export function IdeaExplorer({
  ideas,
  total,
  categoryCounts,
}: {
  ideas: GeneratedIdea[];
  /** Every idea across the full hot + cold vault — `ideas` is only the first page. */
  total: number;
  /** Full-archive category counts so filter pills match `total`. */
  categoryCounts?: readonly [NewsCategory, number][];
}) {
  const router = useRouter();
  const [board, setBoard] = useState<GeneratedIdea[]>(ideas);
  const [filteredTotal, setFilteredTotal] = useState<number>(total);
  const [loadingMore, setLoadingMore] = useState(false);
  const [active, setActive] = useState<string>("All");
  const [sort, setSort] = useState<SortKey>("conviction");
  const [queryInput, setQueryInput] = useState<string>("");
  const [appliedQuery, setAppliedQuery] = useState<string>("");
  const [sparking, setSparking] = useState(false);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  async function fetchBoard(
    nextCat: string,
    nextSort: SortKey,
    nextQuery: string,
    nextOffset = 0,
    append = false,
  ) {
    setLoadingMore(true);
    setMessage(null);
    try {
      const sp = new URLSearchParams({
        limit: "24",
        offset: String(nextOffset),
        sort: nextSort,
      });
      if (nextCat !== "All") sp.set("category", nextCat);
      if (nextQuery.trim()) sp.set("q", nextQuery.trim());
      const res = await fetch(`/api/ideas?${sp.toString()}`, { cache: "no-store" });
      const data = (await res.json()) as { ideas?: GeneratedIdea[]; total?: number };
      const next = data.ideas ?? [];
      if (typeof data.total === "number") setFilteredTotal(data.total);
      if (append) {
        setBoard((prev) => {
          const seen = new Set(prev.map((i) => i.id));
          return [...prev, ...next.filter((i) => !seen.has(i.id))];
        });
        if (next.length === 0) setMessage("That is every matching idea in the vault.");
      } else {
        setBoard(next);
      }
    } catch {
      setMessage("Could not query the idea vault just now — showing loaded items.");
    } finally {
      setLoadingMore(false);
    }
  }

  async function selectCategory(nextCat: string) {
    if (nextCat === active) return;
    setActive(nextCat);
    if (nextCat === "All" && sort === "conviction" && !appliedQuery) {
      setBoard(ideas);
      setFilteredTotal(total);
      setMessage(null);
      return;
    }
    await fetchBoard(nextCat, sort, appliedQuery, 0, false);
  }

  async function selectSort(nextSort: SortKey) {
    if (nextSort === sort) return;
    setSort(nextSort);
    if (active === "All" && nextSort === "conviction" && !appliedQuery) {
      setBoard(ideas);
      setFilteredTotal(total);
      setMessage(null);
      return;
    }
    await fetchBoard(active, nextSort, appliedQuery, 0, false);
  }

  async function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = queryInput.trim();
    setAppliedQuery(cleaned);
    if (active === "All" && sort === "conviction" && !cleaned) {
      setBoard(ideas);
      setFilteredTotal(total);
      setMessage(null);
      return;
    }
    await fetchBoard(active, sort, cleaned, 0, false);
  }

  async function clearSearch() {
    setQueryInput("");
    setAppliedQuery("");
    if (active === "All" && sort === "conviction") {
      setBoard(ideas);
      setFilteredTotal(total);
      setMessage(null);
      return;
    }
    await fetchBoard(active, sort, "", 0, false);
  }

  async function loadMore() {
    if (loadingMore) return;
    await fetchBoard(active, sort, appliedQuery, board.length, true);
  }

  const categories = useMemo(() => {
    if (categoryCounts && categoryCounts.length > 0) return categoryCounts;
    const counts = new Map<NewsCategory, number>();
    for (const idea of board) {
      for (const c of new Set(idea.categories ?? [])) {
        if (c && c !== "Top News") counts.set(c, (counts.get(c) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [board, categoryCounts]);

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
          : data.error ?? "Nothing new to spark right now — new stories land every cycle.",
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
      {/* Search + Sort + Spark bar */}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <form onSubmit={(e) => void submitSearch(e)} className="flex flex-1 items-center gap-2">
          <input
            type="search"
            value={queryInput}
            onChange={(e) => setQueryInput(e.target.value)}
            placeholder={`Search all ${total.toLocaleString("en-US")} blueprints (problem, buyer, industry, topic)…`}
            aria-label="Search all opportunity blueprints"
            className="w-full max-w-xl rounded-sm border border-rule bg-surface px-3.5 py-2 text-[13px] text-ink placeholder:text-muted focus:border-gold focus:outline-none"
          />
          <button
            type="submit"
            disabled={loadingMore}
            className="rounded-sm border border-rule bg-navy px-3.5 py-2 text-[12px] font-semibold text-white transition hover:bg-indigo disabled:opacity-60"
          >
            Search
          </button>
          {appliedQuery ? (
            <button
              type="button"
              onClick={() => void clearSearch()}
              className="rounded-sm border border-rule bg-surface px-3 py-2 text-[12px] font-medium text-ink-soft transition hover:border-gold hover:text-ink"
            >
              Clear
            </button>
          ) : null}
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex overflow-hidden rounded-sm border border-rule">
            {SORTS.map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => void selectSort(s.key)}
                className={`whitespace-nowrap px-2.5 py-1.5 text-[11px] font-medium transition sm:px-3 sm:text-[11.5px] ${
                  sort === s.key ? "bg-navy text-white" : "bg-surface text-ink-soft hover:text-gold"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
          <button
            type="button"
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

      {/* Category Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-rule pb-3.5">
        <button
          type="button"
          onClick={() => void selectCategory("All")}
          className={`rounded-full px-3 py-1.5 text-[12px] font-medium transition ${
            active === "All"
              ? "bg-navy text-white"
              : "border border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold"
          }`}
        >
          All <span className="tnum opacity-70">{total.toLocaleString("en-US")}</span>
        </button>
        {categories.map(([cat, count]) => (
          <button
            key={cat}
            type="button"
            onClick={() => void selectCategory(cat)}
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
            />
            {cat} <span className="tnum opacity-70">{count.toLocaleString("en-US")}</span>
          </button>
        ))}
      </div>

      {message ? (
        <p className="mt-3 rounded-sm border border-gold/40 bg-gold/10 px-3 py-2 text-[12.5px] text-ink">
          {message}
        </p>
      ) : null}

      {/* Grid */}
      {board.length > 0 ? (
        <div className={`mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 ${loadingMore && board.length <= 24 ? "opacity-75" : ""}`}>
          {board.map((idea) => (
            <IdeaCard key={idea.id} idea={idea} />
          ))}
        </div>
      ) : (
        <div className="mt-6 rounded-md border border-dashed border-rule bg-surface p-12 text-center">
          <span aria-hidden className="text-4xl">💡</span>
          <p className="mt-3 font-serif-display text-2xl text-ink">
            {appliedQuery ? `No ideas matched “${appliedQuery}”.` : "No ideas here yet."}
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            {appliedQuery
              ? "Try a broader industry keyword or clear your search filter to explore all blueprints."
              : "Press ⚡ Spark ideas — the engine reads the highest-signal assessments and distills problem-first ideas automatically."}
          </p>
        </div>
      )}

      {board.length > 0 && board.length < filteredTotal ? (
        <div className="mt-8 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={loadMore}
            disabled={loadingMore}
            className="rounded-sm border border-rule bg-surface px-5 py-2.5 text-[13px] font-semibold text-ink transition hover:border-gold hover:text-gold disabled:opacity-60"
          >
            {loadingMore
              ? "Loading…"
              : `Load more ideas (${(filteredTotal - board.length).toLocaleString("en-US")} remaining)`}
          </button>
          <p className="text-[11.5px] text-muted">
            Showing {board.length.toLocaleString("en-US")} of {filteredTotal.toLocaleString("en-US")}
            {active === "All" ? "" : ` in ${active}`}
            {appliedQuery ? ` matching “${appliedQuery}”` : ""}
          </p>
        </div>
      ) : null}
    </section>
  );
}
