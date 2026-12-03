"use client";

import { useState } from "react";
import type { IndexNowLedgerSummary } from "@/lib/instantIndex";

function fmtTime(ts: number | null): string {
  if (!ts) return "Not pushed yet";
  return new Date(ts).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function InstantIndexPanel({ initial }: { initial: IndexNowLedgerSummary }) {
  const [ledger, setLedger] = useState<IndexNowLedgerSummary>(initial);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function triggerPush(scope: "both" | "insights" | "root", force: boolean) {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/indexnow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope, force }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        insights?: { submitted: number; indexNowStatus: number | null; webSubStatus: number | null } | null;
        root?: { submitted: number; status: number | null } | null;
        ledger?: IndexNowLedgerSummary;
      };
      if (!res.ok) {
        setError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      if (data.ledger) setLedger(data.ledger);
      const parts: string[] = [];
      if (data.insights) {
        parts.push(
          `Insights: ${data.insights.submitted} URLs (IndexNow HTTP ${data.insights.indexNowStatus ?? "—"}, WebSub HTTP ${data.insights.webSubStatus ?? "—"})`,
        );
      }
      if (data.root) {
        parts.push(`Root navigatorslab.com: ${data.root.submitted} URLs (HTTP ${data.root.status ?? "—"})`);
      }
      setMessage(parts.join(" · ") || "Push completed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="paper-card mt-8 p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
            Instant Search Indexing · IndexNow + Google WebSub
          </div>
          <h2 className="mt-1.5 font-serif-display text-2xl font-semibold text-ink">
            Real-time crawler push
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] leading-6 text-ink-soft">
            New stories, scheduler ticks, and founder launches automatically ping IndexNow (Bing,
            ChatGPT Search, DuckDuckGo, Yandex) and Google&apos;s WebSub hub for{" "}
            <code className="text-xs text-ink">/feed.xml</code> +{" "}
            <code className="text-xs text-ink">/news-sitemap.xml</code>.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void triggerPush("both", false)}
            className="gold-gradient rounded-sm px-4 py-2.5 text-xs font-semibold text-navy-deep transition hover:-translate-y-0.5 disabled:opacity-50"
          >
            {busy ? "Pushing…" : "Push Insights + Root URLs Now"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void triggerPush("insights", true)}
            className="rounded-sm border border-rule bg-surface-2 px-3.5 py-2.5 text-xs font-medium text-ink transition hover:border-gold disabled:opacity-50"
          >
            Force Re-push Fresh 55
          </button>
        </div>
      </div>

      <dl className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-sm border border-rule bg-surface-2 p-3">
          <dt className="text-[10px] uppercase tracking-[0.14em] text-muted">Total URLs pushed</dt>
          <dd className="mt-1 font-serif-display text-2xl font-semibold text-ink tnum">
            {ledger.totalSubmitted.toLocaleString()}
          </dd>
          <p className="mt-0.5 text-[11px] text-muted tnum">
            {ledger.trackedUrls.toLocaleString()} tracked in dedupe ledger
          </p>
        </div>
        <div className="rounded-sm border border-rule bg-surface-2 p-3">
          <dt className="text-[10px] uppercase tracking-[0.14em] text-muted">Last IndexNow push</dt>
          <dd className="mt-1 text-sm font-semibold text-ink tnum">
            {ledger.lastIndexNowStatus ? `HTTP ${ledger.lastIndexNowStatus}` : "—"}
          </dd>
          <p className="mt-0.5 text-[11px] text-muted">{fmtTime(ledger.lastIndexNowAt)}</p>
        </div>
        <div className="rounded-sm border border-rule bg-surface-2 p-3">
          <dt className="text-[10px] uppercase tracking-[0.14em] text-muted">Last Google WebSub</dt>
          <dd className="mt-1 text-sm font-semibold text-ink tnum">
            {ledger.lastWebSubStatus ? `HTTP ${ledger.lastWebSubStatus}` : "—"}
          </dd>
          <p className="mt-0.5 text-[11px] text-muted">{fmtTime(ledger.lastWebSubAt)}</p>
        </div>
        <div className="rounded-sm border border-rule bg-surface-2 p-3">
          <dt className="text-[10px] uppercase tracking-[0.14em] text-muted">Verification endpoints</dt>
          <dd className="mt-1 flex flex-wrap gap-x-2.5 gap-y-1 text-[11.5px]">
            <a
              href={`/${ledger.key}.txt`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold underline decoration-gold/50 underline-offset-4"
            >
              Key .txt ↗
            </a>
            <a
              href="/news-sitemap.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold underline decoration-gold/50 underline-offset-4"
            >
              News Sitemap ↗
            </a>
            <a
              href="/feed.xml"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold underline decoration-gold/50 underline-offset-4"
            >
              RSS + Hub ↗
            </a>
          </dd>
        </div>
      </dl>

      {message ? (
        <p className="mt-4 rounded-sm border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="mt-4 rounded-sm border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-300">
          Push error: {error}
        </p>
      ) : null}
    </section>
  );
}
