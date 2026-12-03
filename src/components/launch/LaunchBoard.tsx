"use client";

import Script from "next/script";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { LaunchCategory, PublicProductLaunch } from "@/lib/productLaunches";

type TurnstileWidgetId = string;
interface TurnstileRenderOptions {
  sitekey: string;
  action: string;
  theme?: "dark" | "light" | "auto";
  appearance?: "always" | "execute" | "interaction-only";
  callback: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: () => void;
}
interface TurnstileApi {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => TurnstileWidgetId;
  reset: (widgetId: TurnstileWidgetId) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export function LaunchBoard({
  initialLaunches,
  categories,
  sitekey,
}: {
  initialLaunches: PublicProductLaunch[];
  categories: readonly LaunchCategory[];
  sitekey: string;
}) {
  const [launches, setLaunches] = useState<PublicProductLaunch[]>(initialLaunches);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");

  // Submission form state
  const [productName, setProductName] = useState("");
  const [tagline, setTagline] = useState("");
  const [productUrl, setProductUrl] = useState("");
  const [category, setCategory] = useState<LaunchCategory>(categories[0]);
  const [founderName, setFounderName] = useState("");
  const [founderEmail, setFounderEmail] = useState("");
  const [description, setDescription] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Voting state
  const [votingId, setVotingId] = useState<string | null>(null);
  const [voteNotice, setVoteNotice] = useState<string | null>(null);

  // Separate explicit Turnstile widgets & tokens for submit vs vote
  const [submitToken, setSubmitToken] = useState("");
  const [voteToken, setVoteToken] = useState("");
  const submitContainerRef = useRef<HTMLDivElement>(null);
  const voteContainerRef = useRef<HTMLDivElement>(null);
  const submitWidgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const voteWidgetIdRef = useRef<TurnstileWidgetId | null>(null);

  const renderWidgets = useCallback(() => {
    if (!sitekey || !window.turnstile) return;
    if (submitContainerRef.current && submitWidgetIdRef.current === null) {
      submitWidgetIdRef.current = window.turnstile.render(submitContainerRef.current, {
        sitekey,
        action: "launch_submit",
        theme: "dark",
        callback: (t) => setSubmitToken(t),
        "expired-callback": () => setSubmitToken(""),
        "error-callback": () => setSubmitToken(""),
      });
    }
    if (voteContainerRef.current && voteWidgetIdRef.current === null) {
      voteWidgetIdRef.current = window.turnstile.render(voteContainerRef.current, {
        sitekey,
        action: "launch_vote",
        theme: "dark",
        appearance: "interaction-only",
        callback: (t) => setVoteToken(t),
        "expired-callback": () => setVoteToken(""),
        "error-callback": () => setVoteToken(""),
      });
    }
  }, [sitekey]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.turnstile) {
      renderWidgets();
    }
  }, [renderWidgets]);

  const visibleLaunches =
    selectedCategory === "All"
      ? launches
      : launches.filter((item) => item.category === selectedCategory);

  async function handleVote(item: PublicProductLaunch) {
    if (item.votedByMe || votingId) return;
    setVoteNotice(null);
    if (!voteToken) {
      setVoteNotice("Finishing anti-bot check — please click Upvote again in a moment.");
      if (voteWidgetIdRef.current !== null && window.turnstile) {
        window.turnstile.reset(voteWidgetIdRef.current);
      }
      return;
    }

    setVotingId(item.id);
    try {
      const res = await fetch(`/api/launch/${encodeURIComponent(item.id)}/vote`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turnstileToken: voteToken }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        votes?: number;
        alreadyVoted?: boolean;
        error?: string;
      };
      if (res.ok && data.ok && typeof data.votes === "number") {
        setLaunches((prev) =>
          prev
            .map((row) =>
              row.id === item.id ? { ...row, votes: data.votes!, votedByMe: true } : row,
            )
            .sort((a, b) => b.votes - a.votes || b.createdAt - a.createdAt),
        );
      } else if (data.alreadyVoted) {
        setLaunches((prev) =>
          prev.map((row) =>
            row.id === item.id
              ? { ...row, votes: data.votes ?? row.votes, votedByMe: true }
              : row,
          ),
        );
        setVoteNotice("Already counted — limit is 1 vote per IP for each product.");
      } else {
        setVoteNotice(data.error ?? "Could not record vote right now.");
      }
    } catch {
      setVoteNotice("Could not reach the server — try voting again.");
    } finally {
      setVotingId(null);
      setVoteToken("");
      if (voteWidgetIdRef.current !== null && window.turnstile) {
        window.turnstile.reset(voteWidgetIdRef.current);
      }
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);
    setFormSuccess(null);

    if (!submitToken) {
      setFormError("Please complete the Cloudflare anti-bot verification first.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName,
          tagline,
          productUrl,
          category,
          founderName,
          founderEmail,
          description,
          website: honeypot,
          turnstileToken: submitToken,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        launch?: PublicProductLaunch;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.launch) {
        setFormError(data.error ?? "Could not submit your product — please check all fields.");
        return;
      }

      setLaunches((prev) =>
        [data.launch!, ...prev].sort((a, b) => b.votes - a.votes || b.createdAt - a.createdAt),
      );
      setFormSuccess(
        `${data.launch.productName} is now live on the board under @${data.launch.companyDomain}.`,
      );
      setProductName("");
      setTagline("");
      setProductUrl("");
      setFounderName("");
      setFounderEmail("");
      setDescription("");
      setHoneypot("");
    } catch {
      setFormError("Could not reach the server — please try again.");
    } finally {
      setSubmitting(false);
      setSubmitToken("");
      if (submitWidgetIdRef.current !== null && window.turnstile) {
        window.turnstile.reset(submitWidgetIdRef.current);
      }
    }
  }

  return (
    <>
      {sitekey ? (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={renderWidgets}
        />
      ) : null}

      <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(340px,1fr)] lg:items-start">
        {/* Left: Ranked Founder Product Board */}
        <section aria-label="Launched products">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {["All", ...categories].map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`rounded-full border px-3 py-1 text-[11.5px] font-medium transition ${
                      active
                        ? "border-gold bg-gold/15 text-gold"
                        : "border-rule bg-surface text-muted hover:border-gold/50 hover:text-ink"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
            <span className="tnum text-xs text-muted">
              {visibleLaunches.length} {visibleLaunches.length === 1 ? "product" : "products"}
            </span>
          </div>

          {/* Dedicated interaction-only Turnstile container for per-IP voting */}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted">
            <span>
              Upvotes are strictly capped at <strong className="text-ink-soft">1 vote per IP</strong>{" "}
              and verified via Cloudflare Turnstile.
            </span>
            <div ref={voteContainerRef} />
          </div>

          {voteNotice ? (
            <p
              role="status"
              className="mt-3 rounded-sm border border-gold/40 bg-gold/[0.08] px-3 py-2 text-xs text-ink"
            >
              {voteNotice}
            </p>
          ) : null}

          <div className="mt-4 space-y-4">
            {visibleLaunches.length === 0 ? (
              <div className="paper-card p-8 text-center text-sm text-muted">
                No launches in <strong>{selectedCategory}</strong> yet — submit yours on the right.
              </div>
            ) : (
              visibleLaunches.map((item, idx) => (
                <article
                  key={item.id}
                  className="paper-card flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-4">
                    <span className="tnum shrink-0 pt-0.5 font-serif-display text-lg font-semibold text-gold/75">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <a
                          href={item.productUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-serif-display text-xl font-semibold tracking-tight text-ink underline decoration-gold/30 underline-offset-4 transition hover:text-gold"
                        >
                          {item.productName} ↗
                        </a>
                        <span className="rounded-full bg-surface-2 px-2.5 py-0.5 text-[10.5px] font-medium uppercase tracking-[0.12em] text-muted">
                          {item.category}
                        </span>
                      </div>
                      <p className="mt-1 text-[14px] font-medium leading-6 text-ink-soft">
                        {item.tagline}
                      </p>
                      <p className="mt-2 text-[13px] leading-6 text-muted">{item.description}</p>
                      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11.5px] text-muted">
                        <span>
                          Built by <strong className="text-ink-soft">{item.founderName}</strong>
                        </span>
                        <span className="rounded-sm border border-rule bg-surface-2 px-1.5 py-0.5 font-mono text-[10.5px] text-gold">
                          @{item.companyDomain}
                        </span>
                        <span className="tnum">
                          {new Date(item.createdAt).toISOString().slice(0, 10)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleVote(item)}
                    disabled={item.votedByMe || votingId === item.id}
                    aria-pressed={item.votedByMe}
                    title={
                      item.votedByMe
                        ? "Voted from this IP"
                        : "Upvote this product (1 vote per IP)"
                    }
                    className={`flex shrink-0 flex-row items-center justify-center gap-2 rounded-sm border px-4 py-2.5 text-center transition sm:min-w-[78px] sm:flex-col sm:gap-0.5 ${
                      item.votedByMe
                        ? "border-gold bg-gold/15 text-gold"
                        : "border-rule bg-surface-2 text-ink hover:border-gold hover:text-gold disabled:opacity-60"
                    }`}
                  >
                    <span className="text-xs leading-none" aria-hidden>
                      ▲
                    </span>
                    <span className="tnum text-base font-semibold leading-tight">
                      {item.votes.toLocaleString()}
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.14em] text-muted">
                      {item.votedByMe ? "Voted" : votingId === item.id ? "…" : "Vote"}
                    </span>
                  </button>
                </article>
              ))
            )}
          </div>
        </section>

        {/* Right: Submit Your Product Form (1 per business email + Turnstile) */}
        <aside className="paper-card border-gold/30 p-6 lg:sticky lg:top-24">
          <div className="text-[10.5px] font-medium uppercase tracking-[0.22em] text-gold">
            Founder Submission
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold tracking-tight text-ink">
            Submit your product
          </h2>
          <p className="mt-1.5 text-[13px] leading-5 text-muted">
            One product listing per verified business email (Gmail, Outlook, Yahoo, and disposable
            addresses are rejected). Your email stays private—only your{" "}
            <span className="font-mono text-xs text-ink-soft">@domain</span> is shown publicly.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
            {/* Hidden honeypot */}
            <div className="hidden" aria-hidden="true">
              <label htmlFor="launch-website">Leave blank</label>
              <input
                id="launch-website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            <div>
              <label
                htmlFor="launch-name"
                className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
              >
                Product name <span className="text-gold">*</span>
              </label>
              <input
                id="launch-name"
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Acme Copilot"
                className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="launch-tagline"
                className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
              >
                One-line tagline <span className="text-gold">*</span>
              </label>
              <input
                id="launch-tagline"
                type="text"
                required
                minLength={10}
                maxLength={120}
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                placeholder="Instant local-first schema diffs for Postgres teams"
                className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="launch-url"
                  className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
                >
                  Product URL (https://) <span className="text-gold">*</span>
                </label>
                <input
                  id="launch-url"
                  type="url"
                  required
                  value={productUrl}
                  onChange={(e) => setProductUrl(e.target.value)}
                  placeholder="https://yourproduct.com"
                  className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="launch-category"
                  className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
                >
                  Category <span className="text-gold">*</span>
                </label>
                <select
                  id="launch-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as LaunchCategory)}
                  className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink focus:border-gold focus:outline-none"
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="launch-founder"
                  className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
                >
                  Founder name <span className="text-gold">*</span>
                </label>
                <input
                  id="launch-founder"
                  type="text"
                  required
                  minLength={2}
                  maxLength={60}
                  value={founderName}
                  onChange={(e) => setFounderName(e.target.value)}
                  placeholder="Jordan Lee"
                  className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="launch-email"
                  className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
                >
                  Business email <span className="text-gold">*</span>
                </label>
                <input
                  id="launch-email"
                  type="email"
                  required
                  value={founderEmail}
                  onChange={(e) => setFounderEmail(e.target.value)}
                  placeholder="founder@yourcompany.com"
                  className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="launch-desc"
                className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
              >
                What it does &amp; why now (25–500 chars) <span className="text-gold">*</span>
              </label>
              <textarea
                id="launch-desc"
                required
                minLength={25}
                maxLength={500}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Explain concretely what your product solves, who uses it, and what makes it different."
                className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
            </div>

            <div>
              <div ref={submitContainerRef} />
            </div>

            {formError ? (
              <p role="alert" className="text-xs font-medium text-red-400">
                {formError}
              </p>
            ) : null}
            {formSuccess ? (
              <p
                role="status"
                className="rounded-sm border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-300"
              >
                {formSuccess}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={submitting || (Boolean(sitekey) && !submitToken)}
              className="gold-gradient w-full rounded-sm px-4 py-2.5 text-sm font-semibold text-navy-deep transition hover:brightness-105 disabled:opacity-60"
            >
              {submitting ? "Publishing launch…" : "Launch your product →"}
            </button>
          </form>
        </aside>
      </div>
    </>
  );
}
