"use client";

import { useEffect, useState } from "react";
import { readFollowedCategories, toggleFollowedCategory } from "@/lib/prefs";
import type { NewsCategory } from "@/lib/types";

/**
 * Follow control for a news section. Stored in localStorage only — a light
 * personalization signal used by the river's "Following" tab, never a server
 * account.
 */
export function FollowButton({
  category,
  color,
}: {
  category: NewsCategory;
  color?: string;
}) {
  const [following, setFollowing] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // localStorage is an external store — hydrate once via the sync API so
    // state changes outside React land without a cascading setState.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFollowing(readFollowedCategories().includes(category));
    setMounted(true);
  }, [category]);

  return (
    <button
      type="button"
      onClick={() => setFollowing(toggleFollowedCategory(category))}
      aria-pressed={following}
      className={`inline-flex shrink-0 items-center gap-2 rounded-sm border px-4 py-2.5 text-[13px] font-semibold transition ${
        following
          ? "border-gold bg-gold/10 text-gold"
          : "border-white/25 bg-white/5 text-white/80 hover:border-gold hover:text-gold"
      }`}
      style={mounted && !following && color ? { borderColor: `${color}88` } : undefined}
      title={following ? "Click to unfollow" : "Follow this section — it gets a tab in your river"}
    >
      <span aria-hidden>{following ? "✓" : "+"}</span>
      {following ? "Following" : "Follow"}
    </button>
  );
}
