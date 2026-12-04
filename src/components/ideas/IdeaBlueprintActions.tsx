"use client";

import { useState } from "react";
import type { GeneratedIdea } from "@/lib/types";

async function copyToClipboard(text: string): Promise<boolean> {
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

export function cleanMvpText(approach?: string): string | null {
  if (!approach) return null;
  return approach
    .replace(/^(?:mvp\s*:\s*|mvp\s+is\s+)/i, (m) => (m.toLowerCase().includes("is") ? "A " : ""))
    .replace(/^A a\s+/i, "A ")
    .replace(/^A an\s+/i, "An ");
}

export function buildIdeaSpecMarkdown(idea: GeneratedIdea, cleanMvp: string | null): string {
  return [
    `# Venture & Opportunity Blueprint: ${idea.title}`,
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

export function buildValidationMarkdown(idea: GeneratedIdea): string {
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

export function IdeaBlueprintActions({
  idea,
  canonicalUrl,
}: {
  idea: GeneratedIdea;
  canonicalUrl: string;
}) {
  const [copied, setCopied] = useState<"spec" | "test" | "link" | null>(null);
  const mvp = cleanMvpText(idea.approach);

  async function onCopy(kind: "spec" | "test" | "link") {
    const payload =
      kind === "spec"
        ? buildIdeaSpecMarkdown(idea, mvp)
        : kind === "test"
          ? buildValidationMarkdown(idea)
          : canonicalUrl;
    if (await copyToClipboard(payload)) {
      setCopied(kind);
      window.setTimeout(() => setCopied((prev) => (prev === kind ? null : prev)), 2200);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => void onCopy("spec")}
        className="gold-gradient inline-flex items-center gap-1.5 rounded-sm px-3.5 py-2 text-xs font-semibold text-navy-deep transition hover:-translate-y-0.5"
      >
        <span aria-hidden>{copied === "spec" ? "✓" : "⧉"}</span>
        <span>{copied === "spec" ? "Copied Build Spec" : "Copy Venture Build Spec"}</span>
      </button>
      <button
        type="button"
        onClick={() => void onCopy("test")}
        className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-surface px-3.5 py-2 text-xs font-semibold text-ink transition hover:border-indigo hover:text-indigo"
      >
        <span aria-hidden>{copied === "test" ? "✓" : "⚗"}</span>
        <span>{copied === "test" ? "Copied 7-Day Test" : "Copy 7-Day Validation Test"}</span>
      </button>
      <button
        type="button"
        onClick={() => void onCopy("link")}
        className="inline-flex items-center gap-1.5 rounded-sm border border-rule bg-surface px-3.5 py-2 text-xs font-semibold text-ink-soft transition hover:border-gold hover:text-gold-ink"
      >
        <span aria-hidden>{copied === "link" ? "✓" : "↗"}</span>
        <span>{copied === "link" ? "Link Copied" : "Share Blueprint"}</span>
      </button>
    </div>
  );
}
