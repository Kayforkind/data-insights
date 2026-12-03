"use client";

import Link from "next/link";
import Script from "next/script";
import { type FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LaunchCategory, LaunchPostType, PublicProductLaunch } from "@/lib/productLaunches";

export type LaunchFeedTab = "top" | "new" | "show" | "ask" | "links";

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

function relativeAge(createdAt: number, refMs: number): string {
  const diffMin = Math.max(1, Math.round((refMs - createdAt) / 60_000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 48) return `${diffHours}h ago`;
  return `${Math.round(diffHours / 24)}d ago`;
}

const FEED_TABS: { id: LaunchFeedTab; label: string }[] = [
  { id: "top", label: "top" },
  { id: "new", label: "new" },
  { id: "show", label: "show" },
  { id: "ask", label: "ask" },
  { id: "links", label: "links" },
];

const POST_TYPE_OPTIONS: { id: LaunchPostType; label: string; hint: string }[] = [
  { id: "show", label: "Show NI (Launch)", hint: "Product, open-source repo, or tool demo" },
  { id: "link", label: "Share Link", hint: "Engineering post, paper, benchmark, or news" },
  { id: "ask", label: "Ask NI", hint: "Question or discussion thread (URL optional)" },
];

export function LaunchBoard({
  initialLaunches,
  categories,
  sitekey,
  initialTab = "top",
  isAdmin = false,
  renderedAt,
}: {
  initialLaunches: PublicProductLaunch[];
  categories: readonly LaunchCategory[];
  sitekey: string;
  initialTab?: LaunchFeedTab;
  isAdmin?: boolean;
  renderedAt: number;
}) {
  const [launches, setLaunches] = useState<PublicProductLaunch[]>(initialLaunches);
  const [activeTab, setActiveTab] = useState<LaunchFeedTab>(initialTab);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [showMobileComposer, setShowMobileComposer] = useState(false);

  // Submission form state
  const [postType, setPostType] = useState<LaunchPostType>("show");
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

  // Voting & admin moderation state
  const [votingId, setVotingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [voteNotice, setVoteNotice] = useState<string | null>(null);

  // Separate explicit Turnstile widgets & tokens for submit vs vote
  const [submitToken, setSubmitToken] = useState("");
  const [voteToken, setVoteToken] = useState("");
  const submitContainerRef = useRef<HTMLDivElement>(null);
  const voteContainerRef = useRef<HTMLDivElement>(null);
  const submitWidgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const voteWidgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const composerRef = useRef<HTMLElement>(null);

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
  }, [renderWidgets, showMobileComposer]);

  const visibleLaunches = useMemo(() => {
    let list = launches;
    if (activeTab === "show") list = list.filter((i) => i.postType === "show");
    else if (activeTab === "ask") list = list.filter((i) => i.postType === "ask");
    else if (activeTab === "links") list = list.filter((i) => i.postType === "link");

    if (selectedCategory !== "All") {
      list = list.filter((i) => i.category === selectedCategory);
    }

    if (activeTab === "new") {
      return [...list].sort((a, b) => b.createdAt - a.createdAt);
    }
    return [...list].sort(
      (a, b) => b.hnScore - a.hnScore || b.votes - a.votes || b.createdAt - a.createdAt,
    );
  }, [launches, activeTab, selectedCategory]);

  async function handleVote(item: PublicProductLaunch) {
    if (item.votedByMe || votingId) return;
    setVoteNotice(null);
    if (sitekey && !voteToken) {
      setVoteNotice("Finishing anti-bot check — click ▲ again in a second.");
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
          prev.map((row) =>
            row.id === item.id ? { ...row, votes: data.votes!, votedByMe: true } : row,
          ),
        );
      } else if (data.alreadyVoted) {
        setLaunches((prev) =>
          prev.map((row) =>
            row.id === item.id
              ? { ...row, votes: data.votes ?? row.votes, votedByMe: true }
              : row,
          ),
        );
        setVoteNotice("Already upvoted from this IP (limit: 1 vote per IP).");
      } else {
        setVoteNotice(data.error ?? "Could not record upvote right now.");
      }
    } catch {
      setVoteNotice("Could not reach the server — try upvoting again.");
    } finally {
      setVotingId(null);
      setVoteToken("");
      if (voteWidgetIdRef.current !== null && window.turnstile) {
        window.turnstile.reset(voteWidgetIdRef.current);
      }
    }
  }

  async function handleAdminDelete(id: string) {
    if (!isAdmin || deletingId) return;
    setDeletingId(id);
    try {
      const res = await fetch(`/api/launch/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (res.ok) {
        setLaunches((prev) => prev.filter((item) => item.id !== id));
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);
    setFormSuccess(null);

    if (sitekey && !submitToken) {
      setFormError("Please complete the Cloudflare anti-bot verification first.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/launch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          postType,
          productName,
          tagline,
          productUrl: postType === "ask" && !productUrl.trim() ? "" : productUrl,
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
        setFormError(data.error ?? "Could not publish post — please check your fields.");
        return;
      }

      setLaunches((prev) => [data.launch!, ...prev]);
      setActiveTab("new");
      setFormSuccess(`Published "${data.launch.productName}" to the feed.`);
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

  const jumpToComposer = () => {
    setShowMobileComposer(true);
    window.setTimeout(() => {
      composerRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
  };

  return (
    <>
      {sitekey ? (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={renderWidgets}
        />
      ) : null}

      <div className="mx-auto max-w-7xl px-5 py-6 sm:px-8">
        {/* Classic HN-style compact navigation strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-gold/35 bg-navy-deep px-4 py-2.5 text-white">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="mr-1.5 rounded-sm bg-gold px-1.5 py-0.5 font-mono text-[10.5px] font-bold text-navy-deep">
              NI
            </span>
            {FEED_TABS.map((tab, i) => {
              const active = activeTab === tab.id;
              return (
                <span key={tab.id} className="inline-flex items-center">
                  {i > 0 ? <span className="mx-1 text-white/25">|</span> : null}
                  <button
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-pressed={active}
                    className={`rounded-sm px-2 py-0.5 font-mono text-xs transition ${
                      active
                        ? "bg-gold/20 font-semibold text-gold"
                        : "text-white/75 hover:text-gold"
                    }`}
                  >
                    {tab.label}
                  </button>
                </span>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter feed by category"
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="rounded-sm border border-white/20 bg-white/[0.06] px-2.5 py-1 text-xs text-white focus:border-gold focus:outline-none"
            >
              <option value="All" className="bg-navy-deep text-white">
                All topics ({launches.length})
              </option>
              {categories.map((cat) => (
                <option key={cat} value={cat} className="bg-navy-deep text-white">
                  {cat}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={jumpToComposer}
              className="gold-gradient rounded-sm px-3 py-1 text-xs font-semibold text-navy-deep transition hover:brightness-105"
            >
              + Submit
            </button>
          </div>
        </div>

        <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.55fr)_minmax(340px,1fr)] lg:items-start">
          {/* Left: Dense Hacker News–style ranked feed */}
          <section aria-label="Community feed">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-muted">
              <span className="tnum">
                Showing {visibleLaunches.length}{" "}
                {visibleLaunches.length === 1 ? "post" : "posts"} ·{" "}
                {activeTab === "new" ? "newest first" : "ranked by upvotes + recency"}
              </span>
              <div ref={voteContainerRef} />
            </div>

            {voteNotice ? (
              <p
                role="status"
                className="mb-3 rounded-sm border border-gold/40 bg-gold/[0.08] px-3 py-2 text-xs text-ink"
              >
                {voteNotice}
              </p>
            ) : null}

            {visibleLaunches.length === 0 ? (
              <div className="paper-card p-8 text-center text-sm text-muted">
                No posts in this view yet — submit the first one using the composer.
              </div>
            ) : (
              <ol className="paper-card divide-y divide-rule/75 overflow-hidden">
                {visibleLaunches.map((item, idx) => {
                  const isExternal = Boolean(item.productUrl);
                  const typeLabel =
                    item.postType === "ask"
                      ? "Ask NI"
                      : item.postType === "show"
                        ? "Show NI"
                        : null;
                  return (
                    <li
                      key={item.id}
                      className="flex items-start gap-2.5 px-4 py-3.5 transition hover:bg-surface-2/40 sm:gap-3"
                    >
                      {/* Rank + ▲ Upvote gutter (classic HN) */}
                      <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                        <span className="tnum w-6 text-right font-mono text-xs text-muted">
                          {idx + 1}.
                        </span>
                        <button
                          type="button"
                          onClick={() => handleVote(item)}
                          disabled={item.votedByMe || votingId === item.id}
                          aria-pressed={item.votedByMe}
                          aria-label={`Upvote ${item.productName}`}
                          title={
                            item.votedByMe
                              ? "Upvoted from this IP"
                              : "Upvote (1 vote per IP)"
                          }
                          className={`flex h-6 w-6 items-center justify-center rounded-sm border text-[11px] leading-none transition ${
                            item.votedByMe
                              ? "border-gold bg-gold/20 text-gold"
                              : "border-transparent text-muted hover:border-gold/50 hover:text-gold disabled:opacity-50"
                          }`}
                        >
                          ▲
                        </button>
                      </div>

                      {/* Title + domain + 1-line summary + HN subtext */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                          {typeLabel ? (
                            <span
                              className={`rounded-sm px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] ${
                                item.postType === "ask"
                                  ? "bg-indigo/15 text-indigo"
                                  : "bg-gold/15 text-gold"
                              }`}
                            >
                              {typeLabel}
                            </span>
                          ) : null}
                          {isExternal ? (
                            <a
                              href={item.productUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[15.5px] font-semibold leading-snug text-ink transition hover:text-gold"
                            >
                              {item.productName}
                            </a>
                          ) : (
                            <Link
                              href={`/launch/${item.id}`}
                              className="text-[15.5px] font-semibold leading-snug text-ink transition hover:text-gold"
                            >
                              {item.productName}
                            </Link>
                          )}
                          {item.domain ? (
                            <span className="font-mono text-[11.5px] text-muted">
                              ({item.domain})
                            </span>
                          ) : null}
                        </div>

                        {item.tagline ? (
                          <p className="mt-1 line-clamp-2 text-[13px] leading-5 text-ink-soft">
                            {item.tagline}
                          </p>
                        ) : null}

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-muted">
                          <span className="tnum font-medium text-ink-soft">
                            {item.votes} {item.votes === 1 ? "point" : "points"}
                          </span>
                          <span>by {item.founderName}</span>
                          {item.verifiedDomain && item.companyDomain ? (
                            <span
                              className="rounded-sm border border-gold/30 bg-gold/[0.08] px-1.5 py-0.2 font-mono text-[10px] text-gold"
                              title="Verified company email domain"
                            >
                              @{item.companyDomain}
                            </span>
                          ) : null}
                          <span className="tnum" suppressHydrationWarning>
                            {relativeAge(item.createdAt, renderedAt)}
                          </span>
                          <span>|</span>
                          <span>{item.category}</span>
                          <span>|</span>
                          <Link
                            href={`/launch/${item.id}`}
                            className="font-medium text-indigo underline decoration-gold/40 underline-offset-4 transition hover:text-gold"
                          >
                            {item.commentCount === 0
                              ? "discuss"
                              : `${item.commentCount} ${item.commentCount === 1 ? "comment" : "comments"}`}
                          </Link>
                          {isAdmin ? (
                            <>
                              <span>|</span>
                              <button
                                type="button"
                                disabled={deletingId === item.id}
                                onClick={() => handleAdminDelete(item.id)}
                                className="text-red-400 underline underline-offset-2 hover:text-red-300 disabled:opacity-50"
                              >
                                {deletingId === item.id ? "removing…" : "remove"}
                              </button>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Right: HN-Style Community Post & Product Launch Composer */}
          <aside
            ref={composerRef}
            className={`paper-card border-gold/30 p-5 lg:sticky lg:top-24 ${
              showMobileComposer ? "block" : "block"
            }`}
          >
            <div className="text-[10.5px] font-medium uppercase tracking-[0.22em] text-gold">
              Submit to the Feed
            </div>
            <h2 className="mt-1 font-serif-display text-2xl font-semibold tracking-tight text-ink">
              Post a launch, link, or question
            </h2>
            <p className="mt-1.5 text-[12.5px] leading-5 text-muted">
              Verified company emails earn a gold{" "}
              <span className="font-mono text-[11px] text-ink-soft">@domain</span> badge. Strictly
              family-safe: porn, adult/NSFW, escort, and spam links are automatically blocked.
            </p>

            {/* Segmented post-type picker */}
            <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-sm border border-rule bg-surface-2 p-1">
              {POST_TYPE_OPTIONS.map((opt) => {
                const active = postType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setPostType(opt.id);
                      setFormError(null);
                    }}
                    className={`rounded-sm px-2 py-1.5 text-[11.5px] font-semibold transition ${
                      active
                        ? "bg-gold text-navy-deep"
                        : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11.5px] text-muted">
              {POST_TYPE_OPTIONS.find((o) => o.id === postType)?.hint}
            </p>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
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
                  {postType === "ask"
                    ? "Question / Discussion Title"
                    : postType === "link"
                      ? "Headline"
                      : "Product / Project Title"}{" "}
                  <span className="text-gold">*</span>
                </label>
                <input
                  id="launch-name"
                  type="text"
                  required
                  minLength={postType === "ask" ? 8 : postType === "link" ? 5 : 2}
                  maxLength={140}
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder={
                    postType === "ask"
                      ? "Ask NI: What tools saved your team the most time this quarter?"
                      : postType === "link"
                        ? "Zero-copy WebAssembly JSON parser benchmark (2026)"
                        : "Acme Copilot — local-first Postgres schema diffs"
                  }
                  className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="launch-url"
                    className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
                  >
                    {postType === "ask" ? "URL (optional)" : "URL (https://)"}{" "}
                    {postType !== "ask" ? <span className="text-gold">*</span> : null}
                  </label>
                  <input
                    id="launch-url"
                    type="url"
                    required={postType !== "ask"}
                    value={productUrl}
                    onChange={(e) => setProductUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="launch-category"
                    className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
                  >
                    Topic <span className="text-gold">*</span>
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

              {postType === "show" ? (
                <div>
                  <label
                    htmlFor="launch-tagline"
                    className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
                  >
                    One-line summary
                  </label>
                  <input
                    id="launch-tagline"
                    type="text"
                    maxLength={140}
                    value={tagline}
                    onChange={(e) => setTagline(e.target.value)}
                    placeholder="What it does in one crisp sentence"
                    className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
                  />
                </div>
              ) : null}

              <div>
                <label
                  htmlFor="launch-desc"
                  className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
                >
                  {postType === "link"
                    ? "Why it matters (optional)"
                    : postType === "ask"
                      ? "Discussion details (15–2000 chars)"
                      : "Details & tech stack (15–1200 chars)"}{" "}
                  {postType !== "link" ? <span className="text-gold">*</span> : null}
                </label>
                <textarea
                  id="launch-desc"
                  required={postType !== "link"}
                  minLength={postType === "link" ? 0 : 15}
                  maxLength={postType === "ask" ? 2000 : 1200}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={
                    postType === "ask"
                      ? "Share context, constraints, and what you've tried so builders can give concrete answers."
                      : postType === "link"
                        ? "Optional takeaway or excerpt why builders should read this."
                        : "Explain what problem you built this for, how it works under the hood, and what feedback you want."
                  }
                  className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="launch-founder"
                    className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
                  >
                    Your name / handle <span className="text-gold">*</span>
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
                    Email (kept private) <span className="text-gold">*</span>
                  </label>
                  <input
                    id="launch-email"
                    type="email"
                    required
                    value={founderEmail}
                    onChange={(e) => setFounderEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
                  />
                </div>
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
                {submitting
                  ? "Publishing…"
                  : postType === "show"
                    ? "Publish Show NI →"
                    : postType === "ask"
                      ? "Post Ask NI →"
                      : "Share Link →"}
              </button>
            </form>
          </aside>
        </div>
      </div>
    </>
  );
}
