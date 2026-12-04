"use client";

import Link from "next/link";
import { useState } from "react";
import { categoryColor } from "@/lib/categories";
import { ideaConvictionScore } from "@/lib/ideaQuality";
import { ideaPath } from "@/lib/ideaSlug";
import { storyPath } from "@/lib/storySlug";
import type { GeneratedIdea } from "@/lib/types";
import { PostedDate } from "@/components/PostedDate";

async function copyText(text: string): Promise<boolean> {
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

function buildIdeaSpecMarkdown(idea: GeneratedIdea, cleanMvp: string | null): string {
  return [
    `# Venture Build Spec: ${idea.title}`,
    `Format: ${idea.format ?? "Micro-SaaS"} | Market Signal: ${idea.marketSignal}/100 | Novelty: ${idea.novelty}/100 | Buildability: ${idea.feasibility}/100`,
    `Triggered by: ${idea.storyTitle}${idea.storyUrl ? ` (${idea.storyUrl})` : ""}`,
    "",
    "## Problem",
    idea.problem,
    "",
    "## What We Looked At",
    idea.whatWeLookedAt ?? idea.inspiration,
    "",
    "## Product Overview",
    idea.description,
    "",
    "## Why It Can Succeed",
    idea.whyItCanSucceed ?? idea.whyNow ?? "Clear near-term operational urgency.",
    "",
    "## Incumbent Landscape & Unmet Gap",
    idea.incumbentGap ?? "Legacy suites are slow and over-bundled for this narrow wedge.",
    "",
    "## Target Paying Buyer (ICP)",
    idea.audience ?? "Operations and engineering leads.",
    "",
    "## 2-Week MVP Wedge",
    cleanMvp ?? "Ship a focused single-workflow diagnostic or automation MVP.",
    "",
    "## Why Now",
    idea.whyNow ?? idea.inspiration,
  ].join("\n");
}

function buildValidationMarkdown(idea: GeneratedIdea): string {
  const v = idea.validation;
  const lines = [
    `# 7-Day Validation & Smoke Test: ${idea.title}`,
    `Target Buyer: ${idea.audience ?? "Affected operators"}`,
    "",
    v ? `Hypothesis: ${v.hypothesis}` : `Hypothesis: Target buyers will test a focused solution for "${idea.title}".`,
    v ? `First Experiment: ${v.firstExperiment}` : "First Experiment: Ship a 1-page interactive diagnostic demo and share directly with 15 ICP buyers.",
    v ? `Prove / Kill Metric: ${v.successMetric}` : "Prove / Kill Metric: 10+ qualified sign-ups and 3+ paid pilot commitments in 7 days.",
    v ? `Estimated Cost: ${v.costEstimate}` : "Estimated Cost: Weekend sprint · <$50.",
  ];
  if (v?.weekOne.length) {
    lines.push("", "## Week-One Execution Steps", ...v.weekOne.map((s, i) => `${i + 1}. ${s}`));
  }
  return lines.join("\n");
}

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={`${label}: ${value}/100`}>
      <span className="text-[9.5px] uppercase tracking-[0.12em] text-muted">{label}</span>
      <span className="h-1 w-9 overflow-hidden rounded-full bg-surface-3">
        <span
          className="block h-full rounded-full bg-gradient-to-r from-indigo to-gold"
          style={{ width: `${value}%` }}
        />
      </span>
      <span className="text-[10px] font-semibold text-ink-soft tnum">{value}</span>
    </span>
  );
}

export function IdeaCard({ idea }: { idea: GeneratedIdea }) {
  const [copiedKind, setCopiedKind] = useState<"spec" | "test" | null>(null);
  const primary = idea.categories[0];
  const color = primary ? categoryColor(primary) : "#758093";
  const isAiBrief = idea.model !== "deterministic";
  const conviction = ideaConvictionScore(idea);
  const cleanMvp = idea.approach
    ? idea.approach
        .replace(/^(?:mvp\s*:\s*|mvp\s+is\s+)/i, (m) => (m.toLowerCase().includes("is") ? "A " : ""))
        .replace(/^A a\s+/i, "A ")
        .replace(/^A an\s+/i, "An ")
    : null;

  async function handleCopy(kind: "spec" | "test") {
    const text =
      kind === "spec"
        ? buildIdeaSpecMarkdown(idea, cleanMvp)
        : buildValidationMarkdown(idea);
    if (await copyText(text)) {
      setCopiedKind(kind);
      setTimeout(() => setCopiedKind((prev) => (prev === kind ? null : prev)), 2200);
    }
  }

  return (
    <article className="paper-card paper-card-hover flex h-full flex-col p-5">
      {/* Chips + conviction & meters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {primary ? (
            <span
              className="inline-flex items-center rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white"
              style={{ background: color }}
            >
              {primary}
            </span>
          ) : null}
          <span
            className={`inline-flex items-center rounded-sm border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] ${
              isAiBrief
                ? "border-gold/45 bg-gold/10 text-gold"
                : "border-rule bg-surface-2 text-muted"
            }`}
          >
            {isAiBrief ? "✦ AI Venture Brief" : "◆ Structured Blueprint"}
          </span>
        </div>
        <span
          className="rounded-sm border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-emerald-600 dark:text-emerald-300 tnum"
          title="Composite conviction score (market signal, feasibility, novelty, synthesis depth)"
        >
          Conviction {conviction}
        </span>
      </div>

      {/* Title + format pill */}
      <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-serif-display text-xl font-semibold leading-snug text-ink">
          <Link href={ideaPath(idea)} className="transition hover:text-gold-ink hover:underline">
            {idea.title}
          </Link>
        </h3>
        {idea.format ? (
          <span className="rounded-full border border-rule bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-muted">
            {idea.format}
          </span>
        ) : null}
      </div>

      {/* Problem — always the lead */}
      <div className="mt-3 rounded-sm border-l-2 bg-surface-2/60 px-3 py-2.5" style={{ borderColor: color }}>
        <div className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-muted">
          Problem it solves
        </div>
        <p className="mt-1 text-[13.5px] font-medium leading-6 text-ink">{idea.problem}</p>
      </div>

      {/* The spark — inspiration, traced to the story */}
      <Link
        href={storyPath({ id: idea.storyId, title: idea.storyTitle, categories: idea.categories })}
        className="group mt-3 flex w-full items-start gap-2 text-[12.5px] leading-5 text-ink-soft transition hover:text-gold"
      >
        <span aria-hidden className="mt-0.5 text-[11px]">💡</span>
        <span className="min-w-0">
          <span className="font-semibold text-gold">The spark: </span>
          {idea.inspiration}
          <span className="mt-1 block truncate text-[11px] text-muted group-hover:text-gold">
            From: {idea.storyTitle} ↗
          </span>
        </span>
      </Link>

      {/* High-level description */}
      <p className="mt-3 flex-1 text-[13px] leading-6 text-ink-soft">{idea.description}</p>

      {/* Evidence, Viability Thesis & Incumbent Gap */}
      {idea.whatWeLookedAt || idea.whyItCanSucceed || idea.incumbentGap ? (
        <div className="mt-3.5 space-y-2 rounded-sm border border-emerald-500/25 bg-emerald-500/[0.04] p-3 text-[12px] leading-5">
          {idea.whatWeLookedAt ? (
            <p className="text-ink-soft">
              <span className="font-semibold uppercase tracking-[0.08em] text-gold">
                What We Looked At:{" "}
              </span>
              {idea.whatWeLookedAt}
            </p>
          ) : null}
          {idea.whyItCanSucceed ? (
            <p className="text-ink">
              <span className="font-semibold uppercase tracking-[0.08em] text-emerald-600 dark:text-emerald-300">
                Why It Can Succeed:{" "}
              </span>
              {idea.whyItCanSucceed}
            </p>
          ) : null}
          {idea.incumbentGap ? (
            <p className="text-muted">
              <span className="font-semibold uppercase tracking-[0.08em] text-ink-soft">
                Incumbent Landscape &amp; Gap:{" "}
              </span>
              {idea.incumbentGap}
            </p>
          ) : null}
        </div>
      ) : null}

      {/* Execution Snapshot — Buyer ICP, 2-Week MVP Wedge, Why Now */}
      <div className="mt-3.5 space-y-2 rounded-sm border border-rule bg-surface-2/50 p-3 text-[12px] leading-5">
        {idea.audience ? (
          <p className="text-ink-soft">
            <span className="font-semibold uppercase tracking-[0.08em] text-gold">
              Target Buyer:{" "}
            </span>
            {idea.audience}
          </p>
        ) : null}
        {cleanMvp ? (
          <p className="text-ink-soft">
            <span className="font-semibold uppercase tracking-[0.08em] text-ink">
              2-Week MVP Wedge:{" "}
            </span>
            {cleanMvp}
          </p>
        ) : null}
        {idea.whyNow ? (
          <p className="text-muted">
            <span className="font-semibold uppercase tracking-[0.08em] text-ink-soft">
              Why Now:{" "}
            </span>
            {idea.whyNow}
          </p>
        ) : null}
      </div>

      {/* Validation plan — how to test this before building it */}
      {idea.validation ? (
        <details className="mt-3 rounded-sm border border-indigo/40 bg-indigo/[0.05] px-3 py-2.5">
          <summary className="cursor-pointer list-none text-[10.5px] font-semibold uppercase tracking-[0.15em] text-indigo">
            <span aria-hidden>⚗ </span>7-Day Validation &amp; Smoke Test ▾
          </summary>
          <div className="mt-2 space-y-2 text-[12.5px] leading-5 text-ink">
            <p>
              <span className="font-semibold text-ink-soft">Bet: </span>
              {idea.validation.hypothesis}
            </p>
            <p>
              <span className="font-semibold text-ink-soft">First test: </span>
              {idea.validation.firstExperiment}
            </p>
            <p>
              <span className="font-semibold text-ink-soft">Prove/kill metric: </span>
              {idea.validation.successMetric}
            </p>
            {idea.validation.weekOne.length > 0 ? (
              <ol className="space-y-1">
                {idea.validation.weekOne.map((step, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="tnum text-indigo">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            ) : null}
            <p className="text-[11px] uppercase tracking-[0.1em] text-muted">
              Cost: {idea.validation.costEstimate}
            </p>
          </div>
        </details>
      ) : null}

      {/* 1-Click Founder Export & Blueprint Page Actions */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Link
          href={ideaPath(idea)}
          className="inline-flex items-center gap-1 rounded-sm bg-navy px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-indigo"
        >
          Full Blueprint →
        </Link>
        <button
          type="button"
          onClick={() => handleCopy("spec")}
          data-testid="copy-build-spec"
          className="inline-flex items-center gap-1.5 rounded-sm border border-gold/45 bg-gold/10 px-2.5 py-1 text-[11px] font-semibold text-gold transition hover:bg-gold hover:text-navy-deep"
        >
          <span aria-hidden>{copiedKind === "spec" ? "✓" : "⧉"}</span>
          <span>{copiedKind === "spec" ? "Copied Spec" : "Copy Build Spec"}</span>
        </button>
        <button
          type="button"
          onClick={() => handleCopy("test")}
          data-testid="copy-validation-test"
          className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-ink-soft transition hover:border-indigo hover:text-indigo"
        >
          <span aria-hidden>{copiedKind === "test" ? "✓" : "⚗"}</span>
          <span>{copiedKind === "test" ? "Copied 7-Day Test" : "Copy 7-Day Test"}</span>
        </button>
      </div>

      {/* Footer */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-rule pt-3 text-[10px] uppercase tracking-[0.12em] text-muted">
        <span className="flex items-center gap-3">
          <Meter label="Novelty" value={idea.novelty} />
          <Meter label="Build" value={idea.feasibility} />
        </span>
        <span className="flex items-center gap-2">
          <span className="tnum">Signal {idea.marketSignal}/100</span>
          <span>·</span>
          <PostedDate at={idea.generatedAt} className="normal-case tracking-normal" />
        </span>
      </div>
    </article>
  );
}
