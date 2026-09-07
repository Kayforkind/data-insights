"use client";

import { useCallback, useState } from "react";
import type { WatchlistChannel } from "@/lib/watchlistStore";

/**
 * Perspectives admin panel (plan note 02 P6): manage the channel watchlist
 * (channels × languages × kind), trigger a capture+synthesis pass, and run
 * Reddit mining — all against /api/perspectives/admin. Same visual language
 * and interaction pattern as InspirationAdmin.
 */

type Action =
  | "watchlist-add"
  | "watchlist-remove"
  | "watchlist-get"
  | "run-pass"
  | "mine-reddit"
  | "edges-confirm"
  | "edges-reviews"
  | "edge-review";

interface EdgeReviewRow {
  from: string;
  to: string;
  type: string | null;
  verifiedBy: "llm" | "admin";
  note?: string;
  at: number;
}

interface AdminResponse {
  ok?: boolean;
  channels?: WatchlistChannel[];
  run?: { considered: number; captured: number; synthesized: number; skipped: number; notes: string[] };
  result?: { mined: number; notes: string[] };
  confirmRun?: { reviewed: number; confirmed: number; retyped: number; dismissed: number; failed: number; notes: string[] };
  reviews?: EdgeReviewRow[];
  stats?: { total: number; llm: number; admin: number; dismissed: number };
  error?: string;
}

const KINDS: { value: WatchlistChannel["kind"]; label: string }[] = [
  { value: "named-commentator", label: "Named commentator" },
  { value: "regional-explainer", label: "Regional explainer" },
  { value: "practitioner", label: "Practitioner" },
  { value: "reviewer", label: "Reviewer" },
];

const LANGS = ["en", "ur", "hi", "ar", "es", "zh"];

export function PerspectivesAdmin({ initialChannels }: { initialChannels: WatchlistChannel[] }) {
  const [channels, setChannels] = useState<WatchlistChannel[]>(initialChannels);
  const [channelId, setChannelId] = useState("");
  const [label, setLabel] = useState("");
  const [language, setLanguage] = useState("en");
  const [kind, setKind] = useState<WatchlistChannel["kind"]>("practitioner");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [runLog, setRunLog] = useState<string[]>([]);
  const [edgeReviews, setEdgeReviews] = useState<EdgeReviewRow[]>([]);
  const [edgeStats, setEdgeStats] = useState<AdminResponse["stats"]>();

  const show = useCallback((kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 6000);
  }, []);

  const act = useCallback(
    async (action: Action, payload: Record<string, unknown> = {}, busyKey?: string) => {
      setBusy(busyKey ?? action);
      try {
        const res = await fetch("/api/perspectives/admin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...payload }),
        });
        const data = (await res.json()) as AdminResponse;
        if (!res.ok) {
          show("err", data.error ?? `Request failed (${res.status})`);
          return null;
        }
        if (data.channels) setChannels(data.channels);
        if (data.run) {
          setRunLog((prev) => [
            `captured ${data.run!.captured}, synthesized ${data.run!.synthesized}, skipped ${data.run!.skipped} of ${data.run!.considered}`,
            ...data.run!.notes.slice(0, 4),
            ...prev,
          ].slice(0, 10));
        }
        if (data.result) {
          setRunLog((prev) => [`reddit: mined ${data.result!.mined}`, ...data.result!.notes.slice(0, 3), ...prev].slice(0, 10));
        }
        if (data.confirmRun) {
          setRunLog((prev) => [
            `edges: ${data.confirmRun!.reviewed} reviewed — ${data.confirmRun!.confirmed} confirmed, ${data.confirmRun!.retyped} retyped, ${data.confirmRun!.dismissed} dismissed`,
            ...prev,
          ].slice(0, 10));
        }
        if (data.reviews) {
          setEdgeReviews(data.reviews);
          setEdgeStats(data.stats);
        }
        return data;
      } catch (err) {
        show("err", err instanceof Error ? err.message : "Network error");
        return null;
      } finally {
        setBusy(null);
      }
    },
    [show],
  );

  return (
    <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
      <h2 className="font-serif-display text-2xl font-semibold text-ink">Channel watchlist</h2>
      <p className="mt-1 text-sm text-muted">
        These channels are checked by RSS before any search — zero quota cost. Add a channel
        id (the <code className="text-ink-soft">UC…</code> string from a channel URL).
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="paper-card p-5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Add a channel</h3>
          <label className="mt-3 block text-[12px] font-medium text-ink-soft">
            Channel ID
            <input
              value={channelId}
              onChange={(e) => setChannelId(e.target.value)}
              placeholder="UCsBjZm…"
              className="mt-1 w-full rounded-md border border-rule bg-surface px-3 py-2 font-mono text-[12.5px] text-ink"
            />
          </label>
          <label className="mt-3 block text-[12px] font-medium text-ink-soft">
            Label
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. GNN Politics"
              className="mt-1 w-full rounded-md border border-rule bg-surface px-3 py-2 text-[12.5px] text-ink"
            />
          </label>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <label className="block text-[12px] font-medium text-ink-soft">
              Language
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="mt-1 w-full rounded-md border border-rule bg-surface px-3 py-2 text-[12.5px] text-ink"
              >
                {LANGS.map((l) => (
                  <option key={l} value={l}>{l}</option>
                ))}
              </select>
            </label>
            <label className="block text-[12px] font-medium text-ink-soft">
              Kind
              <select
                value={kind}
                onChange={(e) => setKind(e.target.value as WatchlistChannel["kind"])}
                className="mt-1 w-full rounded-md border border-rule bg-surface px-3 py-2 text-[12.5px] text-ink"
              >
                {KINDS.map((k) => (
                  <option key={k.value} value={k.value}>{k.label}</option>
                ))}
              </select>
            </label>
          </div>
          <button
            onClick={() =>
              act("watchlist-add", { channelId, label, language, kind }, "add").then((ok) => {
                if (ok) {
                  setChannelId("");
                  setLabel("");
                  show("ok", "Channel added to the watchlist.");
                }
              })
            }
            disabled={busy === "add" || !channelId.trim() || !label.trim()}
            className="mt-4 w-full rounded-md border border-gold/50 bg-gold/10 px-4 py-2 text-[13px] font-semibold text-ink hover:bg-gold/20 disabled:opacity-40"
          >
            {busy === "add" ? "Adding…" : "Add to watchlist"}
          </button>
        </div>

        <div className="paper-card p-5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">
            Watchlist ({channels.length})
          </h3>
          <ul className="mt-3 space-y-2">
            {channels.map((c) => (
              <li key={c.channelId} className="flex items-center justify-between gap-2 rounded-md border border-rule bg-surface px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-ink">{c.label}</p>
                  <p className="truncate font-mono text-[10.5px] text-muted">{c.channelId} · {c.language} · {c.kind}</p>
                </div>
                <button
                  onClick={() => act("watchlist-remove", { channelId: c.channelId }, `rm-${c.channelId}`)}
                  disabled={busy === `rm-${c.channelId}`}
                  className="shrink-0 rounded-md border border-rule px-2.5 py-1 text-[11px] text-muted hover:border-rose-500/50 hover:text-rose-600"
                >
                  {busy === `rm-${c.channelId}` ? "…" : "Remove"}
                </button>
              </li>
            ))}
            {channels.length === 0 ? (
              <li className="rounded-md border border-dashed border-rule px-3 py-4 text-center text-[12.5px] text-muted">
                Empty — the engine will rely on search only.
              </li>
            ) : null}
          </ul>
        </div>
      </div>

      <h2 className="mt-10 font-serif-display text-2xl font-semibold text-ink">Run the engine</h2>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          onClick={() => act("run-pass", { limit: 2 }, "pass")}
          disabled={busy === "pass"}
          className="rounded-md border border-gold/50 bg-gold/10 px-4 py-2 text-[13px] font-semibold text-ink hover:bg-gold/20 disabled:opacity-40"
        >
          {busy === "pass" ? "Running pass…" : "Run capture + synthesis pass"}
        </button>
        <button
          onClick={() => act("mine-reddit", { limit: 2 }, "reddit")}
          disabled={busy === "reddit"}
          className="rounded-md border border-rule bg-surface px-4 py-2 text-[13px] font-semibold text-ink hover:bg-surface-2 disabled:opacity-40"
        >
          {busy === "reddit" ? "Mining…" : "Mine Reddit reactions"}
        </button>
      </div>

      <h2 className="mt-10 font-serif-display text-2xl font-semibold text-ink">Story connections</h2>
      <p className="mt-1 text-sm text-muted">
        Typed edges between stories: the engine proposes, an LLM batch reviews,
        and your verdicts are final. Dismissed pairs never render again; retyped
        pairs show with your reason.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          onClick={() => act("edges-confirm", { limit: 6 }, "edges-confirm")}
          disabled={busy === "edges-confirm"}
          className="rounded-md border border-gold/50 bg-gold/10 px-4 py-2 text-[13px] font-semibold text-ink hover:bg-gold/20 disabled:opacity-40"
        >
          {busy === "edges-confirm" ? "Reviewing…" : "Run LLM edge review (6 pairs)"}
        </button>
        <button
          onClick={() => act("edges-reviews", {}, "edges-reviews")}
          disabled={busy === "edges-reviews"}
          className="rounded-md border border-rule bg-surface px-4 py-2 text-[13px] font-semibold text-ink hover:bg-surface-2 disabled:opacity-40"
        >
          {busy === "edges-reviews" ? "Loading…" : "Load review log"}
        </button>
        {edgeStats ? (
          <span className="self-center text-[12px] text-muted">
            {edgeStats.total} reviewed · {edgeStats.llm} by LLM · {edgeStats.admin} by admin · {edgeStats.dismissed} dismissed
          </span>
        ) : null}
      </div>

      {edgeReviews.length > 0 ? (
        <div className="paper-card mt-5 p-5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Review log (latest 100)</h3>
          <ul className="mt-2 space-y-2">
            {edgeReviews.map((r) => (
              <li key={`${r.from}→${r.to}`} className="flex items-start justify-between gap-3 rounded-md border border-rule bg-surface px-3 py-2">
                <div className="min-w-0">
                  <p className="truncate font-mono text-[11px] text-muted">{r.from} → {r.to}</p>
                  <p className="text-[12.5px] text-ink">
                    {r.type ?? <span className="text-rose-600">dismissed</span>}
                    <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted">{r.verifiedBy}</span>
                    {r.note ? <span className="ml-2 text-[11.5px] text-ink-soft">{r.note}</span> : null}
                  </p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    onClick={() => act("edge-review", { from: r.from, to: r.to, type: null }, `dismiss-${r.to}`)}
                    className="rounded border border-rule px-2 py-1 text-[10.5px] text-muted hover:border-rose-500/50 hover:text-rose-600"
                  >
                    Dismiss
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {runLog.length > 0 ? (
        <div className="paper-card mt-5 p-5">
          <h3 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted">Run log</h3>
          <ul className="mt-2 space-y-1 font-mono text-[11.5px] text-ink-soft">
            {runLog.map((line, i) => (
              <li key={i}>· {line}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {toast ? (
        <div
          className={`fixed bottom-6 right-6 rounded-md border px-4 py-3 text-[13px] shadow-lg ${
            toast.kind === "ok" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-800" : "border-rose-500/40 bg-rose-500/10 text-rose-800"
          }`}
        >
          {toast.text}
        </div>
      ) : null}
    </div>
  );
}
