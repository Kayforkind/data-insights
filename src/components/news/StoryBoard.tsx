"use client";

import { PortalCard } from "@/components/portal/PortalCard";
import type { ReportEvent } from "@/lib/types";
import type { StoryLayoutId } from "@/lib/prefs";

export function StoryBoard({
  events,
  likes,
  layout,
  quiet = false,
}: {
  events: ReportEvent[];
  likes: Record<string, number>;
  layout: StoryLayoutId;
  quiet?: boolean;
}) {
  if (events.length === 0) return null;

  switch (layout) {
    case "edition":
      return <EditionBoard events={events} likes={likes} quiet={quiet} />;
    case "gallery":
      return <GalleryBoard events={events} likes={likes} quiet={quiet} />;
    case "digest":
      return <DigestBoard events={events} likes={likes} quiet={quiet} />;
    default: {
      const _exhaustive: never = layout;
      throw new Error(`unhandled story layout: ${_exhaustive}`);
    }
  }
}

function likeOf(likes: Record<string, number>, id: string): number {
  return likes[id] ?? 0;
}

function EditionBoard({
  events,
  likes,
  quiet,
}: {
  events: ReportEvent[];
  likes: Record<string, number>;
  quiet: boolean;
}) {
  const [lead, ...rest] = events;
  const rail = rest.slice(0, 5);
  const more = rest.slice(5);

  return (
    <div>
      <div className="grid grid-cols-1 overflow-hidden rounded-md border border-rule bg-surface shadow-md lg:grid-cols-[minmax(0,1.7fr)_minmax(280px,1fr)]">
        <PortalCard event={lead} variant="hero" likeCount={likeOf(likes, lead.id)} quiet={quiet} />
        {rail.length > 0 ? (
          <div className="border-t border-rule px-4 py-1 lg:border-l lg:border-t-0">
            {rail.map((event) => (
              <PortalCard
                key={event.id}
                event={event}
                variant="row"
                likeCount={likeOf(likes, event.id)}
                quiet={quiet}
              />
            ))}
          </div>
        ) : null}
      </div>
      {more.length > 0 ? (
        <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {more.map((event) => (
            <PortalCard
              key={event.id}
              event={event}
              variant="tile"
              likeCount={likeOf(likes, event.id)}
              quiet={quiet}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function GalleryBoard({
  events,
  likes,
  quiet,
}: {
  events: ReportEvent[];
  likes: Record<string, number>;
  quiet: boolean;
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {events.map((event, index) => (
        <div
          key={event.id}
          className={index === 0 ? "min-h-[300px] sm:col-span-2 lg:min-h-[340px]" : "min-h-[220px]"}
        >
          <PortalCard
            event={event}
            variant="cover"
            likeCount={likeOf(likes, event.id)}
            quiet={quiet}
          />
        </div>
      ))}
    </div>
  );
}

function DigestBoard({
  events,
  likes,
  quiet,
}: {
  events: ReportEvent[];
  likes: Record<string, number>;
  quiet: boolean;
}) {
  const [lead, ...rest] = events;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <PortalCard event={lead} variant="feature" likeCount={likeOf(likes, lead.id)} quiet={quiet} />
      <div className="paper-card px-4">
        {rest.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted">That is the only story in this set.</p>
        ) : (
          rest.map((event) => (
            <PortalCard
              key={event.id}
              event={event}
              variant="row"
              likeCount={likeOf(likes, event.id)}
              quiet={quiet}
            />
          ))
        )}
      </div>
    </div>
  );
}
