"use client";

import { useCallback, useEffect, useState } from "react";
import type { BackfillProgress } from "@/lib/backfill";

/**
 * The voice-rewrite desk card: start/stop the catalog-wide backfill and
 * watch honest progress counters. Polls the control API while running.
 */
export function BackfillCard() {
  const [status, setStatus] = useState<BackfillProgress | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/backfill", { cache: "no-store" });
      if (res.ok) setStatus((await res.json()) as BackfillProgress);
    } catch {
      // panel stays on the last known state
    }
  }, []);

  useEffect(() => {
    void refresh();
    const timer = setInterval(refresh, 5_000);
    return () => clearInterval(timer);
  }, [refresh]);

  const act = useCallback(
    async (action: "start" | "stop") => {
      setBusy(true);
      setMessage(null);
      try {
        const res = await fetch("/api/admin/backfill", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, dossiers: true, portraits: true, images: true }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        setMessage(data.ok ? (action === "start" ? "Backfill started." : "Stopping after the current story.") : data.error ?? "Failed.");
        await refresh();
      } catch {
        setMessage("Request failed — is the server up?");
      } finally {
        setBusy(false);
      }
    },
    [refresh],
  );

  const running = status?.running ?? false;
  const pct =
    status && status.assessmentsTotal > 0
      ? Math.round((status.assessmentsDone / status.assessmentsTotal) * 100)
      : 0;

  return (
    <section className="paper-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-xl font-semibold text-ink">Voice rewrite</h2>
          <p className="mt-1 text-[12.5px] leading-5 text-muted">
            Regenerate every assessment and dossier in the house voice, paint any missing leader
            portraits, and illustrate every imageless story. Safe to leave running; safe to stop.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {running ? (
            <button
              onClick={() => act("stop")}
              disabled={busy}
              className="rounded-sm border border-rule bg-surface px-4 py-2 text-[12.5px] font-medium text-ink transition hover:border-red-400 hover:text-red-700 disabled:opacity-60"
            >
              Stop
            </button>
          ) : (
            <button
              onClick={() => act("start")}
              disabled={busy}
              className="gold-gradient rounded-sm px-4 py-2 text-[12.5px] font-semibold text-navy-deep transition hover:-translate-y-0.5 disabled:opacity-60"
            >
              {status?.phase === "done" ? "Run again" : "Start full rewrite"}
            </button>
          )}
        </div>
      </div>

      {status && (status.assessmentsTotal > 0 || running || status.phase === "done") ? (
        <div className="mt-4 border-t border-rule pt-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-ink-soft">
            <span className="font-semibold uppercase tracking-[0.1em] text-gold">{status.phase}</span>
            <span className="tnum">
              assessments {status.assessmentsDone}/{status.assessmentsTotal}
            </span>
            {status.dossiersTotal > 0 ? (
              <span className="tnum">dossiers {status.dossiersDone}/{status.dossiersTotal}</span>
            ) : null}
            {status.portraitsDone > 0 ? (
              <span className="tnum">portraits {status.portraitsDone}</span>
            ) : null}
            {status.imagesTotal > 0 ? (
              <span className="tnum">
                images {status.imagesDone}/{status.imagesTotal}
              </span>
            ) : null}
            {status.failures > 0 ? (
              <span className="tnum text-red-700">{status.failures} failed (retried next run)</span>
            ) : null}
            {status.phase === "done" && status.finishedAt ? (
              <span className="text-muted">
                finished {new Date(status.finishedAt).toLocaleTimeString()}
              </span>
            ) : null}
          </div>
          {status.assessmentsTotal > 0 ? (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo to-gold transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {message ? <p className="mt-3 text-[12px] text-ink">{message}</p> : null}
    </section>
  );
}
