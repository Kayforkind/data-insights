"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LayoutSwitcher } from "@/components/news/LayoutSwitcher";
import { StoryBoard } from "@/components/news/StoryBoard";
import { useStoryLayout } from "@/components/news/useStoryLayout";
import { NEWS_CATEGORIES, topNews } from "@/lib/categories";
import { themeFor, themeGradient, categorySlug } from "@/lib/themes";
import { readFollowedCategories, type StoryLayoutId } from "@/lib/prefs";
import type { NewsCategory } from "@/lib/types";
import { eventFromPortalCard, type PortalCardData } from "@/lib/rights";

/** The river's tabs: the personal "Following" view + every news section. */
type Tab = NewsCategory | "Following";

/**
 * Category-filtered news river. "Top News" (the default tab) shows only the
 * highest-signal stories ranked by engagement with recency decay; every other
 * tab filters the archive down to its section (photo-first, then newest).
 * "Following" merges every section the reader follows (localStorage).
 */
export function CategoryRiver({
  stories,
  likes = {},
  initialLayout = "edition",
}: {
  stories: PortalCardData[];
  likes?: Record<string, number>;
  initialLayout?: StoryLayoutId;
}) {
  const [active, setActive] = useState<Tab>("Top News");
  const [followed, setFollowed] = useState<NewsCategory[]>([]);
  const [layout, chooseLayout] = useStoryLayout(initialLayout);

  useEffect(() => {
    // localStorage is an external store — hydrate after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFollowed(readFollowedCategories());
  }, []);

  const counts = useMemo(() => {
    const m = new Map<NewsCategory, number>();
    for (const s of stories) {
      for (const c of s.categories ?? (["Other"] as NewsCategory[])) {
        m.set(c, (m.get(c) ?? 0) + 1);
      }
    }
    return m;
  }, [stories]);

  const visible = useMemo(() => {
    if (active === "Top News") return topNews(stories, 10);
    const byNewest = (a: PortalCardData, b: PortalCardData) => b.publishedAt - a.publishedAt;
    const inCat =
      active === "Following"
        ? stories.filter((s) => (s.categories ?? []).some((c) => followed.includes(c)))
        : stories.filter((s) => (s.categories ?? ["Other"]).includes(active));
    const withPhoto = inCat.filter((s) => s.imageUrl).sort(byNewest);
    const without = inCat.filter((s) => !s.imageUrl).sort(byNewest);
    return [...withPhoto, ...without];
  }, [active, stories, followed]);

  const events = useMemo(() => visible.map(eventFromPortalCard), [visible]);
  const onSingleDesk = active !== "Top News" && active !== "Following";

  return (
    <section id="river" className="mx-auto max-w-7xl scroll-mt-20 px-5 pb-10 sm:px-8">
      {/* Category tabs — stick under the nav while browsing the river */}
      <nav
        aria-label="News categories"
        className="sticky top-16 z-30 -mx-5 border-b border-rule/70 bg-background/95 px-5 py-3 backdrop-blur sm:-mx-8 sm:px-8"
      >
      <div className="-mx-1 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {(["Following", ...NEWS_CATEGORIES.map((c) => c.id)] as Tab[]).map((tab) => {
          const isActive = tab === active;
          // Top News is a computed view, not an assignment — show how many
          // stories the ranking surfaces rather than an archive count.
          const n = tab === "Top News"
            ? Math.min(10, stories.length)
            : tab === "Following"
              ? stories.filter((s) => (s.categories ?? []).some((c) => followed.includes(c))).length
              : counts.get(tab as NewsCategory) ?? 0;
          const color =
            tab === "Following" ? "#b45309" : NEWS_CATEGORIES.find((c) => c.id === tab)?.color ?? "#666";
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActive(tab)}
              aria-pressed={isActive}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-[13px] font-medium transition ${
                isActive ? "text-white shadow-md" : "bg-surface hover:shadow-sm"
              }`}
              style={
                isActive
                  ? { background: color, borderColor: color }
                  : { color, borderColor: `${color}55` }
              }
            >
              {tab === "Top News" ? "★ " : ""}
              {tab === "Following" ? "⏵ Following" : tab}
              <span className={`tnum text-[10px] ${isActive ? "text-white/75" : "opacity-60"}`}>
                {n}
              </span>
            </button>
          );
        })}
      </div>
      </nav>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted" aria-live="polite">
          {visible.length} {visible.length === 1 ? "story" : "stories"}
          {active === "Top News"
            ? " · the highest-signal stories across every category"
            : active === "Following"
              ? " · from the sections you follow"
              : ` · filed under ${active}`}
        </p>
        {events.length > 0 && !(active === "Following" && followed.length === 0) ? (
          <LayoutSwitcher value={layout} onChange={chooseLayout} />
        ) : null}
      </div>

      {/* Active category theme band — each section gets its own identity */}
      {active !== "Top News" && active !== "Following" ? (
        <Link
          href={`/category/${categorySlug(active as NewsCategory)}`}
          className="group mt-3 flex items-center justify-between gap-3 rounded-md p-3.5 text-white shadow-md transition hover:-translate-y-0.5"
          style={{ background: themeGradient(active as NewsCategory) }}
        >
          <span className="flex min-w-0 items-center gap-3">
            <span aria-hidden className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-white/25 bg-black/25 text-lg">
              {themeFor(active).icon}
            </span>
            <span className="min-w-0">
              <span className="block truncate font-serif-display text-base font-semibold">{active}</span>
              <span className="block truncate text-[11.5px] text-white/80">{themeFor(active).tagline}</span>
            </span>
          </span>
          <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.14em] text-white/85 transition group-hover:translate-x-0.5">
            Open page →
          </span>
        </Link>
      ) : null}

      {active === "Following" && followed.length === 0 ? (
        <div className="mt-4 border border-dashed border-rule bg-surface p-8 text-center">
          <p className="font-serif-display text-xl text-ink">Follow a few sections.</p>
          <p className="mx-auto mt-2 max-w-md text-sm text-muted">
            Open any section page and press <strong className="text-gold">Follow</strong> — the
            best of those sections then merge into this tab. Nothing is sent to a server; it is
            remembered in this browser.
          </p>
        </div>
      ) : events.length > 0 ? (
        <div className="mt-4">
          <StoryBoard events={events} likes={likes} layout={layout} quiet={onSingleDesk} />
        </div>
      ) : (
        <div className="mt-6 border border-dashed border-rule bg-surface p-10 text-center">
          <p className="font-serif-display text-xl text-ink">Nothing here yet.</p>
          <p className="mt-2 text-sm text-muted">
            No stories filed under {active} so far — press Refresh to pull the live feeds.
          </p>
        </div>
      )}
    </section>
  );
}
