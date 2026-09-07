"use client";

import type { ReactNode } from "react";
import { LayoutSwitcher } from "@/components/news/LayoutSwitcher";
import { StoryBoard } from "@/components/news/StoryBoard";
import { useStoryLayout } from "@/components/news/useStoryLayout";
import type { ReportEvent } from "@/lib/types";
import type { StoryLayoutId } from "@/lib/prefs";

export function LaidOutStories({
  events,
  likes,
  quiet = false,
  heading,
  empty,
  initialLayout = "edition",
}: {
  events: ReportEvent[];
  likes: Record<string, number>;
  quiet?: boolean;
  heading?: ReactNode;
  empty?: ReactNode;
  initialLayout?: StoryLayoutId;
}) {
  const [layout, choose] = useStoryLayout(initialLayout);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        {heading ?? <span className="sr-only">Stories</span>}
        {events.length > 0 ? <LayoutSwitcher value={layout} onChange={choose} /> : null}
      </div>
      {events.length === 0 ? empty : <StoryBoard events={events} likes={likes} layout={layout} quiet={quiet} />}
    </div>
  );
}
