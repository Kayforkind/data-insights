"use client";

import { useEffect, useState } from "react";

/**
 * The trends countdown (Obsidian: Trends/00 plan §6).
 *
 * Ticks every second toward the board's stored `nextRunAt`. The clock is
 * honest: it counts to a real persisted timestamp written by the pipeline —
 * when the deadline passes it says "compiling" until the scheduler's next
 * 5-minute tick actually replaces the board. The ticking starts after mount
 * so server and client HTML agree (no hydration mismatch); the pre-mount
 * frame shows the target as a static clock face.
 */
function fmt(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}

export function TrendCountdown({ nextRunAt }: { nextRunAt: number }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const remaining = nextRunAt - (now ?? nextRunAt);
  const overdue = now !== null && remaining <= 0;

  if (overdue) {
    return (
      <span className="tnum inline-flex items-center gap-2 rounded-sm border border-gold/50 bg-gold/10 px-3 py-1 text-[13px] font-semibold text-gold">
        <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-gold" aria-hidden />
        compiling next board…
      </span>
    );
  }

  return (
    <span
      className="tnum inline-flex items-center gap-2 rounded-sm border border-rule bg-surface px-3 py-1 text-[13px] font-semibold text-ink"
      title="Time until the next automatic board"
    >
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-indigo" aria-hidden />
      next board in{" "}
      <span className="font-serif-display text-[15px]">
        {now === null ? fmt(0).replace(/00/g, "–") : fmt(remaining)}
      </span>
    </span>
  );
}
