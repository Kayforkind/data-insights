"use client";

import Link from "next/link";
import { useState } from "react";
import type { DailyExecutiveDigest } from "@/lib/dailyDigest";

async function copyClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      return true;
    } catch {
      return false;
    }
  }
}

export function DailyDigestPanel({ digest }: { digest: DailyExecutiveDigest }) {
  const [copied, setCopied] = useState<"email" | "social" | null>(null);

  async function handleCopy(kind: "email" | "social") {
    const payload = kind === "email" ? digest.emailMarkdown : digest.socialDraft;
    if (await copyClipboard(payload)) {
      setCopied(kind);
      setTimeout(() => setCopied((prev) => (prev === kind ? null : prev)), 2200);
    }
  }

  return (
    <section
      className="paper-card p-6"
      data-testid="daily-digest-panel"
      aria-label="Daily Executive Digest and Founder Distribution Pack"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-3">
        <div>
          <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-gold">
            Daily Executive Digest &amp; Founder Distribution Pack · {digest.dateIso}
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
            1-Click Newsletter &amp; Social Pack
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy("email")}
            data-testid="copy-email-digest"
            className="gold-gradient rounded-sm px-3.5 py-2 text-xs font-semibold text-navy-deep transition hover:brightness-105"
          >
            {copied === "email" ? "✓ Copied Email Digest" : "⧉ Copy Email Digest (Markdown)"}
          </button>
          <button
            type="button"
            onClick={() => handleCopy("social")}
            data-testid="copy-social-draft"
            className="rounded-sm border border-gold/50 bg-gold/10 px-3.5 py-2 text-xs font-semibold text-gold transition hover:bg-gold/20"
          >
            {copied === "social" ? "✓ Copied Social Draft" : "⧉ Copy X / LinkedIn Draft"}
          </button>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        {/* Top 3 Cross-Desk Signals */}
        <div className="rounded-sm border border-rule bg-surface-2/40 p-4 lg:col-span-2">
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
            Top 3 Cross-Desk Signals
          </div>
          {digest.topSignals.length === 0 ? (
            <p className="mt-2 text-xs text-muted">Awaiting archived signals.</p>
          ) : (
            <ol className="mt-2.5 space-y-3">
              {digest.topSignals.map((sig, idx) => (
                <li key={sig.id} className="border-b border-rule/60 pb-2.5 last:border-b-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <Link
                      href={`/story/${sig.id}`}
                      className="text-sm font-semibold leading-snug text-ink hover:text-gold"
                    >
                      <span className="tnum mr-1.5 text-gold">{idx + 1}.</span>
                      [{sig.desk}] {sig.title}
                    </Link>
                    <span className="tnum shrink-0 text-[11px] font-semibold text-gold">
                      Impact {sig.impactScore}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    <strong className="text-ink-soft">Evidence:</strong> {sig.whatWeLookedAt}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-ink-soft">
                    <strong className="text-emerald-400">Move:</strong> {sig.builderMove}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </div>

        {/* #1 Conviction Idea + #1 Global Trend */}
        <div className="space-y-4">
          <div className="rounded-sm border border-emerald-500/25 bg-emerald-500/[0.04] p-4">
            <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-400">
              <span>#1 Conviction Idea</span>
              {digest.topIdea ? (
                <span className="tnum">{digest.topIdea.conviction}/99</span>
              ) : null}
            </div>
            {digest.topIdea ? (
              <>
                <Link
                  href="/ideas"
                  className="mt-1.5 block text-sm font-semibold text-ink hover:text-gold"
                >
                  {digest.topIdea.title}
                </Link>
                <p className="mt-1 text-xs leading-5 text-ink-soft">
                  {digest.topIdea.whyItCanSucceed}
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-xs text-muted">No venture ideas generated yet.</p>
            )}
          </div>

          <div className="rounded-sm border border-gold/25 bg-gold/[0.04] p-4">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
              #1 Global Wire Trend
            </div>
            {digest.topTrend ? (
              <>
                <Link
                  href={`/trends/${encodeURIComponent(digest.topTrend.key)}?geo=global`}
                  className="mt-1.5 block text-sm font-semibold text-ink hover:text-gold"
                >
                  {digest.topTrend.title}
                </Link>
                <p className="mt-1 line-clamp-3 text-xs leading-5 text-ink-soft">
                  {digest.topTrend.analysis}
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-xs text-muted">Global board compiling.</p>
            )}
          </div>
        </div>
      </div>

      <details className="mt-4 rounded-sm border border-rule bg-surface-2/50 px-4 py-2.5">
        <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-[0.16em] text-muted hover:text-ink">
          Inspect Ready-to-Send Markdown &amp; Social Copy ▾
        </summary>
        <div className="mt-3 grid gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-gold">
              Email Newsletter Markdown
            </div>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-sm border border-rule bg-background p-3 font-mono text-[11px] leading-5 text-ink-soft">
              {digest.emailMarkdown}
            </pre>
          </div>
          <div>
            <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-gold">
              X / LinkedIn Distribution Draft
            </div>
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-sm border border-rule bg-background p-3 font-mono text-[11px] leading-5 text-ink-soft">
              {digest.socialDraft}
            </pre>
          </div>
        </div>
      </details>
    </section>
  );
}
