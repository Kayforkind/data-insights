import Link from "next/link";
import type { Contributor } from "@/lib/contributors";
import { ContributorAvatar } from "@/components/ContributorAvatar";
import { PostedDate } from "@/components/PostedDate";
import { categorySlug } from "@/lib/themes";

/**
 * Byline card for a house agent. The agent roster (/agents) is staff-only,
 * so the byline is presented as print — name and portrait, not a link.
 * If the Engine Room reopens to the public, wrap this back in a Link to
 * contributorHref(contributor.id).
 */
export function ContributorByline({
  contributor,
  compact = false,
  postedAt,
  onDark = false,
}: {
  contributor: Contributor;
  compact?: boolean;
  postedAt?: number;
  onDark?: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 items-center gap-2.5 ${compact ? "text-xs" : "text-sm"}`}
    >
      <ContributorAvatar contributor={contributor} size={compact ? 32 : 46} />
      <div className="min-w-0">
        <div className={`truncate font-semibold ${onDark ? "text-white" : "text-ink"}`}>
          {contributor.name}
        </div>
        <div className={`truncate text-[10px] uppercase tracking-[0.13em] ${onDark ? "text-white/60" : "text-muted"}`}>
          {contributor.role}
        </div>
        {postedAt != null ? (
          <PostedDate
            at={postedAt}
            withTime
            className={`mt-0.5 block text-[10px] tnum ${onDark ? "text-white/55" : "text-muted"}`}
          />
        ) : null}
      </div>
    </div>
  );
}

export function ContributorProfile({ contributor }: { contributor: Contributor }) {
  return (
    <section
      className="relative overflow-hidden rounded-md border border-rule p-5 shadow-sm"
      style={{ background: `linear-gradient(135deg, ${contributor.secondary} 0%, ${contributor.accent} 180%)` }}
    >
      <div className="absolute -right-10 -top-12 h-40 w-40 rounded-full border border-white/15" />
      <div className="relative flex items-start gap-4 text-white">
        <span className="shrink-0">
          <ContributorAvatar contributor={contributor} size={78} />
        </span>
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-[0.25em] text-white/65">Your section guide</div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold">{contributor.name}</h2>
          <p className="mt-0.5 text-xs font-medium text-white/75">{contributor.role}</p>
          <p className="mt-3 font-serif-display text-base italic text-white/90">“{contributor.signature}”</p>
        </div>
      </div>
      <div className="relative mt-4 grid gap-3 border-t border-white/20 pt-4 sm:grid-cols-2">
        <div>
          <div className="text-[9px] uppercase tracking-[0.18em] text-white/55">Point of view</div>
          <p className="mt-1 text-xs leading-5 text-white/80">{contributor.bio}</p>
        </div>
        <div>
          <div className="text-[9px] uppercase tracking-[0.18em] text-white/55">Editorial style</div>
          <p className="mt-1 text-xs leading-5 text-white/80">{contributor.voice}.</p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            <Link
              href={`/category/${categorySlug(contributor.category)}`}
              className="inline-flex text-[11px] font-semibold text-white underline decoration-white/40 underline-offset-4 hover:text-gold-soft"
            >
              Enter {contributor.category} desk →
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
