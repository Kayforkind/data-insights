"use client";

/**
 * Total story views badge (human browser readers + non-human crawlers & AI agents).
 *
 * Kept exported as both `ViewsBadge` and `LikeButton` so existing card grids
 * (`PortalCard`, `LaidOutStories`, `StoryBoard`) migrate cleanly from Likes to
 * live Views with zero breaking prop changes.
 */
function formatCompactViews(count: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(count) ? count : 0));
  if (safe >= 1_000_000) return `${(safe / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (safe >= 10_000) return `${(safe / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return safe.toLocaleString("en-US");
}

export function ViewsBadge({
  storyId,
  initialCount = 0,
  variant = "card",
}: {
  storyId: string;
  initialCount?: number;
  /** card = light surfaces · overlay = on photos/dark · large = story page hero */
  variant?: "card" | "overlay" | "large";
}) {
  const safeCount = Math.max(0, Math.floor(Number.isFinite(initialCount) ? initialCount : 0));
  const styles: Record<"card" | "overlay" | "large", string> = {
    card: "border-rule bg-surface text-ink-soft",
    overlay: "border-white/25 bg-black/45 text-white/90 backdrop-blur",
    large: "border-white/25 bg-white/10 text-white backdrop-blur",
  };

  return (
    <span
      data-story-id={storyId}
      data-testid="card-views-badge"
      aria-label={`${safeCount.toLocaleString("en-US")} total views (human readers and bots)`}
      title={`${safeCount.toLocaleString("en-US")} total views (human readers + search & AI crawlers)`}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2 py-1.5 text-xs font-semibold ${styles[variant]}`}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="opacity-85"
      >
        <path d="M1.25 8s2.5-4.5 6.75-4.5S14.75 8 14.75 8s-2.5 4.5-6.75 4.5S1.25 8 1.25 8Z" />
        <circle cx="8" cy="8" r="2" />
      </svg>
      <span className="tnum">{formatCompactViews(safeCount)}</span>
    </span>
  );
}

/** Backward-compatible alias for `ViewsBadge` across existing portal cards. */
export const LikeButton = ViewsBadge;
