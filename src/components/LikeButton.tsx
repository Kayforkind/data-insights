"use client";

import { useEffect, useState } from "react";

const LS_KEY = "di-liked-stories";

function readLikedIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function persistLikedIds(ids: Set<string>) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify([...ids]));
  } catch {
    // private mode — ignore
  }
}

/**
 * Like control for a story. Server owns the aggregate count; this browser's
 * own likes are remembered in localStorage so refreshes keep the filled heart.
 */
export function LikeButton({
  storyId,
  initialCount = 0,
  variant = "card",
}: {
  storyId: string;
  initialCount?: number;
  /** card = light surfaces · overlay = on photos/dark · large = story page hero */
  variant?: "card" | "overlay" | "large";
}) {
  const [count, setCount] = useState(initialCount);
  const [liked, setLiked] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Sync our remembered likes from localStorage on mount — legitimate
    // external-system hydration, so opt out of the cascade lint rule.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLiked(readLikedIds().has(storyId));
  }, [storyId]);

  async function toggle() {
    if (busy) return;
    const next = !liked;
    setLiked(next);
    setCount((c) => Math.max(0, c + (next ? 1 : -1)));
    setBusy(true);
    const ids = readLikedIds();
    if (next) ids.add(storyId);
    else ids.delete(storyId);
    persistLikedIds(ids);
    try {
      const res = await fetch(`/api/stories/${storyId}/like`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ liked: next }),
      });
      const data = (await res.json()) as { ok: boolean; count?: number };
      if (data.ok && typeof data.count === "number") setCount(data.count);
    } catch {
      // revert on network failure
      setLiked(!next);
      setCount((c) => Math.max(0, c + (next ? -1 : 1)));
    } finally {
      setBusy(false);
    }
  }

  const filled = liked || count > 0;
  const styles: Record<string, string> = {
    card: "border-rule bg-surface text-ink-soft hover:border-rose-300 hover:text-rose-600",
    overlay: "border-white/25 bg-black/40 text-white/85 backdrop-blur hover:border-rose-300 hover:text-rose-300",
    large: "border-white/25 bg-white/10 text-white backdrop-blur hover:border-rose-300 hover:text-rose-300",
  };

  return (
    <button
      type="button"
      onClick={() => void toggle()}
      aria-pressed={liked}
      aria-label={liked ? "Unlike story" : "Like story"}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${styles[variant]}`}
    >
      <span aria-hidden className={liked ? "text-rose-500" : undefined}>
        {liked ? "♥" : filled ? "♥" : "♡"}
      </span>
      <span className="tnum">{count}</span>
    </button>
  );
}
