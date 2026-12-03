"use client";

import { useState } from "react";
import type { AdSenseConfig } from "@/lib/adsense";

export function AdSensePanel({
  initial,
  initialAdsTxt,
}: {
  initial: AdSenseConfig;
  initialAdsTxt: string;
}) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const [clientId, setClientId] = useState(initial.clientId);
  const [autoAds, setAutoAds] = useState(initial.autoAds);
  const [leaderboard, setLeaderboard] = useState(initial.slots.leaderboard);
  const [inFeed, setInFeed] = useState(initial.slots.inFeed);
  const [articleFooter, setArticleFooter] = useState(initial.slots.articleFooter);
  const [adsTxt, setAdsTxt] = useState(initialAdsTxt);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await fetch("/api/admin/adsense", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          enabled,
          clientId,
          autoAds,
          slots: {
            leaderboard,
            inFeed,
            articleFooter,
          },
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        config?: AdSenseConfig;
        adsTxt?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error ?? `HTTP ${res.status}`);
        return;
      }
      if (data.config) {
        setEnabled(data.config.enabled);
        setClientId(data.config.clientId);
        setAutoAds(data.config.autoAds);
        setLeaderboard(data.config.slots.leaderboard);
        setInFeed(data.config.slots.inFeed);
        setArticleFooter(data.config.slots.articleFooter);
      }
      if (data.adsTxt) setAdsTxt(data.adsTxt);
      setMessage(
        data.config?.enabled
          ? `Google AdSense active for ${data.config.clientId} — /ads.txt and <head> verification script are live.`
          : "AdSense settings saved (currently paused / awaiting Publisher ID).",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="paper-card mt-8 p-6" data-testid="adsense-admin-panel">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
            Monetization · Google AdSense (Ads by Google)
          </div>
          <h2 className="mt-1.5 font-serif-display text-2xl font-semibold text-ink">
            Google AdSense &amp; /ads.txt Control
          </h2>
          <p className="mt-1 max-w-2xl text-[13px] leading-6 text-ink-soft">
            Paste your Google AdSense Publisher ID (<code className="text-xs text-ink">ca-pub-XXXXXXXXXXXXXXXX</code>)
            to instantly activate <code className="text-xs text-ink">/ads.txt</code>,{" "}
            <code className="text-xs text-ink">google-adsense-account</code> site verification, Auto Ads,
            and editorial placements on <code className="text-xs text-ink">/trends</code>,{" "}
            <code className="text-xs text-ink">/ideas</code>, and story briefs — with zero redeploy.
            Empty slots stay hidden automatically.
          </p>
        </div>
        <span
          className={`rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] ${
            enabled && clientId
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
              : "border-rule bg-surface-2 text-muted"
          }`}
        >
          {enabled && clientId ? "Active" : "Awaiting ca-pub ID"}
        </span>
      </div>

      <form onSubmit={handleSave} className="mt-5 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label
              htmlFor="adsense-client-id"
              className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-muted"
            >
              Google AdSense Publisher ID
            </label>
            <input
              id="adsense-client-id"
              type="text"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
              placeholder="ca-pub-1234567890123456"
              className="mt-1.5 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
            />
          </div>

          <div className="flex flex-col justify-end gap-2.5 pb-1">
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 accent-[#d4a64a]"
              />
              <span>Enable Google AdSense on insights.navigatorslab.com</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-ink-soft">
              <input
                type="checkbox"
                checked={autoAds}
                onChange={(e) => setAutoAds(e.target.checked)}
                className="h-4 w-4 accent-[#d4a64a]"
              />
              <span>Allow Google Auto Ads (works immediately with just your Publisher ID)</span>
            </label>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="adsense-slot-leaderboard"
              className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted"
            >
              Trends / Leaderboard Slot ID (optional)
            </label>
            <input
              id="adsense-slot-leaderboard"
              type="text"
              value={leaderboard}
              onChange={(e) => setLeaderboard(e.target.value)}
              placeholder="e.g. 1234567890"
              className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-xs text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="adsense-slot-infeed"
              className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted"
            >
              Ideas Board Slot ID (optional)
            </label>
            <input
              id="adsense-slot-infeed"
              type="text"
              value={inFeed}
              onChange={(e) => setInFeed(e.target.value)}
              placeholder="e.g. 2345678901"
              className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-xs text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="adsense-slot-footer"
              className="block text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted"
            >
              Story Brief Footer Slot ID (optional)
            </label>
            <input
              id="adsense-slot-footer"
              type="text"
              value={articleFooter}
              onChange={(e) => setArticleFooter(e.target.value)}
              placeholder="e.g. 3456789012"
              className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-xs text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="submit"
            disabled={saving}
            className="gold-gradient rounded-sm px-4 py-2.5 text-xs font-semibold text-navy-deep transition hover:-translate-y-0.5 disabled:opacity-50"
          >
            {saving ? "Saving…" : "Save AdSense Configuration"}
          </button>
          <a
            href="/ads.txt"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-gold underline decoration-gold/50 underline-offset-4 hover:text-ink"
          >
            Verify /ads.txt live ↗
          </a>
        </div>

        {message ? (
          <p className="text-xs font-medium text-emerald-600 dark:text-emerald-300">{message}</p>
        ) : null}
        {error ? <p className="text-xs font-medium text-red-400">{error}</p> : null}

        <div className="rounded-sm border border-rule bg-surface-2 p-3">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
            Current /ads.txt output
          </div>
          <pre className="mt-1 overflow-x-auto font-mono text-[11.5px] text-ink-soft">{adsTxt}</pre>
        </div>
      </form>
    </section>
  );
}
