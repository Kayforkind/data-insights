"use client";

import { useEffect, useState } from "react";
import type { ReactionCounts } from "@/lib/reactions";

const LS_KEY = "di-my-reactions";

type MyReactions = Record<string, Partial<Record<"like" | "insight" | "spark", boolean>>>;

function readMine(): MyReactions {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as MyReactions) : {};
  } catch {
    return {};
  }
}

function persistMine(mine: MyReactions): void {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(mine));
  } catch {
    // private mode — ignore
  }
}

const REACTIONS = [
  { type: "like", icon: "♥", label: "Like", activeClass: "text-rose-400 border-rose-400/60" },
  { type: "insight", icon: "◆", label: "Insight", activeClass: "text-gold border-gold/60" },
  { type: "spark", icon: "⚡", label: "Sparked an idea", activeClass: "text-indigo-300 border-indigo-300/60" },
] as const;

type ReactionKind = (typeof REACTIONS)[number]["type"];

/**
 * Story-page reactions: Like (useful), Insight (taught me something), and
 * Spark (gave me an idea). Aggregates live on the server; this browser's own
 * reactions are remembered in localStorage.
 */
export function ReactionsBar({
  storyId,
  initialCounts,
  onDark = true,
}: {
  storyId: string;
  initialCounts: ReactionCounts;
  onDark?: boolean;
}) {
  const [counts, setCounts] = useState<ReactionCounts>(initialCounts);
  const [mine, setMine] = useState<Partial<Record<ReactionKind, boolean>>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const stored = readMine()[storyId] ?? {};
    // Hydrate from localStorage (external store) — lint rule opt-out.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMine(stored);
  }, [storyId]);

  async function toggle(type: ReactionKind) {
    if (busy) return;
    const next = !mine[type];
    setMine((m) => ({ ...m, [type]: next }));
    setCounts((c) => ({ ...c, [type]: Math.max(0, c[type] + (next ? 1 : -1)) }));
    setBusy(true);
    const snapshot = readMine();
    persistMine({ ...snapshot, [storyId]: { ...snapshot[storyId], [type]: next } });
    try {
      const res = await fetch(`/api/stories/${storyId}/react`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, active: next }),
      });
      const data = (await res.json()) as { ok: boolean; counts?: ReactionCounts };
      if (data.ok && data.counts) setCounts(data.counts);
    } catch {
      // revert on network failure
      setMine((m) => ({ ...m, [type]: !next }));
      setCounts((c) => ({ ...c, [type]: Math.max(0, c[type] + (next ? -1 : 1)) }));
    } finally {
      setBusy(false);
    }
  }

  const base = onDark
    ? "border-white/25 bg-white/10 text-white/85"
    : "border-rule bg-surface text-ink-soft";

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Reactions">
      {REACTIONS.map(({ type, icon, label, activeClass }) => {
        const active = !!mine[type];
        return (
          <button
            key={type}
            type="button"
            onClick={() => void toggle(type)}
            aria-pressed={active}
            aria-label={`${label} this story`}
            className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${base} ${
              active ? activeClass : `${onDark ? "hover:border-gold/60" : "hover:border-indigo"}`
            }`}
          >
            <span aria-hidden className={active ? activeClass.split(" ")[0] : undefined}>
              {icon}
            </span>
            <span>{label}</span>
            <span className="tnum opacity-70">{counts[type]}</span>
          </button>
        );
      })}
    </div>
  );
}
