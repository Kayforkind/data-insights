"use client";

import { useEffect, useState } from "react";
import {
  HEALTH_PERSPECTIVE_TAGS,
  type HealthPerspectiveTag,
  type HealthStoryComment,
} from "@/lib/health/types";

const STORAGE_NAME_KEY = "navigators_health_reader_name";

const TAG_STYLE: Record<HealthPerspectiveTag, string> = {
  "What Worked for Me": "bg-[#ECFDF5] text-[#047857] border-[#059669]",
  "Personal Experience": "bg-[#EFF6FF] text-[#1D4ED8] border-[#2563EB]",
  Question: "bg-[#FEF9C3] text-[#854D0E] border-[#CA8A04]",
  "Research Note": "bg-[#F3F2EC] text-[#18181B] border-[#18181B]",
};

function formatRelativeTime(ts: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return "Just now";
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function HealthDiscussionSection({
  slug,
  topicTitle,
  initialComments,
}: {
  slug: string;
  topicTitle: string;
  initialComments: HealthStoryComment[];
}) {
  const [comments, setComments] = useState<HealthStoryComment[]>(initialComments);
  const [author, setAuthor] = useState("");
  const [perspectiveTag, setPerspectiveTag] = useState<HealthPerspectiveTag>("What Worked for Me");
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successNote, setSuccessNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_NAME_KEY);
      if (saved) setAuthor(saved);
    } catch {
      // ignore storage unavailability
    }
  }, []);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSuccessNote(null);

    const trimmed = text.trim();
    if (trimmed.length < 3) {
      setError("Please share at least a few words before posting.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/health-atlas/${encodeURIComponent(slug)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author: author.trim(),
          perspectiveTag,
          text: trimmed,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        comment?: HealthStoryComment;
        error?: string;
        reason?: string;
      };
      if (!res.ok || !data.ok || !data.comment) {
        if (data.error === "comment_removed") {
          setError(
            data.reason
              ? `Your note could not be posted (${data.reason}). Please keep discussion respectful and free of spam or dangerous medical claims.`
              : "Your note was filtered by automated safety moderation.",
          );
        } else {
          setError(data.error || "Could not post your comment right now. Please try again.");
        }
        return;
      }

      if (author.trim()) {
        try {
          window.localStorage.setItem(STORAGE_NAME_KEY, author.trim().slice(0, 40));
        } catch {
          // ignore
        }
      }

      setComments((prev) => [data.comment!, ...prev]);
      setText("");
      setSuccessNote("Thanks for sharing your perspective with the community.");
    } catch {
      setError("Network error while posting — please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="comments"
      aria-labelledby="health-discussion-heading"
      className="rounded-xl border-2 border-[#18181B] bg-white p-5 shadow-[4px_4px_0px_#18181B] sm:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b-2 border-[#18181B] pb-4">
        <div>
          <div className="text-[11px] font-black uppercase tracking-[0.2em] text-[#2563EB]">
            08 · COMMUNITY EXPERIENCES &amp; DISCUSSION
          </div>
          <h2
            id="health-discussion-heading"
            className="mt-1 font-serif-display text-2xl font-black text-[#121212] sm:text-3xl"
          >
            Share What Worked, Ask a Question, or Add a Research Note
          </h2>
          <p className="mt-1 text-xs leading-5 text-[#52525B]">
            Have experience with <span className="font-bold text-[#121212]">{topicTitle}</span>?
            Reader notes are peer perspectives — not medical advice.
          </p>
        </div>
        <span className="tnum rounded-full border-[1.5px] border-[#18181B] bg-[#F3F2EC] px-3 py-1 text-xs font-black text-[#121212]">
          {comments.length} {comments.length === 1 ? "Comment" : "Comments"}
        </span>
      </div>

      {/* Composer Form */}
      <form
        onSubmit={handleSubmit}
        className="mt-5 rounded-xl border-[1.5px] border-[#18181B] bg-[#FCFCFA] p-4 sm:p-5"
      >
        <div className="grid gap-3.5 sm:grid-cols-[1fr_auto]">
          <div>
            <label
              htmlFor="health-comment-author"
              className="block text-[10.5px] font-black uppercase tracking-[0.14em] text-[#52525B]"
            >
              Display Name (Optional)
            </label>
            <input
              id="health-comment-author"
              type="text"
              maxLength={40}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              placeholder="e.g., Maya K. (defaults to Reader)"
              className="mt-1 w-full rounded-lg border-[1.5px] border-[#18181B] bg-white px-3 py-2 text-xs font-medium text-[#121212] placeholder:text-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            />
          </div>

          <div>
            <span className="block text-[10.5px] font-black uppercase tracking-[0.14em] text-[#52525B]">
              Perspective Tag
            </span>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {HEALTH_PERSPECTIVE_TAGS.map((tag) => {
                const active = perspectiveTag === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setPerspectiveTag(tag)}
                    aria-pressed={active}
                    className={`cursor-pointer rounded-full border-[1.5px] px-2.5 py-1.5 text-[11px] font-extrabold transition ${
                      active
                        ? "border-[#18181B] bg-[#121212] text-white"
                        : "border-[#18181B] bg-white text-[#121212] hover:bg-[#F3F2EC]"
                    }`}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-3.5">
          <div className="flex items-center justify-between">
            <label
              htmlFor="health-comment-body"
              className="text-[10.5px] font-black uppercase tracking-[0.14em] text-[#52525B]"
            >
              Your Thought or Experience
            </label>
            <span className="tnum text-[10.5px] font-semibold text-[#71717A]">
              {text.length}/800
            </span>
          </div>
          <textarea
            id="health-comment-body"
            rows={3}
            maxLength={800}
            required
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="What helped you, what turned out to be hype, or what question should a clinician address?"
            className="mt-1 w-full rounded-lg border-[1.5px] border-[#18181B] bg-white px-3.5 py-2.5 text-xs leading-5 text-[#121212] placeholder:text-[#71717A] focus:outline-none focus:ring-2 focus:ring-[#2563EB] sm:text-sm"
          />
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-2.5 rounded-lg border border-[#E11D48] bg-[#FFF1F2] px-3 py-2 text-xs font-semibold text-[#BE123C]"
          >
            {error}
          </p>
        ) : null}

        {successNote ? (
          <p
            role="status"
            className="mt-2.5 rounded-lg border border-[#10B981] bg-[#ECFDF5] px-3 py-2 text-xs font-semibold text-[#047857]"
          >
            {successNote}
          </p>
        ) : null}

        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[11px] text-[#52525B]">
            Be constructive and specific. Never share private personal medical records or dispense
            prescriptions.
          </p>
          <button
            type="submit"
            disabled={submitting || text.trim().length < 3}
            className="cursor-pointer rounded-lg border-2 border-[#18181B] bg-[#121212] px-5 py-2 text-xs font-black uppercase tracking-[0.1em] text-white shadow-[3px_3px_0px_#10B981] transition hover:-translate-y-0.5 hover:bg-[#E11D48] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? "Posting..." : "Post Comment"}
          </button>
        </div>
      </form>

      {/* Comment Thread */}
      {comments.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-[#A1A1AA] bg-[#FCFCFA] p-6 text-center">
          <p className="font-serif-display text-base font-black text-[#121212]">
            Start the conversation on this guide
          </p>
          <p className="mt-1 text-xs text-[#52525B]">
            Share what actually helped you, a myth you tested, or a question for future updates.
          </p>
        </div>
      ) : (
        <ol className="mt-5 space-y-3">
          {comments.map((c) => (
            <li
              key={c.id}
              className="rounded-xl border-[1.5px] border-[#18181B] bg-[#FCFCFA] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-black text-[#121212]">{c.author}</span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-[0.06em] ${
                      TAG_STYLE[c.perspectiveTag] ?? TAG_STYLE["Personal Experience"]
                    }`}
                  >
                    {c.perspectiveTag}
                  </span>
                </div>
                <time className="text-[11px] font-medium text-[#71717A]">
                  {formatRelativeTime(c.createdAt)}
                </time>
              </div>
              <p className="mt-2 whitespace-pre-line text-xs leading-6 text-[#27272A] sm:text-[13.5px]">
                {c.text}
              </p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
