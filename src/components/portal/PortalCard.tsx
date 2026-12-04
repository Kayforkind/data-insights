"use client";

import Link from "next/link";
import type { ReportEvent } from "@/lib/types";
import { isRealAssessment } from "@/lib/rights";
import { SmartImage } from "@/components/SmartImage";
import { ViewsBadge } from "@/components/LikeButton";
import { BookmarkButton, ShareStoryButton } from "@/components/story/StoryActions";
import { primaryCategory, categoryColor } from "@/lib/categories";
import { contributorForCategories } from "@/lib/contributors";
import { ContributorAvatar } from "@/components/ContributorAvatar";
import { PostedDate } from "@/components/PostedDate";
import { storyPath } from "@/lib/storySlug";

export function storyHref(
  event: Pick<ReportEvent, "id"> & Partial<Pick<ReportEvent, "title" | "categories">>,
): string {
  return storyPath(event);
}

export type CardVariant = "hero" | "feature" | "cover" | "row" | "tile";

function SourceLine({
  event,
  onDark = false,
  quiet = false,
}: {
  event: ReportEvent;
  onDark?: boolean;
  quiet?: boolean;
}) {
  const desk = primaryCategory(event.categories);
  const accent = categoryColor(desk);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] uppercase tracking-[0.14em]">
      {quiet ? null : (
        <>
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: accent }} />
          <span className={onDark ? "text-white" : undefined} style={onDark ? undefined : { color: accent }}>
            {desk}
          </span>
        </>
      )}
      <PostedDate
        at={event.publishedAt}
        className={onDark ? "text-white/70 normal-case tracking-normal" : "text-muted normal-case tracking-normal"}
      />
      {event.socialPulse ? (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] ${
            onDark ? "bg-gold/25 text-gold-soft" : "bg-gold/15 text-gold"
          }`}
          title="Already winning on the source site — we filed it onto an existing desk"
        >
          Winning
        </span>
      ) : null}
      {(event.revisions?.length ?? 0) > 0 ? (
        <span
          className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.1em] ${
            onDark ? "bg-amber-400/20 text-amber-300" : "bg-amber-500/10 text-amber-700"
          }`}
          title="The source updated this story after we first archived it — see the correction log"
        >
          Updated
        </span>
      ) : null}
    </div>
  );
}

function Photo({
  event,
  className,
}: {
  event: ReportEvent;
  className: string;
}) {
  const desk = primaryCategory(event.categories);
  return (
    <SmartImage
      src={event.imageUrl}
      alt={event.title}
      className={className}
      fallbackLabel={desk}
      fallbackAccent={categoryColor(desk)}
    />
  );
}

export function PortalCard({
  event,
  variant = "tile",
  likeCount = 0,
  quiet = false,
}: {
  event: ReportEvent;
  variant?: CardVariant;
  likeCount?: number;
  quiet?: boolean;
}) {
  switch (variant) {
    case "hero":
      return <HeroCard event={event} likeCount={likeCount} quiet={quiet} />;
    case "feature":
      return <FeatureCard event={event} likeCount={likeCount} quiet={quiet} />;
    case "cover":
      return <CoverCard event={event} likeCount={likeCount} quiet={quiet} />;
    case "row":
      return <RowCard event={event} likeCount={likeCount} quiet={quiet} />;
    case "tile":
      return <TileCard event={event} likeCount={likeCount} quiet={quiet} />;
    default: {
      const _exhaustive: never = variant;
      throw new Error(`unhandled card variant: ${_exhaustive}`);
    }
  }
}

function HeroCard({
  event,
  likeCount,
  quiet,
}: {
  event: ReportEvent;
  likeCount: number;
  quiet: boolean;
}) {
  const contributor = contributorForCategories(event.categories);
  const desk = primaryCategory(event.categories);
  const real = isRealAssessment(event.enrichment) ? event.enrichment! : null;
  const blurb = real?.summary || event.excerpt;
  return (
    <article className="group relative min-h-[340px] overflow-hidden bg-navy-deep sm:min-h-[420px]">
      <Link href={storyHref(event)} className="absolute inset-0" aria-label={event.title}>
        <Photo
          event={event}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/55 to-black/10" />
      </Link>
      <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/60 to-transparent p-6 pt-20 text-white sm:p-8">
        {quiet ? null : (
          <span
            className="mb-3 inline-block rounded-sm px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white"
            style={{ background: categoryColor(desk) }}
          >
            {desk}
          </span>
        )}
        <SourceLine event={event} onDark quiet={quiet} />
        <h2 className="title-shadow mt-3 max-w-3xl font-serif-display text-2xl font-semibold leading-snug text-balance sm:text-4xl sm:leading-tight">
          <Link href={storyHref(event)} className="hover:text-gold-soft">
            {event.title}
          </Link>
        </h2>
        {blurb ? (
          <p className="title-shadow mt-3 max-w-2xl text-sm leading-6 text-white/85 line-clamp-2">
            {blurb}
          </p>
        ) : null}
        {real?.significance ? (
          <p className="title-shadow mt-2 max-w-2xl border-l-2 border-gold/80 pl-3 text-[12.5px] leading-5 text-gold-soft line-clamp-2">
            <span className="font-semibold uppercase tracking-[0.1em] text-[10px] mr-1.5">◆ Insight</span>
            {real.significance}
          </p>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.12em] text-white/70">
            <ContributorAvatar contributor={contributor} size={22} /> {contributor.name}
          </span>
          <span className="inline-flex items-center gap-2 text-[12px] font-semibold text-gold-soft">
            Read the full story
            <span className="transition group-hover:translate-x-1">→</span>
          </span>
          <div className="ml-auto flex items-center gap-1.5">
            <ViewsBadge storyId={event.id} initialCount={likeCount} variant="overlay" />
            <BookmarkButton storyId={event.id} variant="overlay" />
            <ShareStoryButton
              storyId={event.id}
              title={event.title}
              summary={blurb}
              variant="overlay"
            />
          </div>
        </div>
      </div>
    </article>
  );
}

function FeatureCard({
  event,
  likeCount,
  quiet,
}: {
  event: ReportEvent;
  likeCount: number;
  quiet: boolean;
}) {
  const desk = primaryCategory(event.categories);
  const real = isRealAssessment(event.enrichment) ? event.enrichment! : null;
  const blurb = real?.summary || event.excerpt || event.summary;
  return (
    <article className="paper-card paper-card-hover group grid overflow-hidden sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <Link href={storyHref(event)} className="min-h-[180px] overflow-hidden sm:min-h-[220px]" tabIndex={-1} aria-hidden>
        <Photo
          event={event}
          className="h-full min-h-[180px] w-full object-cover transition duration-500 group-hover:scale-[1.03] sm:min-h-[220px]"
        />
      </Link>
      <div className="flex flex-col p-5">
        {quiet ? null : (
          <span
            className="mb-2 w-fit rounded-sm px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white"
            style={{ background: categoryColor(desk) }}
          >
            {desk}
          </span>
        )}
        <SourceLine event={event} quiet={quiet} />
        <h3 className="mt-2 font-serif-display text-xl font-semibold leading-snug text-ink sm:text-2xl">
          <Link href={storyHref(event)} className="hover:text-indigo">
            {event.title}
          </Link>
        </h3>
        {blurb ? (
          <p className="mt-2 text-[13px] leading-5 text-ink-soft line-clamp-3">{blurb}</p>
        ) : null}
        {real?.significance ? (
          <p className="mt-2 border-l-2 border-gold/60 pl-2.5 text-[12px] leading-5 text-ink line-clamp-2">
            <span className="font-semibold text-gold">◆ Insight: </span>
            {real.significance}
          </p>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <Link href={storyHref(event)} className="text-[12px] font-semibold text-indigo">
            Story details →
          </Link>
          <div className="flex items-center gap-1.5">
            <ViewsBadge storyId={event.id} initialCount={likeCount} variant="card" />
            <BookmarkButton storyId={event.id} variant="card" />
            <ShareStoryButton
              storyId={event.id}
              title={event.title}
              summary={blurb}
              variant="card"
            />
          </div>
        </div>
      </div>
    </article>
  );
}

function CoverCard({
  event,
  likeCount,
  quiet,
}: {
  event: ReportEvent;
  likeCount: number;
  quiet: boolean;
}) {
  const desk = primaryCategory(event.categories);
  return (
    <article className="group relative h-full min-h-[220px] overflow-hidden rounded-md bg-navy-deep">
      <Link href={storyHref(event)} className="absolute inset-0" aria-label={event.title}>
        <Photo
          event={event}
          className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-transparent" />
      </Link>
      <div className="absolute inset-x-0 bottom-0 z-10 p-4 text-white">
        {quiet ? null : (
          <span
            className="mb-2 inline-block rounded-sm px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white"
            style={{ background: categoryColor(desk) }}
          >
            {desk}
          </span>
        )}
        <SourceLine event={event} onDark quiet={quiet} />
        <h3 className="title-shadow mt-1 font-serif-display text-lg font-semibold leading-snug">
          <Link href={storyHref(event)} className="hover:text-gold-soft">
            {event.title}
          </Link>
        </h3>
        <div className="mt-2 flex items-center gap-1.5">
          <ViewsBadge storyId={event.id} initialCount={likeCount} variant="overlay" />
          <BookmarkButton storyId={event.id} variant="overlay" />
          <ShareStoryButton
            storyId={event.id}
            title={event.title}
            summary={event.excerpt}
            variant="overlay"
          />
        </div>
      </div>
    </article>
  );
}

function RowCard({
  event,
  likeCount,
  quiet,
}: {
  event: ReportEvent;
  likeCount: number;
  quiet: boolean;
}) {
  return (
    <article className="group grid grid-cols-[96px_minmax(0,1fr)] gap-3 border-b border-rule py-3 last:border-b-0 sm:grid-cols-[112px_minmax(0,1fr)]">
      <Link href={storyHref(event)} className="overflow-hidden" tabIndex={-1} aria-hidden>
        <Photo
          event={event}
          className="h-[74px] w-full object-cover transition group-hover:opacity-90"
        />
      </Link>
      <div className="min-w-0">
        <SourceLine event={event} quiet={quiet} />
        <h3 className="mt-1 font-serif-display text-[15px] font-semibold leading-snug text-ink">
          <Link href={storyHref(event)} className="hover:text-indigo">
            {event.title}
          </Link>
        </h3>
        <div className="mt-1.5 flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1 text-[11px] text-muted tnum"
            title={`${likeCount.toLocaleString("en-US")} views (includes readers and crawlers)`}
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="M1.25 8s2.5-4.5 6.75-4.5S14.75 8 14.75 8s-2.5 4.5-6.75 4.5S1.25 8 1.25 8Z" />
              <circle cx="8" cy="8" r="2" />
            </svg>
            {likeCount.toLocaleString("en-US")} {likeCount === 1 ? "view" : "views"}
          </span>
          <BookmarkButton storyId={event.id} variant="card" />
        </div>
      </div>
    </article>
  );
}

function TileCard({
  event,
  likeCount,
  quiet,
}: {
  event: ReportEvent;
  likeCount: number;
  quiet: boolean;
}) {
  const desk = primaryCategory(event.categories);
  const real = isRealAssessment(event.enrichment) ? event.enrichment! : null;
  const blurb = real?.summary || event.excerpt;
  return (
    <article className="paper-card paper-card-hover group relative flex h-full flex-col overflow-hidden rounded-md">
      {quiet ? null : (
        <span
          className="absolute left-3 top-3 z-10 rounded-sm px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white"
          style={{ background: categoryColor(desk) }}
        >
          {desk}
        </span>
      )}
      <Link href={storyHref(event)} className="overflow-hidden" tabIndex={-1} aria-hidden>
        <Photo
          event={event}
          className="h-44 w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <SourceLine event={event} quiet={quiet} />
        <h3 className="mt-2 font-serif-display text-lg font-semibold leading-snug text-ink">
          <Link href={storyHref(event)} className="hover:text-indigo">
            {event.title}
          </Link>
        </h3>
        {blurb ? (
          <p className="mt-2 text-[13px] leading-5 text-ink-soft line-clamp-3">{blurb}</p>
        ) : null}
        {real?.significance ? (
          <p className="mt-2 border-l-2 border-gold/60 pl-2 text-[11.5px] leading-4 text-ink line-clamp-2">
            <span className="font-semibold text-gold">◆ </span>
            {real.significance}
          </p>
        ) : null}
        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <Link
            href={storyHref(event)}
            className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-indigo"
          >
            Story details <span className="transition group-hover:translate-x-1">→</span>
          </Link>
          <div className="flex items-center gap-1.5">
            <ViewsBadge storyId={event.id} initialCount={likeCount} variant="card" />
            <BookmarkButton storyId={event.id} variant="card" />
            <ShareStoryButton
              storyId={event.id}
              title={event.title}
              summary={blurb}
              variant="card"
            />
          </div>
        </div>
      </div>
    </article>
  );
}
