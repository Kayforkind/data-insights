import Link from "next/link";
import type { ImpactDimension, ReportEvent } from "@/lib/types";
import { SOURCES } from "@/lib/types";
import { TopicBadge } from "./TopicBadge";
import { formatPostedAt } from "@/lib/dates";
import { distillStoryBrief } from "@/lib/storyBrief";
import { storyPath } from "@/lib/storySlug";
import { BookmarkButton, ShareStoryButton } from "@/components/story/StoryActions";

const DIM_COLOR: Record<ImpactDimension, string> = {
  "Information Security": "#b3122d",
  Technology: "#3b82f6",
  Innovation: "#d4a64a",
  "Lifestyle & Hacks": "#2e7d5b",
};

function ImpactBadge({ dim }: { dim: ImpactDimension }) {
  return (
    <span
      className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.12em]"
      style={{
        color: DIM_COLOR[dim],
        background: `${DIM_COLOR[dim]}1a`,
        border: `1px solid ${DIM_COLOR[dim]}40`,
      }}
    >
      {dim}
    </span>
  );
}

function SourceBadge({ source }: { source: ReportEvent["source"] }) {
  const meta = SOURCES[source];
  return (
    <span
      className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.12em]"
      style={{ color: meta.accent }}
    >
      <span
        className="inline-block h-1.5 w-1.5 rounded-full"
        style={{ background: meta.accent }}
      />
      {meta.label}
    </span>
  );
}

/**
 * Concise, zero-duplication Scout Exhibit card:
 *  - Clickable headline linking to `/story/[id]`
 *  - Factual story summary + optional non-duplicate publisher teaser
 *  - High-signal "Why it matters" & "Builder move" insight block
 *  - Concrete "What to watch" signals (never canned classifier stubs)
 */
export function EventCard({ event }: { event: ReportEvent }) {
  const brief = distillStoryBrief(event);
  return (
    <article className="paper-card paper-card-hover animate-fade-up flex flex-col p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <SourceBadge source={event.source} />
          <span className="text-[11px] text-muted">{formatPostedAt(event.publishedAt)}</span>
        </div>
        <div className="flex items-center gap-2">
          {brief.impactScore != null ? (
            <span className="rounded-full border border-gold/40 bg-gold/10 px-2 py-0.5 text-[10px] font-semibold text-gold tnum">
              Impact {brief.impactScore}
            </span>
          ) : null}
          {event.score ? (
            <span className="tnum text-[11px] text-muted">▲ {event.score}</span>
          ) : null}
        </div>
      </div>

      <h3 className="mt-2 font-serif-display text-lg font-semibold leading-snug text-ink text-balance">
        <Link href={storyPath(event)} className="transition hover:text-gold">
          {event.title}
        </Link>
      </h3>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {event.impacts.map((d) => (
          <ImpactBadge key={d} dim={d} />
        ))}
        {event.topics.slice(0, 3).map((t) => (
          <TopicBadge key={t} topic={t} />
        ))}
      </div>

      <p className="mt-3 text-[13.5px] leading-relaxed text-ink">
        {brief.storySummary}
      </p>

      {brief.publisherExcerpt ? (
        <p className="mt-2.5 border-l-2 border-rule pl-3 text-[12px] leading-relaxed text-muted">
          Publisher teaser: {brief.publisherExcerpt}
        </p>
      ) : null}

      <div className="mt-4 rounded-sm border-l-2 border-gold/70 bg-surface-2/70 p-3">
        <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
          <span>◆ Why it matters</span>
          <span className="font-normal text-muted">
            {brief.hasAI ? "AI synthesis" : "Desk lens"}
          </span>
        </div>
        <p className="mt-1 text-[12.5px] leading-5 text-ink-soft">{brief.whyItMatters}</p>
        <p className="mt-2 border-t border-rule/70 pt-2 text-[12px] leading-5 text-ink">
          <span className="font-semibold text-indigo">Builder move: </span>
          {brief.builderMove}
        </p>
      </div>

      {brief.watchSignals.length > 0 ? (
        <div className="mt-3.5">
          <h4 className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
            What to watch
          </h4>
          <ul className="mt-1.5 space-y-1">
            {brief.watchSignals.slice(0, 2).map((q, i) => (
              <li key={i} className="text-[12px] leading-5 text-ink-soft">
                <span className="mr-1.5 text-gold">▸</span>
                {q}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-[11px]">
          <Link
            href={storyPath(event)}
            className="font-semibold text-gold underline decoration-gold/50 underline-offset-4 hover:text-ink"
          >
            Full brief &amp; insights →
          </Link>
          <div className="flex items-center gap-1.5">
            <BookmarkButton storyId={event.id} variant="card" />
            <ShareStoryButton
              storyId={event.id}
              title={event.title}
              summary={brief.storySummary}
              categories={event.categories}
              variant="card"
            />
            <a
              href={event.url}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-1 font-medium text-indigo underline decoration-gold decoration-2 underline-offset-2 hover:text-gold"
            >
              Open source ↗
            </a>
          </div>
        </div>
      </div>
    </article>
  );
}
