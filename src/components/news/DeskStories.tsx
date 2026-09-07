"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { LayoutSwitcher } from "@/components/news/LayoutSwitcher";
import { StoryBoard } from "@/components/news/StoryBoard";
import { useStoryLayout } from "@/components/news/useStoryLayout";
import { categoryColor } from "@/lib/categories";
import { categorySlug } from "@/lib/themes";
import type { StoryLayoutId } from "@/lib/prefs";
import type { NewsCategory, ReportEvent } from "@/lib/types";

export function DeskStories({
  groups,
  likes,
  empty,
  initialLayout = "edition",
}: {
  groups: { desk: NewsCategory; stories: ReportEvent[] }[];
  likes: Record<string, number>;
  empty?: ReactNode;
  initialLayout?: StoryLayoutId;
}) {
  const [layout, choose] = useStoryLayout(initialLayout);

  if (groups.length === 0) return <>{empty}</>;

  return (
    <div className="space-y-14">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Desks on this page" className="flex flex-wrap gap-1.5">
          {groups.map((group) => (
            <a
              key={group.desk}
              href={`#desk-${categorySlug(group.desk)}`}
              className="rounded-full border border-rule bg-surface px-3 py-1 text-[12px] font-medium text-ink-soft transition hover:border-gold/50 hover:text-ink"
            >
              <span
                className="mr-1.5 inline-block h-1.5 w-1.5 rounded-full"
                style={{ background: categoryColor(group.desk) }}
              />
              {group.desk}
              <span className="ml-1.5 text-[10px] text-muted tnum">{group.stories.length}</span>
            </a>
          ))}
        </nav>
        <LayoutSwitcher value={layout} onChange={choose} />
      </div>

      {groups.map((group) => (
        <section key={group.desk} id={`desk-${categorySlug(group.desk)}`} className="scroll-mt-24">
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif-display text-2xl font-semibold text-ink">
              <Link
                href={`/category/${categorySlug(group.desk)}`}
                className="hover:text-indigo"
                style={{ color: categoryColor(group.desk) }}
              >
                {group.desk}
              </Link>
            </h2>
            <span className="text-xs text-muted tnum">
              {group.stories.length} {group.stories.length === 1 ? "story" : "stories"}
            </span>
          </div>
          <StoryBoard
            events={group.stories.slice(0, 12)}
            likes={likes}
            layout={layout}
            quiet
          />
          {group.stories.length > 12 ? (
            <Link
              href={`/category/${categorySlug(group.desk)}`}
              className="mt-4 inline-block text-sm font-medium text-indigo underline decoration-gold decoration-2 underline-offset-2 hover:text-gold"
            >
              All {group.desk} stories →
            </Link>
          ) : null}
        </section>
      ))}
    </div>
  );
}
