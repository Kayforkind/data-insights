"use client";

import { useState } from "react";

export interface RefreshResponse {
  ok: boolean;
  generatedAt: number;
  totalEvents: number;
  archivedStories?: number;
  addedCount?: number;
  cards: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export function RefreshButton({
  compact = false,
  onRefreshed,
}: {
  compact?: boolean;
  /** When provided, the caller handles the fresh data in place instead of a full page reload. */
  onRefreshed?: (data: RefreshResponse) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function refresh() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/refresh", { method: "POST" });
      if (!res.ok) {
        // 429 rate limit → friendly countdown instead of a generic failure.
        let message = `Refresh failed (${res.status})`;
        try {
          const body = (await res.json()) as { retryAfterSec?: number };
          if (res.status === 429 && body.retryAfterSec) {
            message = `Just refreshed — try again in ${body.retryAfterSec}s`;
          }
        } catch {
          // keep generic message
        }
        throw new Error(message);
      }
      const data = (await res.json()) as RefreshResponse;
      if (onRefreshed) {
        onRefreshed(data);
        setBusy(false);
      } else {
        window.location.reload();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refresh failed");
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        onClick={() => void refresh()}
        disabled={busy}
        className={
          compact
            ? "inline-flex items-center gap-1.5 rounded-sm border border-gold/50 px-3 py-1.5 text-xs font-medium text-gold transition hover:bg-gold hover:text-navy-deep disabled:opacity-50"
            : "inline-flex items-center gap-2 rounded-sm bg-gold px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] text-navy-deep shadow-lg transition hover:-translate-y-0.5 hover:bg-gold-soft disabled:opacity-50"
        }
      >
        <span
          aria-hidden
          className={`inline-block h-3 w-3 shrink-0 rounded-full border-2 border-current border-t-transparent ${busy ? "animate-spin" : ""}`}
        />
        {busy ? "Refreshing…" : "Refresh"}
      </button>
      {error ? <span className="text-[11px] text-red-400">{error}</span> : null}
    </span>
  );
}
