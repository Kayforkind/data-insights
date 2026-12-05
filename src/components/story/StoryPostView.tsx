"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ContributorAvatar } from "@/components/ContributorAvatar";
import { ContributorByline } from "@/components/ContributorByline";
import { PostedDate } from "@/components/PostedDate";
import { ReactionsBar, type InitialStoryViews } from "@/components/ReactionsBar";
import { SmartImage } from "@/components/SmartImage";
import { BookmarkButton, ShareStoryButton } from "@/components/story/StoryActions";
import type { Contributor } from "@/lib/contributors";
import type { ReactionCounts } from "@/lib/reactions";
import type { DistilledStoryBrief } from "@/lib/storyBrief";
import { categorySlug } from "@/lib/themes";
import type { NewsCategory } from "@/lib/types";

function proxiedBackdrop(url?: string): string | undefined {
  if (!url) return undefined;
  const trimmed = url.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return `/api/img?u=${encodeURIComponent(trimmed)}`;
  return undefined;
}

export type StoryViewMode = "6d" | "6f";

export interface StoryViewStory {
  id: string;
  title: string;
  url: string;
  publishedAt: number;
  score?: number;
  contentBasisLabel: string;
  primaryDesk: string;
  deskColor: string;
  topics: { name: string; slug: string; color: string }[];
  impacts: string[];
  sourceLabel: string;
  alsoOnLabels: string[];
  heroImage?: string;
  revisionCount: number;
}

export interface StoryPostViewProps {
  initialMode: StoryViewMode;
  story: StoryViewStory;
  brief: DistilledStoryBrief;
  contributor: Contributor;
  reactionCounts: ReactionCounts;
  initialViews?: InitialStoryViews;
  ideasCount: number;
  commentCount: number;
  hasSecondaryPulse: boolean;
  ideasNode: ReactNode;
  pulseNode: ReactNode;
  commentsNode: ReactNode;
  relatedNode: ReactNode;
  provenanceNotice: string;
}

function buildCopyableBriefMarkdown(story: StoryViewStory, brief: DistilledStoryBrief): string {
  const lines: string[] = [
    `# ${story.title}`,
    `Desk: ${story.primaryDesk} | Source: ${story.sourceLabel}${brief.impactScore != null ? ` | Impact: ${brief.impactScore}/100` : ""}`,
    `Link: ${story.url}`,
    "",
    "## Summary",
    brief.storySummary,
    "",
    "## What We Looked At (Evidence & Signals Examined)",
    ...brief.whatWeLookedAt.map((item) => `- ${item}`),
    "",
    "## Why This Moves the Needle / Viability",
    brief.whyItCouldSucceed,
    "",
    `## 90-Day Risk (${brief.riskLevel})`,
    brief.riskSummary,
    "",
    `## Builder Opportunity (${brief.opportunityTag})`,
    brief.opportunitySummary,
    "",
    `## Story Dissection (${brief.dissection.lens})`,
    `- Friction Point: ${brief.dissection.frictionPoint}`,
    `- Affected People / Industry: ${brief.dissection.affectedGroup}`,
    `- Safety / Risk Vector: ${brief.dissection.riskOrSafetyVector}`,
    `- Best Idea Wedge: ${brief.dissection.bestIdeaWedge}`,
    "",
    "## 3-Step Action Checklist",
    ...brief.actionChecklist.map((step, i) => `${i + 1}. ${step}`),
    "",
    "## Signals to Watch Next",
    ...brief.watchSignals.map((w) => `- ${w}`),
  ];
  return lines.join("\n");
}

function CopyBriefButton({
  story,
  brief,
  variant,
}: {
  story: StoryViewStory;
  brief: DistilledStoryBrief;
  variant: "dark" | "paper";
}) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const payload = buildCopyableBriefMarkdown(story, brief);
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback for non-HTTPS/restricted clipboard environments
      try {
        const ta = document.createElement("textarea");
        ta.value = payload;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        setCopied(true);
        setTimeout(() => setCopied(false), 2200);
      } catch {
        // Ignore clipboard failure
      }
    }
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      data-testid="copy-story-brief"
      className={
        variant === "dark"
          ? "inline-flex items-center gap-1.5 rounded-sm border border-[#D6B16A]/60 bg-[#D6B16A]/15 px-3 py-1.5 text-[11.5px] font-semibold text-[#E4C78A] transition hover:bg-[#D6B16A] hover:text-[#0B1220]"
          : "inline-flex items-center gap-1.5 rounded-sm border border-[#142033]/30 bg-[#142033] px-3 py-1.5 text-[11.5px] font-semibold text-[#FAF7F2] transition hover:bg-[#253352]"
      }
    >
      <span aria-hidden>{copied ? "✓" : "⧉"}</span>
      <span>{copied ? "Copied Full Brief" : "Copy Full Brief & Action Plan"}</span>
    </button>
  );
}

function ModeSwitcher({
  mode,
  onSelect,
  variant,
}: {
  mode: StoryViewMode;
  onSelect: (next: StoryViewMode) => void;
  variant: "dark" | "paper";
}) {
  const dark = variant === "dark";
  return (
    <div
      role="group"
      aria-label="Story layout mode"
      className={`inline-flex items-center rounded-sm p-0.5 text-[11px] font-semibold uppercase tracking-[0.12em] ${
        dark
          ? "border border-[#2B3B57] bg-[#0F192C]"
          : "border border-[#C9BEA8] bg-[#EFE9DC]"
      }`}
    >
      <button
        type="button"
        data-testid="view-6d"
        aria-pressed={mode === "6d"}
        onClick={() => onSelect("6d")}
        className={`inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 transition ${
          mode === "6d"
            ? dark
              ? "bg-[#D6B16A] text-[#0B1220] shadow-sm"
              : "bg-[#142033] text-[#FAF7F2] shadow-sm"
            : dark
              ? "text-[#9AA8C0] hover:text-white"
              : "text-[#49576E] hover:text-[#142033]"
        }`}
      >
        <span aria-hidden>◈</span>
        <span>Causal Flow</span>
      </button>
      <button
        type="button"
        data-testid="view-6f"
        aria-pressed={mode === "6f"}
        onClick={() => onSelect("6f")}
        className={`inline-flex items-center gap-1.5 rounded-[3px] px-2.5 py-1.5 transition ${
          mode === "6f"
            ? dark
              ? "bg-[#FAF7F2] text-[#142033] shadow-sm"
              : "bg-[#142033] text-[#FAF7F2] shadow-sm"
            : dark
              ? "text-[#9AA8C0] hover:text-white"
              : "text-[#49576E] hover:text-[#142033]"
        }`}
      >
        <span aria-hidden>▤</span>
        <span>Paper Dossier</span>
      </button>
    </div>
  );
}

/**
 * Dual-mode Story Post Layout:
 *  - `6d` (Default): Causal Ripple Flow — dark blueprint intelligence deck with
 *    a glowing gold spine branching into 02A Risk vs 02B Builder Opportunity and
 *    converging into 03 Concrete Next Move & Watchlist.
 *  - `6f` (1-click toggle / `?view=paper`): Warm Ivory Broadsheet Paper Dossier
 *    with classic masthead, circular engraved Impact seal, vertical navy/gold
 *    numbered spine (01-02), and right-hand 03 Navy + 04 Brass dossier plates.
 */
export function StoryPostView({
  initialMode,
  story,
  brief,
  contributor,
  reactionCounts,
  initialViews,
  ideasCount,
  commentCount,
  hasSecondaryPulse,
  ideasNode,
  pulseNode,
  commentsNode,
  relatedNode,
  provenanceNotice,
}: StoryPostViewProps) {
  const [mode, setMode] = useState<StoryViewMode>(initialMode);

  function chooseMode(next: StoryViewMode) {
    setMode(next);
    if (typeof window !== "undefined") {
      try {
        const url = new URL(window.location.href);
        if (next === "6f") url.searchParams.set("view", "paper");
        else url.searchParams.delete("view");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      } catch {
        // Ignore history restrictions in sandboxed environments.
      }
    }
  }

  return mode === "6f" ? (
    <PaperDossier6F
      story={story}
      brief={brief}
      contributor={contributor}
      reactionCounts={reactionCounts}
      initialViews={initialViews}
      ideasCount={ideasCount}
      commentCount={commentCount}
      hasSecondaryPulse={hasSecondaryPulse}
      ideasNode={ideasNode}
      pulseNode={pulseNode}
      commentsNode={commentsNode}
      relatedNode={relatedNode}
      provenanceNotice={provenanceNotice}
      onSelectMode={chooseMode}
    />
  ) : (
    <CausalFlow6D
      story={story}
      brief={brief}
      contributor={contributor}
      reactionCounts={reactionCounts}
      initialViews={initialViews}
      ideasCount={ideasCount}
      commentCount={commentCount}
      hasSecondaryPulse={hasSecondaryPulse}
      ideasNode={ideasNode}
      pulseNode={pulseNode}
      commentsNode={commentsNode}
      relatedNode={relatedNode}
      provenanceNotice={provenanceNotice}
      onSelectMode={chooseMode}
    />
  );
}

/* ============================================================================
   VIEW 1 — 6D CAUSAL RIPPLE FLOW (STRICT DEFAULT)
   ============================================================================ */

function CausalFlow6D({
  story,
  brief,
  contributor,
  reactionCounts,
  initialViews,
  ideasCount,
  commentCount,
  hasSecondaryPulse,
  ideasNode,
  pulseNode,
  commentsNode,
  relatedNode,
  provenanceNotice,
  onSelectMode,
}: Omit<StoryPostViewProps, "initialMode"> & { onSelectMode: (m: StoryViewMode) => void }) {
  const deskSlug = categorySlug(story.primaryDesk as NewsCategory);
  const deskHref = story.primaryDesk && story.primaryDesk !== "Top News" ? `/category/${deskSlug}` : "/categories";
  const backdropUrl = proxiedBackdrop(story.heroImage);
  const riskBadgeStyle =
    brief.riskLevel === "HIGH"
      ? "border-rose-400/40 bg-rose-500/15 text-rose-300"
      : brief.riskLevel === "ELEVATED"
        ? "border-amber-400/40 bg-amber-500/15 text-amber-300"
        : "border-sky-400/35 bg-sky-500/10 text-sky-300";

  return (
    <div
      data-story-layout="6d"
      className="min-h-screen bg-[#0B1220] text-[#E8E6DF]"
      style={{
        backgroundImage:
          "linear-gradient(to right, rgba(214,177,106,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(214,177,106,0.04) 1px, transparent 1px)",
        backgroundSize: "36px 36px",
      }}
    >
      {/* Compact Intelligence Header */}
      <header className="relative overflow-hidden border-b border-[#22304A] bg-gradient-to-b from-[#0E182B] to-[#0B1220]">
        {backdropUrl ? (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-15"
            style={{ backgroundImage: `url(${backdropUrl})` }}
          />
        ) : null}
        <div className="relative mx-auto max-w-6xl px-5 pb-7 pt-6 sm:px-8">
          {/* Breadcrumb & Section Navigation Bar */}
          <nav
            aria-label="Breadcrumb"
            className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#9AA8C0]"
          >
            <Link href="/" className="transition hover:text-[#E4C78A]">
              Home
            </Link>
            <span aria-hidden className="text-[#4E5E7A]">›</span>
            <Link href="/categories" className="transition hover:text-[#E4C78A]">
              Categories
            </Link>
            <span aria-hidden className="text-[#4E5E7A]">›</span>
            <Link href={deskHref} className="font-semibold text-[#E4C78A] transition hover:text-white">
              {story.primaryDesk}
            </Link>
            <span aria-hidden className="text-[#4E5E7A]">›</span>
            <span className="truncate text-[#B8C4D8]">Insights Brief</span>
          </nav>

          {/* Top Utility Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] uppercase tracking-[0.16em]">
              <Link
                href={deskHref}
                className="inline-flex items-center rounded-sm px-2 py-1 font-semibold text-white transition hover:opacity-90"
                style={{ background: story.deskColor }}
              >
                {story.primaryDesk}
              </Link>
              <span className="text-[#9AA8C0]">
                <PostedDate at={story.publishedAt} withTime className="text-[#9AA8C0]" />
              </span>
              <span className="hidden text-[#4E5E7A] sm:inline">|</span>
              <span className="font-semibold text-[#E4C78A]">
                STATUS: {brief.hasAI ? "AI EDITORIAL BRIEF" : "RAPID DESK BRIEF"}
              </span>
              {story.revisionCount > 0 ? (
                <span className="rounded-sm bg-amber-400/20 px-2 py-0.5 font-semibold text-amber-300">
                  ⟳ Updated
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <ModeSwitcher mode="6d" onSelect={onSelectMode} variant="dark" />
              <Link
                href="/categories"
                className="rounded-sm border border-[#2B3B57] bg-[#0F192C] px-3 py-1.5 text-[11px] font-medium text-[#B8C4D8] transition hover:border-[#D6B16A] hover:text-[#E4C78A]"
              >
                ← All Categories
              </Link>
              <Link
                href={deskHref}
                className="rounded-sm border border-[#2B3B57] bg-[#0F192C] px-3 py-1.5 text-[11px] font-medium text-[#E4C78A] transition hover:border-[#D6B16A] hover:text-white"
              >
                {story.primaryDesk} →
              </Link>
            </div>
          </div>

          {/* Headline + Byline + Source CTA */}
          <div className="mt-5 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1">
              <h1 className="font-serif-display text-2xl font-semibold leading-tight text-white text-balance sm:text-4xl">
                {story.title}
              </h1>
              {story.topics.length > 0 ? (
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {story.topics.map((t) => (
                    <Link
                      key={t.slug}
                      href={`/topics/${t.slug}`}
                      className="rounded-full border border-white/15 bg-white/[0.03] px-2.5 py-0.5 text-[10.5px] font-medium transition hover:border-[#D6B16A] hover:text-[#E4C78A]"
                      style={{ color: t.color }}
                    >
                      {t.name}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
              <ContributorByline contributor={contributor} compact onDark />
              <a
                href={story.url}
                target="_blank"
                rel="noopener noreferrer"
                className="gold-gradient inline-flex items-center gap-2 rounded-sm px-4 py-2.5 text-[13px] font-semibold text-[#0B1220] shadow-md transition hover:-translate-y-0.5"
              >
                Read Source ({story.sourceLabel}) ↗
              </a>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <ReactionsBar
              storyId={story.id}
              initialCounts={reactionCounts}
              initialViews={initialViews}
              onDark
            />
            <BookmarkButton storyId={story.id} variant="dark" showLabel />
            <ShareStoryButton
              storyId={story.id}
              title={story.title}
              summary={brief.storySummary}
              categories={[story.primaryDesk as NewsCategory]}
              variant="dark"
              showLabel
            />
            <span className="text-[11px] uppercase tracking-[0.14em] text-[#8B98B0]">
              {brief.scanTimeLabel}
            </span>
          </div>
        </div>
      </header>

      {/* CAUSAL RIPPLE SPINE BODY */}
      <div className="mx-auto max-w-6xl px-5 pb-12 pt-2 sm:px-8">
        {/* Top Glowing Gold Spine Lead-in */}
        <div className="hidden flex-col items-center md:flex" aria-hidden>
          <div className="h-5 w-[2px] bg-gradient-to-b from-[#E4C78A]/20 to-[#E4C78A]" />
          <div className="h-2.5 w-2.5 rounded-full border-2 border-[#E4C78A] bg-[#0B1220] shadow-[0_0_12px_rgba(228,199,138,0.85)]" />
        </div>

        {/* Mobile left-spine wrapper */}
        <div className="relative pl-5 md:pl-0">
          <div
            aria-hidden
            className="absolute bottom-4 left-1.5 top-2 w-[2px] bg-gradient-to-b from-[#E4C78A] via-amber-400/70 to-emerald-400/80 md:hidden"
          />

          {/* NODE 01: WHAT HAPPENED */}
          <section className="relative mt-4 rounded-md border border-[#2C3E5E] bg-[#111B2E]/95 p-5 shadow-[0_14px_40px_rgba(0,0,0,0.4)] sm:p-6 md:mt-0">
            <span
              aria-hidden
              className="absolute -left-[22px] top-6 h-3 w-3 rounded-full border-2 border-[#E4C78A] bg-[#0B1220] shadow-[0_0_10px_rgba(228,199,138,0.9)] md:hidden"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#22314C] pb-3">
              <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E4C78A]">
                <span className="tnum">01</span>
                <span className="text-[#4F6284]">|</span>
                <span>What happened</span>
              </h2>
              {brief.impactScore != null ? (
                <span className="inline-flex items-center gap-2 rounded-full border border-[#D6B16A]/40 bg-[#D6B16A]/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-[#E4C78A] tnum">
                  Impact {brief.impactScore}/100
                </span>
              ) : null}
            </div>

            <div className="mt-4 grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:items-start">
              <div className="min-w-0">
                <p className="font-serif-display text-[17px] leading-8 text-[#F4F2EC]">
                  {brief.storySummary}
                </p>

                {brief.keyFacts.length > 0 ? (
                  <ul className="mt-4 space-y-2 border-t border-[#22314C] pt-4">
                    {brief.keyFacts.slice(0, 5).map((fact, idx) => (
                      <li key={idx} className="flex gap-2.5 text-[13.5px] leading-6 text-[#CED5E3]">
                        <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold text-[#E4C78A] tnum">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <span>{fact}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}

                {brief.whatWeLookedAt.length > 0 ? (
                  <div className="mt-4 rounded-sm border border-[#253552] bg-[#0C1424]/85 p-3.5">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E4C78A]">
                      Key Signals &amp; Evidence
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {brief.whatWeLookedAt.map((item, idx) => (
                        <li key={idx} className="flex gap-2 text-[12.5px] leading-5 text-[#BFC9DC]">
                          <span aria-hidden className="text-[#D6B16A]">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {brief.whyItCouldSucceed ? (
                  <div className="mt-3.5 rounded-sm border-l-2 border-emerald-400/70 bg-emerald-950/20 px-3.5 py-3">
                    <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                      Why This Moves the Needle / Viability
                    </div>
                    <p className="mt-1.5 text-[13.5px] leading-6 text-[#DCE4F0]">
                      {brief.whyItCouldSucceed}
                    </p>
                  </div>
                ) : null}

                {brief.publisherExcerpt ? (
                  <blockquote className="mt-4 border-l-2 border-[#D6B16A]/65 bg-[#0C1424]/80 px-3.5 py-2.5 text-[12.5px] leading-6 text-[#AEB8CC]">
                    “{brief.publisherExcerpt}”
                    <span className="mt-1 block text-[10px] uppercase tracking-[0.12em] text-[#7D8BA5]">
                      Publisher excerpt · {story.sourceLabel}
                    </span>
                  </blockquote>
                ) : null}
              </div>

              {/* Right Media Frame + Telemetry Callouts */}
              <div className="space-y-3 border-t border-[#22314C] pt-4 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                <figure className="overflow-hidden rounded-sm border border-[#253552] bg-[#0C1424]">
                  <SmartImage
                    src={story.heroImage}
                    alt={story.title}
                    className="aspect-[16/9] w-full"
                    fallbackLabel={story.primaryDesk}
                    fallbackAccent={story.deskColor}
                  />
                  <figcaption className="flex items-center justify-between gap-2 border-t border-[#22314C] px-3 py-1.5 text-[10px] uppercase tracking-[0.14em] text-[#8D9BB5]">
                    <span className="truncate">{story.sourceLabel}</span>
                    <span className="shrink-0 text-[#E4C78A]">{story.primaryDesk}</span>
                  </figcaption>
                </figure>

                <div className="grid grid-cols-3 gap-2.5">
                  {brief.headlineMetrics.map((m, i) => (
                    <div
                      key={`${m.label}-${i}`}
                      className="rounded-sm border border-[#253552] bg-[#0D1627] p-3"
                    >
                      <div className="truncate font-serif-display text-lg font-bold text-[#E4C78A] sm:text-2xl tnum">
                        {m.value}
                      </div>
                      <div className="mt-1 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#8D9BB5]">
                        {m.label}
                      </div>
                    </div>
                  ))}

                  {brief.entities.length > 0 ? (
                    <div className="col-span-3 mt-1 flex flex-wrap gap-1.5">
                      {brief.entities.slice(0, 6).map((ent) => (
                        <span
                          key={ent}
                          className="rounded-full border border-[#2A3B58] bg-[#0D1627] px-2.5 py-0.5 text-[11px] text-[#C4CDE0]"
                        >
                          {ent}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </section>

          {/* DESKTOP SYMMETRIC GLOWING GOLD BRANCH CONNECTOR (01 -> 02A & 02B) */}
          <div className="hidden md:block" aria-hidden>
            <svg
              viewBox="0 0 1000 62"
              preserveAspectRatio="none"
              className="h-14 w-full overflow-visible"
            >
              <defs>
                <linearGradient id="branchLeft6d" x1="50%" y1="0%" x2="25%" y2="100%">
                  <stop offset="0%" stopColor="#E4C78A" />
                  <stop offset="100%" stopColor="#F59E0B" />
                </linearGradient>
                <linearGradient id="branchRight6d" x1="50%" y1="0%" x2="75%" y2="100%">
                  <stop offset="0%" stopColor="#E4C78A" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>
              </defs>
              {/* Left branch to 02A */}
              <path
                d="M 500 0 L 500 22 C 500 36, 488 36, 470 36 L 268 36 C 254 36, 250 42, 250 56"
                fill="none"
                stroke="url(#branchLeft6d)"
                strokeWidth="2.5"
              />
              {/* Right branch to 02B */}
              <path
                d="M 500 0 L 500 22 C 500 36, 512 36, 530 36 L 732 36 C 746 36, 750 42, 750 56"
                fill="none"
                stroke="url(#branchRight6d)"
                strokeWidth="2.5"
              />
              <circle cx="500" cy="4" r="5" fill="#0B1220" stroke="#E4C78A" strokeWidth="2.5" />
              <circle cx="250" cy="56" r="5" fill="#0B1220" stroke="#F59E0B" strokeWidth="2.5" />
              <circle cx="750" cy="56" r="5" fill="#0B1220" stroke="#34D399" strokeWidth="2.5" />
            </svg>
          </div>

          {/* SPLIT NODES 02A (RISK & EXPOSURE) & 02B (BUILDER OPPORTUNITY) */}
          <div className="mt-4 grid gap-5 md:mt-0 md:grid-cols-2">
            {/* 02A: RISK & EXPOSURE */}
            <section className="relative flex flex-col rounded-md border border-amber-500/40 bg-gradient-to-br from-[#271619] via-[#171C2B] to-[#11192A] p-5 shadow-lg sm:p-6">
              <span
                aria-hidden
                className="absolute -left-[22px] top-6 h-3 w-3 rounded-full border-2 border-amber-400 bg-[#0B1220] md:hidden"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-amber-300">
                  02A <span className="mx-1 text-amber-500/50">|</span> Risk &amp; Exposure (90-Day)
                </h2>
                <span className={`rounded-sm border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${riskBadgeStyle}`}>
                  {"// "}{brief.riskLevel}
                </span>
              </div>
              <h3 className="mt-3 font-serif-display text-xl font-semibold text-white">
                {brief.riskHeadline}
              </h3>
              <p className="mt-2.5 flex-1 text-[14px] leading-6 text-[#D8DCE6]">
                {brief.riskSummary}
              </p>
              {story.impacts.length > 0 ? (
                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-amber-500/20 pt-3">
                  <span className="text-[10px] uppercase tracking-[0.14em] text-amber-200/70">
                    Exposed vectors:
                  </span>
                  {story.impacts.map((imp) => (
                    <span
                      key={imp}
                      className="rounded-sm border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 text-[10.5px] text-amber-100"
                    >
                      {imp}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>

            {/* 02B: BUILDER OPPORTUNITY */}
            <section className="relative flex flex-col rounded-md border border-emerald-500/40 bg-gradient-to-br from-[#102622] via-[#131F2C] to-[#11192A] p-5 shadow-lg sm:p-6">
              <span
                aria-hidden
                className="absolute -left-[22px] top-6 h-3 w-3 rounded-full border-2 border-emerald-400 bg-[#0B1220] md:hidden"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[11px] font-semibold uppercase tracking-[0.18em] text-emerald-300">
                  02B <span className="mx-1 text-emerald-500/50">|</span> Builder Opportunity
                </h2>
                <span className="rounded-sm border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
                  {"// "}{brief.opportunityTag}
                </span>
              </div>
              <h3 className="mt-3 font-serif-display text-xl font-semibold text-white">
                {brief.opportunityHeadline}
              </h3>
              <p className="mt-2.5 flex-1 text-[14px] leading-6 text-[#D8DCE6]">
                {brief.opportunitySummary}
              </p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-500/20 pt-3 text-[11.5px]">
                <span className="text-emerald-200/80">
                  {brief.confidence ? `${brief.confidence} confidence` : "Opportunity signal"}
                </span>
                {ideasCount > 0 ? (
                  <a
                    href="#ideas-drawer"
                    className="font-semibold text-[#E4C78A] underline decoration-[#E4C78A]/50 underline-offset-4 hover:text-white"
                  >
                    ⚡ {ideasCount} sparked startup idea{ideasCount === 1 ? "" : "s"} ↓
                  </a>
                ) : null}
              </div>
            </section>
          </div>

          {/* DESKTOP SYMMETRIC GLOWING GOLD MERGE CONNECTOR (02A & 02B -> 03) */}
          <div className="hidden md:block" aria-hidden>
            <svg
              viewBox="0 0 1000 58"
              preserveAspectRatio="none"
              className="h-12 w-full overflow-visible"
            >
              <defs>
                <linearGradient id="mergeLeft6d" x1="25%" y1="0%" x2="50%" y2="100%">
                  <stop offset="0%" stopColor="#F59E0B" />
                  <stop offset="100%" stopColor="#E4C78A" />
                </linearGradient>
                <linearGradient id="mergeRight6d" x1="75%" y1="0%" x2="50%" y2="100%">
                  <stop offset="0%" stopColor="#34D399" />
                  <stop offset="100%" stopColor="#E4C78A" />
                </linearGradient>
              </defs>
              <path
                d="M 250 0 C 250 18, 256 24, 272 24 L 474 24 C 492 24, 500 30, 500 52"
                fill="none"
                stroke="url(#mergeLeft6d)"
                strokeWidth="2.5"
              />
              <path
                d="M 750 0 C 750 18, 744 24, 728 24 L 526 24 C 508 24, 500 30, 500 52"
                fill="none"
                stroke="url(#mergeRight6d)"
                strokeWidth="2.5"
              />
              <circle cx="500" cy="52" r="5" fill="#0B1220" stroke="#E4C78A" strokeWidth="2.5" />
            </svg>
          </div>

          {/* NODE 03: CONCRETE NEXT MOVE & WATCHLIST */}
          <section className="relative mt-4 rounded-md border border-[#D6B16A]/55 bg-gradient-to-r from-[#16233B] via-[#131E33] to-[#1A2538] p-5 shadow-[0_14px_40px_rgba(0,0,0,0.4)] sm:p-6 md:mt-0">
            <span
              aria-hidden
              className="absolute -left-[22px] top-6 h-3 w-3 rounded-full border-2 border-[#E4C78A] bg-[#0B1220] md:hidden"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D6B16A]/25 pb-3">
              <h2 className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-[#E4C78A]">
                <span className="tnum">03</span>
                <span className="text-[#5C6E8F]">|</span>
                <span>Concrete Next Move &amp; Watchlist</span>
              </h2>
              {story.alsoOnLabels.length > 0 ? (
                <span className="text-[11px] text-[#9AA8C0]">
                  Also covered by: {story.alsoOnLabels.join(", ")}
                </span>
              ) : null}
            </div>

            <div className="mt-4 grid gap-6 lg:grid-cols-[1.25fr_1fr]">
              <div className="rounded-sm border-l-4 border-[#E4C78A] bg-[#0C1526]/85 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E4C78A]">
                    Builder Action — 3-Step Execution Plan
                  </div>
                  <CopyBriefButton story={story} brief={brief} variant="dark" />
                </div>
                <p className="mt-2.5 text-[14.5px] font-medium leading-6 text-white">
                  {brief.builderMove}
                </p>
                {brief.actionChecklist.length > 0 ? (
                  <ol className="mt-3 space-y-2 border-t border-[#22314C] pt-3">
                    {brief.actionChecklist.map((step, idx) => (
                      <li key={idx} className="flex gap-2.5 text-[13px] leading-5 text-[#D2DAE8]">
                        <span className="tnum mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#D6B16A]/50 bg-[#D6B16A]/10 font-mono text-[10.5px] font-semibold text-[#E4C78A]">
                          {idx + 1}
                        </span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
                <div className="mt-3.5 flex flex-wrap items-center gap-3 text-[12px]">
                  <a
                    href={story.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[#E4C78A] underline decoration-[#E4C78A]/50 underline-offset-4 hover:text-white"
                  >
                    Verify primary specs at {story.sourceLabel} ↗
                  </a>
                </div>
              </div>

              <div>
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#9AA8C0]">
                  Signals to Watch Next
                </div>
                <ul className="mt-2.5 space-y-2">
                  {brief.watchSignals.map((w, i) => (
                    <li key={i} className="flex gap-2.5 text-[13px] leading-6 text-[#DCE2EE]">
                      <span aria-hidden className="mt-0.5 text-[#E4C78A]">▸</span>
                      <span>{w}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* How We Dissected This Story → Best Opportunity */}
            <div className="mt-5 border-t border-[#D6B16A]/25 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E4C78A]">
                  How We Dissected This Story → Best Idea Anatomy
                </div>
                <span className="rounded-full border border-[#D6B16A]/45 bg-[#D6B16A]/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#E4C78A]">
                  Lens · {brief.dissection.lens}
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-sm border border-[#243554] bg-[#0B1424]/90 p-3">
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#9AA8C0]">
                    1 · Acute Friction
                  </div>
                  <p className="mt-1.5 text-[12px] leading-5 text-[#DCE3F0]">
                    {brief.dissection.frictionPoint}
                  </p>
                </div>
                <div className="rounded-sm border border-[#243554] bg-[#0B1424]/90 p-3">
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-[#9AA8C0]">
                    2 · Affected Group
                  </div>
                  <p className="mt-1.5 text-[12px] leading-5 text-[#DCE3F0]">
                    {brief.dissection.affectedGroup}
                  </p>
                </div>
                <div className="rounded-sm border border-amber-500/25 bg-[#1B1620]/90 p-3">
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-amber-300">
                    3 · Risk / Safety Vector
                  </div>
                  <p className="mt-1.5 line-clamp-4 text-[12px] leading-5 text-[#DCE3F0]">
                    {brief.dissection.riskOrSafetyVector}
                  </p>
                </div>
                <div className="rounded-sm border border-emerald-500/25 bg-[#0F2022]/90 p-3">
                  <div className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
                    4 · Best Idea Wedge
                  </div>
                  <p className="mt-1.5 line-clamp-4 text-[12px] leading-5 text-[#DCE3F0]">
                    {brief.dissection.bestIdeaWedge}
                  </p>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Clean Collapsible Secondary Sections (zero clutter above the fold) */}
        <SecondaryDrawers
          theme="dark"
          ideasCount={ideasCount}
          commentCount={commentCount}
          hasSecondaryPulse={hasSecondaryPulse}
          ideasNode={ideasNode}
          pulseNode={pulseNode}
          commentsNode={commentsNode}
          relatedNode={relatedNode}
          provenanceNotice={provenanceNotice}
        />
      </div>
    </div>
  );
}

/* ============================================================================
   VIEW 2 — 6F WARM IVORY BROADSHEET PAPER DOSSIER
   ============================================================================ */

function isNearDuplicateCopy(a: string, b: string): boolean {
  const norm = (s: string) =>
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2);
  const wa = norm(a);
  const wb = new Set(norm(b));
  if (!wa.length || !wb.size) return false;
  let hits = 0;
  for (const w of wa) {
    if (wb.has(w)) hits += 1;
  }
  return hits / Math.min(wa.length, wb.size) >= 0.6;
}

function PaperDossier6F({
  story,
  brief,
  contributor,
  reactionCounts,
  initialViews,
  ideasCount,
  commentCount,
  hasSecondaryPulse,
  ideasNode,
  pulseNode,
  commentsNode,
  relatedNode,
  provenanceNotice,
  onSelectMode,
}: Omit<StoryPostViewProps, "initialMode"> & { onSelectMode: (m: StoryViewMode) => void }) {
  const deskSlug = categorySlug(story.primaryDesk as NewsCategory);
  const deskHref = story.primaryDesk && story.primaryDesk !== "Top News" ? `/category/${deskSlug}` : "/categories";
  const showRiskSub = !isNearDuplicateCopy(brief.riskSummary, brief.whyItMatters);
  const showOpportunitySub =
    !isNearDuplicateCopy(brief.opportunitySummary, brief.whyItMatters) &&
    !isNearDuplicateCopy(brief.opportunitySummary, brief.riskSummary);

  return (
    <div data-story-layout="6f" className="min-h-screen bg-[#FAF7F2] text-[#142033]">
      <div className="mx-auto max-w-6xl px-5 pb-14 pt-6 sm:px-8">
        {/* Breadcrumb & Section Navigation Bar */}
        <nav
          aria-label="Breadcrumb"
          className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#5B687C]"
        >
          <Link href="/" className="transition hover:text-[#142033]">
            Home
          </Link>
          <span aria-hidden className="text-[#A89C87]">›</span>
          <Link href="/categories" className="transition hover:text-[#142033]">
            Categories
          </Link>
          <span aria-hidden className="text-[#A89C87]">›</span>
          <Link href={deskHref} className="font-semibold text-[#8A621D] transition hover:text-[#142033]">
            {story.primaryDesk}
          </Link>
          <span aria-hidden className="text-[#A89C87]">›</span>
          <span className="truncate text-[#142033]">Insights Brief</span>
        </nav>

        {/* Classic Broadsheet Masthead Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
          <div>
            <div className="font-serif-display text-xl font-bold tracking-[0.04em] text-[#142033] sm:text-2xl">
              NAVIGATORS INSIGHTS
            </div>
            <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-[#6B5B3E]">
              The Paper-Edition Dispatch · {story.primaryDesk} ·{" "}
              <PostedDate at={story.publishedAt} className="text-[#6B5B3E]" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ModeSwitcher mode="6f" onSelect={onSelectMode} variant="paper" />
            <Link
              href="/categories"
              className="rounded-sm border border-[#C9BEA8] bg-[#F2ECE1] px-3 py-1.5 text-[11px] font-semibold text-[#142033] transition hover:border-[#142033]"
            >
              ← All Categories
            </Link>
            <Link
              href={deskHref}
              className="rounded-sm border border-[#C9BEA8] bg-[#F2ECE1] px-3 py-1.5 text-[11px] font-semibold text-[#6B4E1B] transition hover:border-[#142033] hover:text-[#142033]"
            >
              {story.primaryDesk} →
            </Link>
          </div>
        </div>
        {/* Double Broadsheet Rule */}
        <div className="border-t-2 border-[#142033] pt-0.5">
          <div className="border-t border-[#B88B3D]" />
        </div>

        {/* Headline + Circular Engraved Brass Impact Seal */}
        <header className="mt-6 grid gap-6 lg:grid-cols-[1fr_144px] lg:items-start">
          <div className="min-w-0">
            <h1 className="font-serif-display text-3xl font-bold leading-[1.1] tracking-tight text-[#142033] text-balance sm:text-5xl">
              {story.title}
            </h1>

            <div className="mt-5 flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-3">
                <ContributorAvatar contributor={contributor} size={48} />
                <div>
                  <div className="text-[12px] font-bold uppercase tracking-[0.12em] text-[#142033]">
                    By {contributor.name}
                  </div>
                  <div className="text-[11px] uppercase tracking-[0.12em] text-[#5B687C]">
                    {contributor.role} · {brief.scanTimeLabel}
                  </div>
                </div>
              </div>

              <a
                href={story.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-sm bg-[#142033] px-4 py-2.5 text-[12.5px] font-semibold text-[#FAF7F2] transition hover:bg-[#253352]"
              >
                Read original at {story.sourceLabel} ↗
              </a>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <ReactionsBar
                storyId={story.id}
                initialCounts={reactionCounts}
                initialViews={initialViews}
                onDark={false}
              />
              <BookmarkButton storyId={story.id} variant="paper" showLabel />
              <ShareStoryButton
                storyId={story.id}
                title={story.title}
                summary={brief.storySummary}
                categories={[story.primaryDesk as NewsCategory]}
                variant="paper"
                showLabel
              />
              {story.topics.slice(0, 4).map((t) => (
                <Link
                  key={t.slug}
                  href={`/topics/${t.slug}`}
                  className="rounded-full border border-[#D4C9B6] bg-[#F2ECE0] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#2E3F5C] transition hover:border-[#B88B3D]"
                >
                  {t.name}
                </Link>
              ))}
            </div>
          </div>

          {/* Circular Engraved Brass Impact Seal */}
          <div className="flex lg:justify-end">
            <div className="flex h-28 w-28 flex-col items-center justify-center rounded-full border-4 border-[#142033] bg-[#F3EDE1] p-2 text-center shadow-sm ring-2 ring-[#B88B3D] ring-offset-2 ring-offset-[#FAF7F2]">
              <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#6B5B3E]">
                {brief.impactScore != null ? "Impact" : "Desk"}
              </span>
              <span className="mt-0.5 font-serif-display text-2xl font-bold leading-none text-[#142033] tnum">
                {brief.impactScore != null ? `${brief.impactScore}/100` : "Brief"}
              </span>
              <span className="mt-1 text-[8.5px] font-bold uppercase tracking-[0.14em] text-[#253352]">
                {brief.riskLevel} Priority
              </span>
            </div>
          </div>
        </header>

        {/* Two-Column Broadsheet Spine Layout */}
        <div className="mt-8 grid gap-10 border-t border-[#DED5C5] pt-8 lg:grid-cols-[1.08fr_1fr]">
          {/* LEFT COLUMN: Vertical Navy-and-Gold Numbered Spine (01 & 02) */}
          <div className="relative pl-12">
            {/* Double navy + gold vertical spine line */}
            <div
              aria-hidden
              className="absolute bottom-2 left-4 top-2 w-[3px] border-l-2 border-r border-[#142033] border-r-[#B88B3D]"
            />

            {/* 01 THE FULL STORY */}
            <section className="relative">
              <span
                aria-hidden
                className="absolute -left-12 top-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#B88B3D] bg-[#142033] font-serif-display text-xs font-bold text-[#FAF7F2] tnum"
              >
                01
              </span>
              <h2 className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#142033]">
                01 · The Full Story
              </h2>
              <figure className="mt-3 overflow-hidden rounded-sm border border-[#D8CEBC] bg-[#F2ECE1]">
                <SmartImage
                  src={story.heroImage}
                  alt={story.title}
                  className="aspect-[16/9] w-full"
                  fallbackLabel={story.primaryDesk}
                  fallbackAccent={story.deskColor}
                />
                <figcaption className="flex items-center justify-between gap-2 border-t border-[#D8CEBC] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#6B5B3E]">
                  <span className="truncate">{story.sourceLabel}</span>
                  <span className="shrink-0">{story.primaryDesk}</span>
                </figcaption>
              </figure>
              <p className="mt-4 font-serif-display text-[17px] leading-8 text-[#1C2A42]">
                {brief.storySummary}
              </p>

              {brief.whatWeLookedAt.length > 0 ? (
                <div className="mt-4 rounded-sm border border-[#D8CEBC] bg-[#F3EDE1] p-4">
                  <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#6B5B3E]">
                    Key Signals &amp; Evidence
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {brief.whatWeLookedAt.map((item, idx) => (
                      <li key={idx} className="flex gap-2 text-[13px] leading-5 text-[#223350]">
                        <span aria-hidden className="font-bold text-[#9C7129]">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {brief.whyItCouldSucceed ? (
                <div className="mt-4 border-l-4 border-[#142033] bg-[#F5F0E6] px-4 py-3">
                  <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#142033]">
                    Why This Moves the Needle / Viability
                  </div>
                  <p className="mt-1.5 text-[13.5px] leading-6 text-[#1E2E47]">
                    {brief.whyItCouldSucceed}
                  </p>
                </div>
              ) : null}

              {brief.publisherExcerpt ? (
                <blockquote className="mt-5 border-y border-[#DFD6C7] py-4 pl-2">
                  <p className="font-serif-display text-[16px] italic leading-7 text-[#223350]">
                    <span aria-hidden className="mr-1 font-serif-display text-2xl font-bold text-[#B88B3D]">
                      “
                    </span>
                    {brief.publisherExcerpt}
                    <span aria-hidden className="ml-1 font-serif-display text-2xl font-bold text-[#B88B3D]">
                      ”
                    </span>
                  </p>
                  <footer className="mt-1.5 text-[10.5px] font-semibold uppercase tracking-[0.16em] text-[#6B5B3E]">
                    — {story.sourceLabel} (Publisher Teaser)
                  </footer>
                </blockquote>
              ) : null}
            </section>

            {/* 02 KEY FACTS */}
            <section className="relative mt-9">
              <span
                aria-hidden
                className="absolute -left-12 top-0 flex h-9 w-9 items-center justify-center rounded-full border-2 border-[#B88B3D] bg-[#142033] font-serif-display text-xs font-bold text-[#FAF7F2] tnum"
              >
                02
              </span>
              <h2 className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#142033]">
                02 · Key Facts
              </h2>
              <ol className="mt-3 space-y-3">
                {brief.keyFacts.map((fact, idx) => (
                  <li key={idx} className="flex gap-2.5 text-[14px] leading-6 text-[#23324D]">
                    <span className="mt-0.5 shrink-0 font-serif-display text-sm font-bold text-[#9C7129] tnum">
                      {idx + 1}.
                    </span>
                    <span>{fact}</span>
                  </li>
                ))}
              </ol>

              {brief.entities.length > 0 ? (
                <div className="mt-5 flex flex-wrap gap-1.5 border-t border-[#E2DACB] pt-4">
                  {brief.entities.map((ent) => (
                    <span
                      key={ent}
                      className="rounded-full border border-[#D4C9B6] bg-[#F1EBE0] px-2.5 py-0.5 text-[11px] font-medium text-[#2A3B56]"
                    >
                      {ent}
                    </span>
                  ))}
                </div>
              ) : null}
            </section>
          </div>

          {/* RIGHT COLUMN: 03 Deep-Navy Plate + 04 Warm Brass Plate */}
          <div className="space-y-7">
            {/* 03 WHY IT MATTERS IN 90 DAYS */}
            <section>
              <h2 className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#142033]">
                03 · Why It Matters in 90 Days
              </h2>
              <div className="mt-3 rounded-md bg-[#253352] p-5 text-[#F8F5EE] shadow-sm sm:p-6">
                <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#E4C78A]">
                  The 90-Day Strategic Horizon
                </div>
                <p className="mt-2.5 text-[14.5px] leading-6 text-[#F5F2EA]">
                  {brief.whyItMatters}
                </p>
                {showRiskSub || showOpportunitySub ? (
                  <div className="mt-4 space-y-2.5 border-t border-white/15 pt-4 text-[13px] leading-5">
                    {showRiskSub ? (
                      <p className="text-[#E9E4D8]">
                        <strong className="font-semibold uppercase tracking-[0.08em] text-amber-300">
                          Risk Exposure:{" "}
                        </strong>
                        {brief.riskSummary}
                      </p>
                    ) : null}
                    {showOpportunitySub ? (
                      <p className="text-[#E9E4D8]">
                        <strong className="font-semibold uppercase tracking-[0.08em] text-emerald-300">
                          Builder Upside:{" "}
                        </strong>
                        {brief.opportunitySummary}
                      </p>
                    ) : null}
                  </div>
                ) : null}
              </div>
            </section>

            {/* 04 BUILDER ACTION & SIGNALS TO WATCH */}
            <section>
              <h2 className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#142033]">
                04 · Builder Action &amp; Signals to Watch
              </h2>
              <div className="mt-3 rounded-md border border-[#B88B3D]/70 bg-[#E6CFA0]/55 p-5 text-[#142033] shadow-sm sm:p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#B88B3D]/35 pb-3">
                  <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#5D461E]">
                    3-Step Action Checklist &amp; Brief Export
                  </span>
                  <CopyBriefButton story={story} brief={brief} variant="paper" />
                </div>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#5D461E]">
                      Immediate Action Plan
                    </div>
                    <p className="mt-2 text-[13.5px] font-medium leading-6 text-[#142033]">
                      ✓ {brief.builderMove}
                    </p>
                    {brief.actionChecklist.length > 0 ? (
                      <ol className="mt-3 space-y-1.5 border-t border-[#B88B3D]/30 pt-2.5">
                        {brief.actionChecklist.map((step, idx) => (
                          <li key={idx} className="flex gap-2 text-[12.5px] leading-5 text-[#1E2E47]">
                            <span className="tnum shrink-0 font-bold text-[#6B4E1B]">{idx + 1}.</span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    ) : null}
                  </div>
                  <div className="border-t border-[#B88B3D]/35 pt-4 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
                    <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#5D461E]">
                      Signals to Watch
                    </div>
                    <ul className="mt-2 space-y-1.5">
                      {brief.watchSignals.map((w, i) => (
                        <li key={i} className="flex gap-2 text-[13px] leading-5 text-[#1E2E47]">
                          <span aria-hidden className="font-bold text-[#8A621D]">▸</span>
                          <span>{w}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </section>

            {/* 05 STORY DISSECTION → IDEA ANATOMY */}
            <section>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[12px] font-bold uppercase tracking-[0.18em] text-[#142033]">
                  05 · How We Dissected This Story → Opportunity
                </h2>
                <span className="rounded-full border border-[#B88B3D]/60 bg-[#F3EDE1] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#6B4E1B]">
                  {brief.dissection.lens}
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-sm border border-[#D8CEBC] bg-[#F5F0E6] p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#6B5B3E]">
                    1 · Friction Point
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-5 text-[#1E2E47]">
                    {brief.dissection.frictionPoint}
                  </p>
                </div>
                <div className="rounded-sm border border-[#D8CEBC] bg-[#F5F0E6] p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#6B5B3E]">
                    2 · Affected People / Industry
                  </div>
                  <p className="mt-1.5 text-[12.5px] leading-5 text-[#1E2E47]">
                    {brief.dissection.affectedGroup}
                  </p>
                </div>
                <div className="rounded-sm border border-[#D8CEBC] bg-[#F5F0E6] p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#8A3B28]">
                    3 · Risk / Safety Vector
                  </div>
                  <p className="mt-1.5 line-clamp-4 text-[12.5px] leading-5 text-[#1E2E47]">
                    {brief.dissection.riskOrSafetyVector}
                  </p>
                </div>
                <div className="rounded-sm border border-[#D8CEBC] bg-[#F5F0E6] p-3.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#1D5C43]">
                    4 · Best Idea Wedge
                  </div>
                  <p className="mt-1.5 line-clamp-4 text-[12.5px] leading-5 text-[#1E2E47]">
                    {brief.dissection.bestIdeaWedge}
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>

        {/* Clean Collapsible Secondary Sections (Paper-styled) */}
        <SecondaryDrawers
          theme="paper"
          ideasCount={ideasCount}
          commentCount={commentCount}
          hasSecondaryPulse={hasSecondaryPulse}
          ideasNode={ideasNode}
          pulseNode={pulseNode}
          commentsNode={commentsNode}
          relatedNode={relatedNode}
          provenanceNotice={provenanceNotice}
        />
      </div>
    </div>
  );
}

/* ============================================================================
   SHARED COLLAPSIBLE SECONDARY DRAWERS (keeps above-the-fold razor clean)
   ============================================================================ */

function SecondaryDrawers({
  theme,
  ideasCount,
  commentCount,
  hasSecondaryPulse,
  ideasNode,
  pulseNode,
  commentsNode,
  relatedNode,
  provenanceNotice,
}: {
  theme: "dark" | "paper";
  ideasCount: number;
  commentCount: number;
  hasSecondaryPulse: boolean;
  ideasNode: ReactNode;
  pulseNode: ReactNode;
  commentsNode: ReactNode;
  relatedNode: ReactNode;
  provenanceNotice: string;
}) {
  const dark = theme === "dark";
  const drawerClass = dark
    ? "group rounded-md border border-[#243450] bg-[#101A2C] text-[#E8E6DF]"
    : "group rounded-md border border-[#D8CEBC] bg-[#F4EFE4] text-[#142033]";
  const summaryClass = dark
    ? "flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#DCE2EE] hover:text-[#E4C78A]"
    : "flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-[12px] font-bold uppercase tracking-[0.16em] text-[#142033] hover:text-[#8A621D]";
  const innerClass = dark
    ? "border-t border-[#22314C] px-5 pb-5 pt-2"
    : "border-t border-[#DED5C5] bg-[#FAF7F2] px-5 pb-5 pt-2 text-[#142033]";

  return (
    <div className="mt-8 space-y-3">
      {ideasCount > 0 ? (
        <details id="ideas-drawer" className={drawerClass}>
          <summary className={summaryClass}>
            <span>
              <span className="mr-2 text-[#D6B16A]">⚡</span>
              Startup Ideas Sparked by This Story ({ideasCount})
            </span>
            <span className="text-[11px] font-normal opacity-70 transition group-open:rotate-45">+</span>
          </summary>
          <div className={innerClass}>{ideasNode}</div>
        </details>
      ) : null}

      {hasSecondaryPulse ? (
        <details className={drawerClass}>
          <summary className={summaryClass}>
            <span>
              <span className="mr-2 text-[#D6B16A]">◎</span>
              World Pulse, Wire Presence &amp; Connected Signals
            </span>
            <span className="text-[11px] font-normal opacity-70 transition group-open:rotate-45">+</span>
          </summary>
          <div className={innerClass}>{pulseNode}</div>
        </details>
      ) : null}

      <details className={drawerClass}>
        <summary className={summaryClass}>
          <span>
            <span className="mr-2 text-[#D6B16A]">💬</span>
            Community Discussion ({commentCount})
          </span>
          <span className="text-[11px] font-normal opacity-70 transition group-open:rotate-45">+</span>
        </summary>
        <div className={innerClass}>{commentsNode}</div>
      </details>

      {/* Related stories */}
      <div className={dark ? "pt-4" : "pt-4"}>{relatedNode}</div>

      {/* Discreet single-line source credit + dedicated About link */}
      <p
        className={`mt-8 border-t pt-4 text-[11.5px] leading-5 ${
          dark ? "border-[#22314C] text-[#7E8BA3]" : "border-[#DCD3C3] text-[#5B687C]"
        }`}
      >
        {provenanceNotice}{" "}
        <Link
          href="/about#how-we-work"
          className={`font-semibold underline underline-offset-4 ${
            dark
              ? "text-[#E4C78A] decoration-[#E4C78A]/50 hover:text-white"
              : "text-[#142033] decoration-[#B88B3D] hover:text-[#8A621D]"
          }`}
        >
          How we work →
        </Link>
      </p>
    </div>
  );
}
