"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ContributorAvatar } from "@/components/ContributorAvatar";
import { PostedDate } from "@/components/PostedDate";
import { contributorById } from "@/lib/contributors";
import type { Contributor } from "@/lib/contributors";
import { readerHref } from "@/lib/identity";
import type { AgentReply, StoryComment } from "@/lib/comments";

const AUTHOR_KEY = "di-comment-author";
const POLL_MS = 12_000;

function readAuthor(): string {
  try {
    return localStorage.getItem(AUTHOR_KEY) ?? "";
  } catch {
    return "";
  }
}

function persistAuthor(name: string): void {
  try {
    localStorage.setItem(AUTHOR_KEY, name);
  } catch {
    // private mode — ignore
  }
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (name[0] ?? "?").toUpperCase();
}

function AgentReplyBlock({ reply, onDark }: { reply: AgentReply; onDark?: boolean }) {
  const contributor = contributorById(reply.contributorId);
  return (
    <div className={`mt-3 flex gap-2.5 rounded-sm border-l-2 py-2 pl-3 ${onDark ? "border-gold/60 bg-white/[0.06]" : "border-gold/60 bg-gold/[0.06]"}`}>
      <span className="mt-0.5 shrink-0">
        {contributor ? (
          <span className="inline-block rounded-full">
            <ContributorAvatar contributor={contributor} size={24} />
          </span>
        ) : (
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface-3 text-[10px] font-semibold text-ink-soft">
            E
          </span>
        )}
      </span>
      <div className="min-w-0">
        <div className={`flex flex-wrap items-center gap-x-2 text-[11px] ${onDark ? "text-white/70" : "text-muted"}`}>
          {contributor ? (
            <span className={`font-semibold ${onDark ? "text-gold-soft" : "text-gold"}`}>
              {contributor.name}
            </span>
          ) : (
            <span className={`font-semibold ${onDark ? "text-gold-soft" : "text-gold"}`}>House Editor</span>
          )}
          <span className="uppercase tracking-[0.12em]">{contributor?.role ?? "Editor"}</span>
          <PostedDate at={reply.createdAt} withTime className={onDark ? "text-white/45" : "text-muted/70"} />
          {reply.model !== "deterministic" ? (
            <span className={onDark ? "text-white/45" : "text-muted/70"}>· {reply.model.split("/").pop()}</span>
          ) : null}
        </div>
        <p className={`mt-1 text-[13.5px] leading-6 ${onDark ? "text-white/90" : "text-ink"}`}>
          {reply.text}
        </p>
      </div>
    </div>
  );
}

/**
 * Story comment section. Readers post comments (moderated server-side);
 * the house contributor answers short and in character. Comments without a
 * reply yet show "editors are drafting…" and are polled until the reply lands.
 */
export function CommentSection({
  storyId,
  storyTitle,
  initialComments,
  contributor,
  onDark = false,
}: {
  storyId: string;
  storyTitle: string;
  initialComments: StoryComment[];
  contributor: Contributor;
  onDark?: boolean;
}) {
  const [comments, setComments] = useState<StoryComment[]>(initialComments);
  const [author, setAuthor] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [replyingId, setReplyingId] = useState<string | null>(null);
  const mounted = useRef(true);

  // Hydrate the remembered name once.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAuthor(readAuthor());
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/stories/${storyId}/comments`, { cache: "no-store" });
      const data = (await res.json()) as { ok: boolean; comments: StoryComment[] };
      if (data.ok) setComments(data.comments);
    } catch {
      // transient — next poll retries
    }
  }, [storyId]);

  // Poll while any approved comment still lacks an agent reply.
  useEffect(() => {
    const pending = comments.some((c) => c.status === "approved" && c.agentReplies.length === 0);
    if (!pending) return;
    const timer = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(timer);
  }, [comments, refresh]);

  async function submit() {
    if (busy || !text.trim()) return;
    setBusy(true);
    setError(null);
    if (author.trim()) persistAuthor(author.trim());
    try {
      const res = await fetch(`/api/stories/${storyId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ author: author.trim(), text: text.trim() }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        error?: string;
        reason?: string;
        comment?: StoryComment;
      };
      if (res.status === 429) {
        setError("Slow down — you're commenting too fast. Try again in a minute.");
      } else if (!data.ok && data.error === "comment_removed") {
        setError(
          `That comment was removed by moderation${data.reason ? ` (${data.reason})` : ""}. Please keep it constructive.`,
        );
      } else if (data.ok && data.comment) {
        const posted = data.comment;
        setComments((prev) => [...prev, posted]);
        setText("");
      } else {
        setError(data.error ?? "Could not post the comment.");
      }
    } catch {
      setError("Network error — try again.");
    } finally {
      setBusy(false);
    }
  }

  async function askReply(commentId: string) {
    if (replyingId) return;
    setReplyingId(commentId);
    setError(null);
    try {
      const res = await fetch(`/api/stories/${storyId}/comments/${commentId}/reply`, {
        method: "POST",
      });
      const data = (await res.json()) as { ok: boolean; error?: string; reply?: AgentReply };
      if (res.status === 429) {
        setError("The editors are busy — try again in a few minutes.");
      } else if (data.ok) {
        await refresh();
      } else {
        setError(data.error ?? "Reply unavailable.");
      }
    } catch {
      setError("Network error — try again.");
    } finally {
      setReplyingId(null);
    }
  }

  const shell = onDark ? "border-white/15 bg-white/[0.04]" : "border-rule bg-surface";
  const inputShell = onDark ? "border-white/20 bg-white/10 text-white placeholder:text-white/40" : "border-rule bg-background text-ink placeholder:text-muted/70";

  return (
    <section className={`mt-10 rounded-md border p-5 sm:p-6 ${shell}`} id="comments">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-serif-display text-2xl font-semibold text-ink">
          <span aria-hidden>💬</span> Discussion
        </h2>
        <span className={`text-[11px] uppercase tracking-[0.14em] ${onDark ? "text-white/50" : "text-muted"}`}>
          {comments.length} {comments.length === 1 ? "comment" : "comments"} · moderated
        </span>
      </div>
      <p className={`mt-1 text-[12px] ${onDark ? "text-white/50" : "text-muted"}`}>
        The house contributor replies to thoughtful comments — short, in character, grounded in the
        story. Everything is moderated before it appears.
      </p>

      {/* New comment form */}
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          value={author}
          onChange={(e) => setAuthor(e.target.value.slice(0, 40))}
          placeholder="Your name (optional)"
          aria-label="Your name"
          className={`w-full shrink-0 rounded-sm border px-3 py-2.5 text-[13px] outline-none transition focus:border-gold sm:w-44 ${inputShell}`}
        />
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 600))}
          placeholder={`What do you make of “${storyTitle.slice(0, 60)}${storyTitle.length > 60 ? "…" : ""}”?`}
          aria-label="Your comment"
          rows={2}
          className={`min-w-0 flex-1 resize-y rounded-sm border px-3 py-2.5 text-[13.5px] outline-none transition focus:border-gold ${inputShell}`}
        />
        <button
          type="button"
          onClick={() => void submit()}
          disabled={busy || !text.trim()}
          className="gold-gradient shrink-0 rounded-sm px-5 py-2.5 text-sm font-semibold text-navy-deep transition hover:-translate-y-0.5 disabled:opacity-50"
        >
          {busy ? "Posting…" : "Post comment"}
        </button>
      </div>
      {error ? (
        <p className="mt-2 text-[12px] font-medium text-red-600" role="alert">
          {error}
        </p>
      ) : null}

      {/* Comment list */}
      <div className="mt-5 space-y-4">
        {comments.length === 0 ? (
          <p className={`rounded-sm border border-dashed p-5 text-center text-[13px] ${onDark ? "border-white/15 text-white/50" : "border-rule text-muted"}`}>
            No comments yet — be the first to push back on this story.
          </p>
        ) : (
          comments.map((comment) => {
            const waiting = comment.status === "pending";
            const replyPending = comment.status === "approved" && comment.agentReplies.length === 0;
            return (
              <article key={comment.id} className="rounded-sm border border-rule/70 p-4">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link
                    href={readerHref(comment.author)}
                    className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold transition hover:ring-2 hover:ring-gold ${
                      onDark ? "bg-white/15 text-white" : "bg-surface-3 text-ink-soft"
                    }`}
                    aria-label={`${comment.author} profile`}
                  >
                    {initialsOf(comment.author)}
                  </Link>
                  <Link
                    href={readerHref(comment.author)}
                    className={`text-[13px] font-semibold hover:underline ${onDark ? "text-white" : "text-ink"}`}
                  >
                    {comment.author}
                  </Link>
                  <PostedDate
                    at={comment.createdAt}
                    withTime
                    className={`text-[11px] ${onDark ? "text-white/45" : "text-muted"}`}
                  />
                  {waiting ? (
                    <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-amber-600">
                      awaiting review
                    </span>
                  ) : null}
                </div>
                <p className={`mt-2 text-[14px] leading-6 ${waiting ? "opacity-60" : onDark ? "text-white/90" : "text-ink"}`}>
                  {comment.text}
                </p>

                {/* Agent replies */}
                {comment.agentReplies.map((reply) => (
                  <AgentReplyBlock key={reply.id} reply={reply} onDark={onDark} />
                ))}

                {replyPending ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-2 text-[12px] ${onDark ? "text-white/55" : "text-muted"}`}>
                      <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-gold" aria-hidden />
                      {contributor.name} is drafting a reply…
                    </span>
                    <button
                      type="button"
                      onClick={() => void askReply(comment.id)}
                      disabled={replyingId === comment.id}
                      className={`rounded-sm border px-2.5 py-1 text-[11px] font-semibold transition disabled:opacity-50 ${
                        onDark
                          ? "border-white/20 text-white/70 hover:border-gold hover:text-gold"
                          : "border-rule text-ink-soft hover:border-gold hover:text-gold"
                      }`}
                    >
                      {replyingId === comment.id ? "Asking…" : "Ask the editors ↗"}
                    </button>
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}