"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { deleteSavedSearch, readSavedSearches, saveSearch } from "@/lib/prefs";
import { SOURCES } from "@/lib/types";
import type { NewsCategory, Topic } from "@/lib/types";
import { PostedDate } from "@/components/PostedDate";

interface SearchResponse {
  ok: boolean;
  total: number;
  results: {
    id: string;
    title: string;
    url: string;
    permalink: string;
    source: keyof typeof SOURCES;
    publishedAt: number;
    dek: string;
    categories: NewsCategory[];
    topics: Topic[];
    score: number;
    matchedIn: string[];
  }[];
}

export interface RecentSearchStory {
  id: string;
  title: string;
  source: keyof typeof SOURCES;
  publishedAt: number;
  category: string;
  dek: string;
}

const QUICK_CHIPS = [
  "Post-Quantum",
  "Open Source AI",
  "Rust",
  "Robotics",
  "Cybersecurity",
  "Biotech",
];

/**
 * Live archive search: debounced calls to /api/search with optional
 * category/topic filters, plus per-browser saved searches (localStorage).
 */
export function SearchClient({
  recentStories = [],
  initialQuery = "",
}: {
  recentStories?: RecentSearchStory[];
  initialQuery?: string;
}) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState("");
  const [topic, setTopic] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState<{ query: string; savedAt: number }[]>([]);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    // localStorage is an external store — hydrate once after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSaved(readSavedSearches());
  }, []);

  const run = useCallback(async (q: string, cat: string, top: string) => {
    if (!q.trim()) {
      setData(null);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({ q });
      if (cat) params.set("category", cat);
      if (top) params.set("topic", top);
      const res = await fetch(`/api/search?${params.toString()}`);
      setData((await res.json()) as SearchResponse);
    } catch {
      setData(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => void run(query, category, topic), 250);
    return () => {
      if (debounce.current) clearTimeout(debounce.current);
    };
  }, [query, category, topic, run]);

  const hasQuery = query.trim().length > 0;
  const isSaved = saved.some((s) => s.query === query.trim());

  return (
    <div>
      {/* Search bar */}
      <form
        className="paper-card p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void run(query, category, topic);
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={"Search every archived story — try \u201cransomware hospital\u201d, \u201cNVDA\u201d, \u201cfusion\u201d\u2026"}
            aria-label="Search stories"
            className="min-w-0 flex-1 rounded-sm border border-rule bg-background px-4 py-3 text-[15px] text-ink outline-none transition placeholder:text-muted/70 focus:border-gold"
          />
          <button
            type="submit"
            disabled={loading}
            className="shrink-0 rounded-sm bg-gold px-5 py-3 text-sm font-semibold text-navy transition hover:bg-gold-soft disabled:opacity-60"
          >
            {loading ? "Searching…" : "Search"}
          </button>
          {hasQuery ? (
            <button
              type="button"
              onClick={() => {
                if (isSaved) {
                  deleteSavedSearch(query.trim());
                  setSaved(readSavedSearches());
                } else {
                  saveSearch(query);
                  setSaved(readSavedSearches());
                }
              }}
              className={`shrink-0 rounded-sm border px-4 py-3 text-sm font-semibold transition ${
                isSaved
                  ? "border-gold bg-gold/10 text-gold"
                  : "border-rule bg-surface text-ink-soft hover:border-gold hover:text-gold"
              }`}
              title="Saved searches are remembered in this browser"
            >
              {isSaved ? "★ Saved" : "☆ Save"}
            </button>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted">Filters</span>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="rounded-sm border border-rule bg-surface px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="">All categories</option>
            <option value="Gaming">Gaming</option>
            <option value="Cybersecurity">Cybersecurity</option>
            <option value="AI">AI</option>
            <option value="Startups & Products">Startups & Products</option>
            <option value="Software & Dev">Software & Dev</option>
            <option value="Space">Space</option>
            <option value="Biotech & Health">Biotech & Health</option>
            <option value="Climate & Energy">Climate & Energy</option>
            <option value="Politics">Politics</option>
            <option value="Research">Research</option>
          </select>
          <select
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            aria-label="Filter by topic"
            className="rounded-sm border border-rule bg-surface px-2.5 py-1.5 text-xs text-ink"
          >
            <option value="">All topics</option>
            <option>Artificial Intelligence</option>
            <option>Cybersecurity</option>
            <option>Robotics</option>
            <option>Open Source</option>
            <option>Developer Tools</option>
            <option>Hardware & Chips</option>
            <option>Startups & Funding</option>
            <option>Space Tech</option>
            <option>Biotech & Health</option>
            <option>Climate Tech</option>
            <option>Quantum Computing</option>
            <option>Web3 & Crypto</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-rule/60 pt-3">
          <span className="mr-1 text-[10px] uppercase tracking-[0.16em] text-muted">Try</span>
          {QUICK_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => {
                setQuery(chip);
                void run(chip, category, topic);
              }}
              className="rounded-full border border-rule bg-surface px-2.5 py-1 text-[11px] text-ink-soft transition hover:border-gold hover:text-gold"
            >
              {chip}
            </button>
          ))}
        </div>
      </form>

      {/* Saved searches */}
      {saved.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[10px] uppercase tracking-[0.16em] text-muted">Saved</span>
          {saved.map((s) => (
            <button
              key={s.query}
              type="button"
              onClick={() => setQuery(s.query)}
              className="group inline-flex items-center gap-1.5 rounded-full border border-rule bg-surface px-3 py-1.5 text-xs text-ink-soft transition hover:border-gold hover:text-gold"
            >
              ★ {s.query}
              <span
                role="button"
                tabIndex={0}
                aria-label={`Delete saved search ${s.query}`}
                onClick={(e) => {
                  e.stopPropagation();
                  deleteSavedSearch(s.query);
                  setSaved(readSavedSearches());
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    deleteSavedSearch(s.query);
                    setSaved(readSavedSearches());
                  }
                }}
                className="ml-1 hidden text-muted hover:text-red-600 group-hover:inline"
              >
                ×
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {/* Results */}
      {data ? (
        <div className="mt-6">
          <p className="text-xs text-muted" aria-live="polite">
            {data.total} {data.total === 1 ? "match" : "matches"} for “{query.trim()}”
          </p>
          <div className="mt-3 space-y-3">
            {data.results.map((r) => {
              const desk = r.categories[0];
              return (
                <article key={r.id} className="paper-card paper-card-hover flex items-start justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-[11px] uppercase tracking-[0.14em]">
                      {desk ? (
                        <>
                          <span className="h-1.5 w-1.5 rounded-full bg-gold" />
                          <span className="text-gold">{desk}</span>
                        </>
                      ) : null}
                      <PostedDate at={r.publishedAt} className="text-muted normal-case tracking-normal" />
                    </div>
                    <h3 className="mt-1 font-serif-display text-lg font-semibold leading-snug text-ink">
                      <Link href={r.permalink} className="hover:text-indigo">
                        {r.title}
                      </Link>
                    </h3>
                    <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-ink-soft">{r.dek}</p>
                    {r.matchedIn.length > 0 ? (
                      <p className="mt-1.5 text-[11px] text-muted">
                        matched in {r.matchedIn.slice(0, 3).join(", ")}
                      </p>
                    ) : null}
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="rounded-sm border border-rule bg-surface px-2 py-1 text-[11px] font-semibold tnum text-ink-soft" title="Relevance score">
                      {r.score}
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
          {data.results.length === 0 ? (
            <div className="mt-4 border border-dashed border-rule bg-surface p-8 text-center">
              <p className="font-serif-display text-lg text-ink">No matches.</p>
              <p className="mt-1 text-sm text-muted">
                Try fewer or different words — the search matches every term somewhere in the story.
              </p>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-8">
          {recentStories.length > 0 ? (
            <>
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
                  Recent signals in the archive
                </h2>
                <span className="text-xs text-muted">Pick a quick chip above or type any term</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {recentStories.map((s) => (
                  <article key={s.id} className="paper-card paper-card-hover p-4">
                    <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.14em]">
                      <span className="font-semibold text-gold">{s.category}</span>
                      <PostedDate at={s.publishedAt} className="text-muted normal-case tracking-normal" />
                    </div>
                    <h3 className="mt-1.5 font-serif-display text-base font-semibold leading-snug text-ink">
                      <Link href={`/story/${s.id}`} className="hover:text-indigo">
                        {s.title}
                      </Link>
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-ink-soft">{s.dek}</p>
                    <div className="mt-2 text-[11px] text-muted">
                      {SOURCES[s.source]?.label ?? s.source}
                    </div>
                  </article>
                ))}
              </div>
            </>
          ) : (
            <div className="border border-dashed border-rule bg-surface p-10 text-center">
              <p className="font-serif-display text-xl text-ink">Search the whole archive.</p>
              <p className="mx-auto mt-2 max-w-lg text-sm text-muted">
                Every story ever pulled stays in the archive. Titles, classifications, assessments,
                entities and topics are all searchable — every term you type must match somewhere.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
