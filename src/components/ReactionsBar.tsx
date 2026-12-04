"use client";

import { useEffect, useState } from "react";
import type { ReactionCounts } from "@/lib/reactions";

const LS_KEY = "di-my-reactions";

type MyReactions = Record<string, Partial<Record<"insight" | "spark", boolean>>>;

/** Module-level guard so React StrictMode remounts or 6D↔6F switches never double-count. */
const recordedViewSessionIds = new Set<string>();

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
  { type: "insight", icon: "◆", label: "Insight", activeClass: "text-gold border-gold/60" },
  { type: "spark", icon: "⚡", label: "Sparked an idea", activeClass: "text-indigo-300 border-indigo-300/60" },
] as const;

type ReactionKind = (typeof REACTIONS)[number]["type"];

export interface InitialStoryViews {
  total: number;
  human: number;
  nonHuman: number;
}

/**
 * Story-page engagement strip:
 * - Live **Views** counter (total = human browser readers + non-human crawlers & AI agents),
 *   firing `POST /api/stories/[id]/view` once per browser session mount.
 * - Interactive `◆ Insight` and `⚡ Sparked an idea` reactions.
 */
export function ReactionsBar({
  storyId,
  initialCounts,
  initialViews,
  onDark = true,
}: {
  storyId: string;
  initialCounts: ReactionCounts;
  initialViews?: InitialStoryViews;
  onDark?: boolean;
}) {
  const [counts, setCounts] = useState<ReactionCounts>(initialCounts);
  const [views, setViews] = useState<InitialStoryViews>(
    initialViews ?? {
      total: initialCounts.like ?? 0,
      human: initialCounts.like ?? 0,
      nonHuman: 0,
    },
  );
  const [mine, setMine] = useState<Partial<Record<ReactionKind, boolean>>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const stored = readMine()[storyId] ?? {};
    // Hydrate from localStorage (external store) — lint rule opt-out.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMine(stored);
  }, [storyId]);

  useEffect(() => {
    if (recordedViewSessionIds.has(storyId)) return;
    recordedViewSessionIds.add(storyId);
    let alive = true;
    fetch(`/api/stories/${encodeURIComponent(storyId)}/view`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      keepalive: true,
    })
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ ok?: boolean; views?: InitialStoryViews }>)
          : null,
      )
      .then((data) => {
        if (alive && data?.ok && data.views) {
          setViews({
            total: data.views.total,
            human: data.views.human,
            nonHuman: data.views.nonHuman,
          });
        }
      })
      .catch(() => {
        // non-fatal — keep SSR initial count
      });
    return () => {
      alive = false;
    };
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

  const viewsBase = onDark
    ? "border-[#D6B16A]/45 bg-[#D6B16A]/10 text-[#F4E6C3]"
    : "border-[#C9BEA8] bg-[#F2ECE1] text-[#142033]";

  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Story engagement">
      <span
        data-testid="story-views-badge"
        title={`Total views: ${views.total.toLocaleString("en-US")} (${views.human.toLocaleString("en-US")} human readers + ${views.nonHuman.toLocaleString("en-US")} crawlers & AI agents)`}
        className={`inline-flex items-center gap-1.5 rounded-sm border px-3 py-2 text-xs font-semibold ${viewsBase}`}
      >
        <svg
          width="14"
          height="14"
          viewBox="0 0 16 16"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d="M1.25 8s2.5-4.5 6.75-4.5S14.75 8 14.75 8s-2.5 4.5-6.75 4.5S1.25 8 1.25 8Z" />
          <circle cx="8" cy="8" r="2" />
        </svg>
        <span className="tnum font-bold">{views.total.toLocaleString("en-US")}</span>
        <span>{views.total === 1 ? "View" : "Views"}</span>
        <span className="tnum text-[10.5px] opacity-75">
          ({views.human.toLocaleString("en-US")} human · {views.nonHuman.toLocaleString("en-US")} bot)
        </span>
      </span>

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
