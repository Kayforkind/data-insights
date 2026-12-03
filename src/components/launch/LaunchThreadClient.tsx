"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import type { LaunchComment, PublicProductLaunch } from "@/lib/productLaunches";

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

export function LaunchThreadClient({
  initialLaunch,
  initialComments,
  sitekey,
  isAdmin = false,
}: {
  initialLaunch: PublicProductLaunch;
  initialComments: LaunchComment[];
  sitekey: string;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [launch, setLaunch] = useState<PublicProductLaunch>(initialLaunch);
  const [comments, setComments] = useState<LaunchComment[]>(initialComments);

  const [author, setAuthor] = useState("");
  const [email, setEmail] = useState("");
  const [text, setText] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [voting, setVoting] = useState(false);

  const [commentToken, setCommentToken] = useState("");
  const [voteToken, setVoteToken] = useState("");
  const commentContainerRef = useRef<HTMLDivElement>(null);
  const voteContainerRef = useRef<HTMLDivElement>(null);
  const commentWidgetIdRef = useRef<TurnstileWidgetId | null>(null);
  const voteWidgetIdRef = useRef<TurnstileWidgetId | null>(null);

  const renderWidgets = useCallback(() => {
    if (!sitekey || !window.turnstile) return;
    if (commentContainerRef.current && commentWidgetIdRef.current === null) {
      commentWidgetIdRef.current = window.turnstile.render(commentContainerRef.current, {
        sitekey,
        action: "launch_comment",
        theme: "dark",
        callback: (t) => setCommentToken(t),
        "expired-callback": () => setCommentToken(""),
        "error-callback": () => setCommentToken(""),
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

  async function handleVote() {
    if (launch.votedByMe || voting) return;
    setNotice(null);
    if (sitekey && !voteToken) {
      setNotice("Finishing anti-bot check — click ▲ again in a moment.");
      if (voteWidgetIdRef.current !== null && window.turnstile) {
        window.turnstile.reset(voteWidgetIdRef.current);
      }
      return;
    }
    setVoting(true);
    try {
      const res = await fetch(`/api/launch/${encodeURIComponent(launch.id)}/vote`, {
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
        setLaunch((prev) => ({ ...prev, votes: data.votes!, votedByMe: true }));
      } else if (data.alreadyVoted) {
        setLaunch((prev) => ({ ...prev, votes: data.votes ?? prev.votes, votedByMe: true }));
        setNotice("Already upvoted from this IP (limit: 1 vote per IP).");
      } else {
        setNotice(data.error ?? "Could not record upvote.");
      }
    } catch {
      setNotice("Network error while upvoting.");
    } finally {
      setVoting(false);
      setVoteToken("");
      if (voteWidgetIdRef.current !== null && window.turnstile) {
        window.turnstile.reset(voteWidgetIdRef.current);
      }
    }
  }

  async function handleCommentSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setError(null);
    if (sitekey && !commentToken) {
      setError("Please complete the anti-bot check before posting.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/launch/${encodeURIComponent(launch.id)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author,
          email,
          text,
          website: honeypot,
          turnstileToken: commentToken,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        comment?: LaunchComment;
        commentCount?: number;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.comment) {
        setError(data.error ?? "Could not publish comment.");
        return;
      }
      setComments((prev) => [...prev, data.comment!]);
      setLaunch((prev) => ({ ...prev, commentCount: data.commentCount ?? prev.commentCount + 1 }));
      setText("");
      setHoneypot("");
    } catch {
      setError("Could not reach the server — please try again.");
    } finally {
      setSubmitting(false);
      setCommentToken("");
      if (commentWidgetIdRef.current !== null && window.turnstile) {
        window.turnstile.reset(commentWidgetIdRef.current);
      }
    }
  }

  async function handleAdminRemovePost() {
    if (!isAdmin) return;
    const res = await fetch(`/api/launch/${encodeURIComponent(launch.id)}`, { method: "DELETE" });
    if (res.ok) router.push("/launch");
  }

  async function handleAdminRemoveComment(commentId: string) {
    if (!isAdmin) return;
    const res = await fetch(
      `/api/launch/${encodeURIComponent(launch.id)}?commentId=${encodeURIComponent(commentId)}`,
      { method: "DELETE" },
    );
    if (res.ok) {
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    }
  }

  const typeLabel =
    launch.postType === "ask" ? "Ask NI" : launch.postType === "show" ? "Show NI" : "Link";

  return (
    <>
      {sitekey ? (
        <Script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
          strategy="afterInteractive"
          onReady={renderWidgets}
        />
      ) : null}

      <article className="paper-card p-6">
        <div className="flex items-start gap-4">
          <button
            type="button"
            onClick={handleVote}
            disabled={launch.votedByMe || voting}
            aria-pressed={launch.votedByMe}
            className={`flex shrink-0 flex-col items-center justify-center rounded-sm border px-3 py-2 text-center transition ${
              launch.votedByMe
                ? "border-gold bg-gold/15 text-gold"
                : "border-rule bg-surface-2 text-ink hover:border-gold hover:text-gold"
            }`}
          >
            <span className="text-xs leading-none" aria-hidden>
              ▲
            </span>
            <span className="tnum mt-0.5 text-sm font-semibold">{launch.votes}</span>
          </button>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-sm bg-gold/15 px-2 py-0.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.1em] text-gold">
                {typeLabel}
              </span>
              {launch.domain ? (
                <span className="font-mono text-xs text-muted">({launch.domain})</span>
              ) : null}
            </div>
            <h1 className="mt-2 font-serif-display text-2xl font-semibold leading-snug tracking-tight text-ink sm:text-3xl">
              {launch.productUrl ? (
                <a
                  href={launch.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-gold/35 underline-offset-4 transition hover:text-gold"
                >
                  {launch.productName} ↗
                </a>
              ) : (
                launch.productName
              )}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
              <span className="tnum font-medium text-ink-soft">
                {launch.votes} {launch.votes === 1 ? "point" : "points"}
              </span>
              <span>by {launch.founderName}</span>
              {launch.verifiedDomain && launch.companyDomain ? (
                <span className="rounded-sm border border-gold/30 bg-gold/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-gold">
                  @{launch.companyDomain}
                </span>
              ) : null}
              <span className="tnum">{new Date(launch.createdAt).toISOString().slice(0, 10)}</span>
              <span>·</span>
              <span className="tnum">
                {comments.length} {comments.length === 1 ? "comment" : "comments"}
              </span>
              {isAdmin ? (
                <>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={handleAdminRemovePost}
                    className="text-red-400 underline underline-offset-2 hover:text-red-300"
                  >
                    Remove thread
                  </button>
                </>
              ) : null}
            </div>

            {launch.tagline && launch.tagline !== launch.description ? (
              <p className="mt-4 text-[15px] font-medium leading-6 text-ink">{launch.tagline}</p>
            ) : null}
            {launch.description ? (
              <p className="mt-3 whitespace-pre-wrap text-[14.5px] leading-7 text-ink-soft">
                {launch.description}
              </p>
            ) : null}

            {launch.productUrl ? (
              <div className="mt-5">
                <a
                  href={launch.productUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-sm border border-gold/50 bg-gold/10 px-3.5 py-2 text-xs font-semibold text-gold transition hover:bg-gold hover:text-navy-deep"
                >
                  Visit {launch.domain || "link"} ↗
                </a>
              </div>
            ) : null}
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between text-xs text-muted">
          {notice ? <span className="text-gold">{notice}</span> : <span />}
          <div ref={voteContainerRef} />
        </div>
      </article>

      {/* Comment Composer */}
      <section className="paper-card mt-6 p-6" aria-label="Add comment">
        <h2 className="font-serif-display text-xl font-semibold text-ink">Join the discussion</h2>
        <p className="mt-1 text-xs text-muted">
          Keep comments constructive and technical. Porn, adult/NSFW, harassment, and spam are
          automatically blocked.
        </p>

        <form onSubmit={handleCommentSubmit} className="mt-4 space-y-3">
          <div className="hidden" aria-hidden="true">
            <label htmlFor="comment-website">Leave blank</label>
            <input
              id="comment-website"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="comment-author"
                className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
              >
                Your name / handle <span className="text-gold">*</span>
              </label>
              <input
                id="comment-author"
                type="text"
                required
                minLength={2}
                maxLength={60}
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                placeholder="Alex Rivera"
                className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="comment-email"
                className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
              >
                Work email (optional, shows @domain)
              </label>
              <input
                id="comment-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="optional@company.com"
                className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="comment-text"
              className="block text-[11px] font-medium uppercase tracking-[0.14em] text-muted"
            >
              Comment <span className="text-gold">*</span>
            </label>
            <textarea
              id="comment-text"
              required
              minLength={2}
              maxLength={1200}
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Share experience, benchmarks, questions, or constructive feedback…"
              className="mt-1 w-full rounded-sm border border-rule bg-surface-2 px-3 py-2 text-sm text-ink placeholder:text-muted/60 focus:border-gold focus:outline-none"
            />
          </div>

          <div>
            <div ref={commentContainerRef} />
          </div>

          {error ? (
            <p role="alert" className="text-xs font-medium text-red-400">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={submitting || (Boolean(sitekey) && !commentToken)}
            className="gold-gradient rounded-sm px-5 py-2 text-sm font-semibold text-navy-deep transition hover:brightness-105 disabled:opacity-60"
          >
            {submitting ? "Posting…" : "Add comment"}
          </button>
        </form>
      </section>

      {/* Comments Feed */}
      <section className="mt-6" aria-label="Comments">
        <div className="mb-3 text-[11px] font-semibold uppercase tracking-[0.2em] text-gold">
          {comments.length} {comments.length === 1 ? "Comment" : "Comments"}
        </div>
        {comments.length === 0 ? (
          <div className="paper-card p-6 text-center text-sm text-muted">
            No comments yet — start the conversation above.
          </div>
        ) : (
          <div className="space-y-3">
            {comments.map((c) => (
              <div key={c.id} className="paper-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                  <div className="flex flex-wrap items-center gap-2">
                    <strong className="text-ink">{c.author}</strong>
                    {c.companyDomain ? (
                      <span className="rounded-sm border border-gold/30 bg-gold/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-gold">
                        @{c.companyDomain}
                      </span>
                    ) : null}
                    <span className="tnum">{new Date(c.createdAt).toISOString().slice(0, 10)}</span>
                  </div>
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => handleAdminRemoveComment(c.id)}
                      className="text-red-400 underline underline-offset-2 hover:text-red-300"
                    >
                      remove
                    </button>
                  ) : null}
                </div>
                <p className="mt-2 whitespace-pre-wrap text-[14px] leading-6 text-ink-soft">
                  {c.text}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
