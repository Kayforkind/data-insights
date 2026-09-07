"use client";

import { useCallback, useMemo, useState } from "react";
import type { CommunityIdea } from "@/lib/inspiration/communityIdeas";

/**
 * The open studio — visitor submissions anchored to a leader's ideas, with
 * pressure-test voting. The vote is deliberately specific: it says which
 * idea a visitor would pressure-test FIRST, not which one they like.
 */

export interface AnchorOption {
  leaderId: string;
  leaderName: string;
  ideas: string[];
}

export function CommunityIdeas({
  anchors,
  initialIdeas,
}: {
  anchors: AnchorOption[];
  initialIdeas: CommunityIdea[];
}) {
  const [ideas, setIdeas] = useState<CommunityIdea[]>(initialIdeas);
  const [leaderId, setLeaderId] = useState(anchors[0]?.leaderId ?? "");
  const [anchorIdea, setAnchorIdea] = useState(anchors[0]?.ideas[0] ?? "");
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState("");
  const [build, setBuild] = useState("");
  const [handle, setHandle] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [voted, setVoted] = useState<Set<string>>(new Set());

  const leaderIdeas = useMemo(
    () => anchors.find((a) => a.leaderId === leaderId)?.ideas ?? [],
    [anchors, leaderId],
  );

  const show = useCallback((kind: "ok" | "err", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 6000);
  }, []);

  const pickLeader = useCallback(
    (nextId: string) => {
      setLeaderId(nextId);
      const next = anchors.find((a) => a.leaderId === nextId);
      setAnchorIdea(next?.ideas[0] ?? "");
    },
    [anchors],
  );

  const submit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      if (!title.trim() || !problem.trim() || !build.trim()) {
        show("err", "Name, problem, and build are all required.");
        return;
      }
      setBusy("submit");
      try {
        const res = await fetch("/api/inspiration/ideas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "submit", leaderId, anchorIdea, title, problem, build, handle }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          idea?: CommunityIdea;
          message?: string;
          error?: string;
        };
        if (!res.ok || !data.ok || !data.idea) {
          show("err", data.error ?? `Submission failed (${res.status})`);
          return;
        }
        setIdeas((prev) => [data.idea!, ...prev]);
        show("ok", data.message ?? "Submitted.");
        setTitle("");
        setProblem("");
        setBuild("");
      } catch (err) {
        show("err", err instanceof Error ? err.message : "Network error");
      } finally {
        setBusy(null);
      }
    },
    [anchorIdea, build, handle, leaderId, problem, show, title],
  );

  const vote = useCallback(
    async (idea: CommunityIdea) => {
      if (voted.has(idea.id)) return;
      setBusy(`vote-${idea.id}`);
      try {
        const res = await fetch("/api/inspiration/ideas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "vote", ideaId: idea.id }),
        });
        const data = (await res.json()) as { ok?: boolean; idea?: CommunityIdea; error?: string };
        if (!res.ok || !data.ok || !data.idea) {
          show("err", data.error ?? "Vote failed");
          return;
        }
        setVoted((prev) => new Set(prev).add(idea.id));
        setIdeas((prev) => prev.map((item) => (item.id === idea.id ? data.idea! : item)));
      } catch (err) {
        show("err", err instanceof Error ? err.message : "Network error");
      } finally {
        setBusy(null);
      }
    },
    [show, voted],
  );

  const published = ideas.filter((idea) => idea.status === "published");
  const pending = ideas.filter((idea) => idea.status === "pending");
  const sorted = [...published].sort((a, b) => b.pressureVotes - a.pressureVotes || b.submittedAt - a.submittedAt);

  return (
    <div className="mt-8 space-y-8">
      {/* Submission form */}
      <form onSubmit={submit} className="paper-card p-6 sm:p-8">
        <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">Submit a build</div>
        <p className="mt-2 max-w-2xl text-[12.5px] leading-5 text-muted">
          Anchor your build to one of the leaders&apos; ideas and describe the problem it removes and what it actually does. The same moderation rules as the comment system apply; unclear cases are stored as awaiting review.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Leader</span>
            <select
              value={leaderId}
              onChange={(e) => pickLeader(e.target.value)}
              className="mt-1.5 w-full rounded-sm border border-rule bg-surface px-3 py-2 text-[13px] text-ink"
            >
              {anchors.map((anchor) => (
                <option key={anchor.leaderId} value={anchor.leaderId}>{anchor.leaderName}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Anchored idea</span>
            <select
              value={anchorIdea}
              onChange={(e) => setAnchorIdea(e.target.value)}
              className="mt-1.5 w-full rounded-sm border border-rule bg-surface px-3 py-2 text-[13px] text-ink"
            >
              {leaderIdeas.map((idea) => (
                <option key={idea} value={idea}>{idea}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="mt-4 grid gap-4">
          <label className="block">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Build name</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={100}
              placeholder="e.g. The Calibration Calendar"
              className="mt-1.5 w-full rounded-sm border border-rule bg-surface px-3 py-2 text-[13px] text-ink"
            />
          </label>
          <label className="block">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">The specific problem it removes</span>
            <textarea
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              maxLength={600}
              rows={2}
              className="mt-1.5 w-full rounded-sm border border-rule bg-surface px-3 py-2 text-[13px] text-ink"
            />
          </label>
          <label className="block">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">What it does (the build)</span>
            <textarea
              value={build}
              onChange={(e) => setBuild(e.target.value)}
              maxLength={900}
              rows={3}
              className="mt-1.5 w-full rounded-sm border border-rule bg-surface px-3 py-2 text-[13px] text-ink"
            />
          </label>
          <label className="block sm:max-w-[240px]">
            <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-muted">Your handle (optional)</span>
            <input
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
              maxLength={40}
              placeholder="anonymous builder"
              className="mt-1.5 w-full rounded-sm border border-rule bg-surface px-3 py-2 text-[13px] text-ink"
            />
          </label>
        </div>
        <button
          type="submit"
          disabled={busy === "submit"}
          className="gold-gradient mt-5 rounded-sm px-5 py-2.5 text-sm font-semibold text-navy-deep disabled:opacity-50"
        >
          {busy === "submit" ? "Submitting…" : "Submit to the open studio"}
        </button>
      </form>

      {/* Toast */}
      {toast ? (
        <div className={`rounded-sm border px-4 py-3 text-[12.5px] ${toast.kind === "ok" ? "border-emerald-500/50 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300" : "border-red-500/50 bg-red-500/10 text-red-700 dark:text-red-300"}`}>
          {toast.text}
        </div>
      ) : null}

      {/* The board */}
      {sorted.length > 0 ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
            <h3 className="font-serif-display text-2xl font-semibold text-ink">The pressure-test board</h3>
            <span className="text-[10px] uppercase tracking-[0.1em] text-muted">vote for the build you would test first</span>
          </div>
          {sorted.map((idea) => (
            <article key={idea.id} className="paper-card p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h4 className="font-serif-display text-xl font-semibold leading-7 text-ink">{idea.title}</h4>
                  <p className="mt-1 text-[10px] uppercase tracking-[0.1em] text-muted">
                    {idea.submittedBy} · builds on “{idea.anchorIdea}” · {idea.leaderName}
                  </p>
                </div>
                <button
                  onClick={() => vote(idea)}
                  disabled={busy === `vote-${idea.id}` || voted.has(idea.id)}
                  className={`flex shrink-0 items-center gap-2 rounded-sm border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] transition ${
                    voted.has(idea.id)
                      ? "border-gold/60 bg-gold/15 text-gold"
                      : "border-rule bg-surface-2 text-muted hover:border-gold hover:text-gold"
                  }`}
                >
                  <span className="tnum">{idea.pressureVotes}</span>
                  {voted.has(idea.id) ? "· your vote" : "· test this first"}
                </button>
              </div>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div>
                  <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">The problem</div>
                  <p className="mt-1.5 text-[12.5px] leading-5 text-ink-soft">{idea.problem}</p>
                </div>
                <div>
                  <div className="text-[9px] font-semibold uppercase tracking-[0.14em] text-gold">The build</div>
                  <p className="mt-1.5 text-[12.5px] leading-5 text-ink-soft">{idea.build}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-md border border-dashed border-rule bg-surface p-7">
          <p className="text-[13px] leading-6 text-muted">
            No visitor builds published yet. The board fills as people anchor their own experiments to the ideas above.
          </p>
        </div>
      )}

      {/* Pending — visible, honestly labeled */}
      {pending.length > 0 ? (
        <div className="rounded-md border border-dashed border-rule bg-surface p-5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-muted">
            {pending.length} submission{pending.length === 1 ? "" : "s"} awaiting review
          </div>
          <p className="mt-1.5 text-[11.5px] leading-5 text-muted/80">
            These passed the basic checks but were flagged for a closer look. They appear here rather than being hidden silently.
          </p>
        </div>
      ) : null}
    </div>
  );
}
