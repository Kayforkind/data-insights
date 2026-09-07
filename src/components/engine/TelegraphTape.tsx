"use client";

import { useEffect, useRef } from "react";

/**
 * The telegraph tape (visual plan Phase 6 — the Engine Room).
 *
 * Task/system log entries scroll inside a small brass-framed viewport like a
 * paper tape coming off a telegraph. Entries arrive newest-last and the tape
 * follows; the frame is the existing `.instrument-frame` brass treatment.
 *
 * Honesty rule: the tape renders exactly the entries passed in. When there
 * is nothing new, it says so — it never fabricates activity.
 */

export type TapeEntry = {
  id: string;
  at: number; // epoch ms
  text: string;
  level?: "info" | "warn" | "error";
};

type Props = {
  entries: TapeEntry[];
  /** Room name engraved on the frame caption */
  caption?: string;
  /** Max visible rows before the tape scrolls */
  maxRows?: number;
  emptyText?: string;
};

const LEVEL_GLYPH: Record<NonNullable<TapeEntry["level"]>, string> = {
  info: "·",
  warn: "▲",
  error: "✕",
};

export function TelegraphTape({ entries, caption = "Task log", maxRows = 10, emptyText = "No entries this period." }: Props) {
  const tapeRef = useRef<HTMLDivElement>(null);

  // Follow the tape: newest entries land at the bottom and the viewport
  // scrolls to keep them in view (like real paper tape coming off the roll).
  useEffect(() => {
    const el = tapeRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [entries.length]);

  return (
    <figure className="telegraph-tape">
      <figcaption className="museum-label">{caption}</figcaption>
      <div
        ref={tapeRef}
        className="telegraph-tape-viewport"
        style={{ maxHeight: `${maxRows * 22 + 16}px` }}
        role="log"
        aria-live="polite"
      >
        {entries.length === 0 ? (
          <p className="telegraph-tape-empty">{emptyText}</p>
        ) : (
          <ol>
            {entries.map((entry) => (
              <li key={entry.id} className={`telegraph-tape-entry telegraph-tape-${entry.level ?? "info"}`}>
                <span className="telegraph-tape-time tnum">
                  {new Date(entry.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
                <span className="telegraph-tape-glyph" aria-hidden>
                  {LEVEL_GLYPH[entry.level ?? "info"]}
                </span>
                <span className="telegraph-tape-text">{entry.text}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </figure>
  );
}
