import { primaryCategory } from "./categories";
import { ideaConvictionScore, upgradeIdeaQuality } from "./ideaQuality";
import { distillStoryBrief } from "./storyBrief";
import type { TrendBoard } from "./trendPulseStore";
import { SOURCES, type GeneratedIdea, type ReportEvent } from "./types";

const SITE_ORIGIN = "https://insights.navigatorslab.com";

export interface DigestSignalItem {
  id: string;
  title: string;
  desk: string;
  sourceLabel: string;
  impactScore: number;
  summary: string;
  whatWeLookedAt: string;
  builderMove: string;
  url: string;
}

export interface DigestIdeaItem {
  id: string;
  storyId: string;
  title: string;
  conviction: number;
  problem: string;
  whyItCanSucceed: string;
  audience: string;
  url: string;
}

export interface DigestTrendItem {
  key: string;
  title: string;
  category: string;
  momentum: string;
  summary: string;
  analysis: string;
  url: string;
}

export interface DailyExecutiveDigest {
  dateIso: string;
  topSignals: DigestSignalItem[];
  topIdea: DigestIdeaItem | null;
  topTrend: DigestTrendItem | null;
  emailMarkdown: string;
  socialDraft: string;
}

/**
 * Assemble a ready-to-send Daily Executive Digest (Newsletter Markdown +
 * X/LinkedIn founder distribution draft) from the highest-conviction live
 * signals across distinct desks, the #1 startup idea, and the #1 global trend.
 */
export function buildDailyDigest(input: {
  stories: readonly ReportEvent[];
  ideas: readonly GeneratedIdea[];
  globalBoard: TrendBoard | null;
  now?: number;
}): DailyExecutiveDigest {
  const now = input.now ?? Date.now();
  const dateIso = new Date(now).toISOString().slice(0, 10);
  const window48h = 48 * 3_600_000;

  const recentPool = input.stories.filter((s) => now - s.publishedAt <= window48h);
  const candidatePool = recentPool.length >= 3 ? recentPool : [...input.stories];

  const rankedStories = [...candidatePool].sort((a, b) => {
    const scoreA =
      (a.enrichment?.impactScore ?? 50) +
      (a.alsoOn?.length ?? 0) * 6 +
      (a.enrichment && a.enrichment.model !== "deterministic" ? 8 : 0);
    const scoreB =
      (b.enrichment?.impactScore ?? 50) +
      (b.alsoOn?.length ?? 0) * 6 +
      (b.enrichment && b.enrichment.model !== "deterministic" ? 8 : 0);
    if (scoreB !== scoreA) return scoreB - scoreA;
    return b.publishedAt - a.publishedAt;
  });

  // Prefer 3 distinct desks so the digest spans tech, policy/politics, security, or finance.
  const chosenStories: ReportEvent[] = [];
  const seenDesks = new Set<string>();
  for (const s of rankedStories) {
    const desk = primaryCategory(s.categories);
    if (seenDesks.has(desk)) continue;
    seenDesks.add(desk);
    chosenStories.push(s);
    if (chosenStories.length >= 3) break;
  }
  if (chosenStories.length < 3) {
    for (const s of rankedStories) {
      if (chosenStories.some((c) => c.id === s.id)) continue;
      chosenStories.push(s);
      if (chosenStories.length >= 3) break;
    }
  }

  const topSignals: DigestSignalItem[] = chosenStories.map((s) => {
    const brief = distillStoryBrief(s);
    const desk = primaryCategory(s.categories);
    const sourceLabel = SOURCES[s.source]?.label ?? s.source;
    return {
      id: s.id,
      title: s.title,
      desk,
      sourceLabel,
      impactScore: brief.impactScore ?? 65,
      summary: brief.storySummary,
      whatWeLookedAt: brief.whatWeLookedAt[0] ?? `Primary dispatch from ${sourceLabel} (${desk}).`,
      builderMove: brief.builderMove,
      url: `${SITE_ORIGIN}/story/${s.id}`,
    };
  });

  const bestRawIdea = [...input.ideas]
    .sort((a, b) => {
      const diff = ideaConvictionScore(b, now) - ideaConvictionScore(a, now);
      return diff !== 0 ? diff : b.generatedAt - a.generatedAt;
    })[0];

  const topIdea: DigestIdeaItem | null = bestRawIdea
    ? (() => {
        const up = upgradeIdeaQuality(bestRawIdea);
        return {
          id: up.id,
          storyId: up.storyId,
          title: up.title,
          conviction: ideaConvictionScore(up, now),
          problem: up.problem,
          whyItCanSucceed:
            up.whyItCanSucceed ??
            up.whyNow ??
            "Strong 90-day buyer urgency with an unbundled self-serve wedge.",
          audience: up.audience ?? "Technical founders and operators",
          url: `${SITE_ORIGIN}/ideas`,
        };
      })()
    : null;

  const leadBoardItem = input.globalBoard?.items[0] ?? null;
  const topTrend: DigestTrendItem | null = leadBoardItem
    ? {
        key: leadBoardItem.key,
        title: leadBoardItem.title,
        category: leadBoardItem.category,
        momentum: leadBoardItem.momentum,
        summary: leadBoardItem.summary,
        analysis: leadBoardItem.analysis ?? leadBoardItem.whyNow ?? leadBoardItem.summary,
        url: `${SITE_ORIGIN}/trends/${encodeURIComponent(leadBoardItem.key)}?geo=global`,
      }
    : null;

  const emailLines: string[] = [
    `Subject: Navigators Daily Brief (${dateIso}) — ${topSignals[0]?.title ?? "Top Founder & Global Policy Signals"}`,
    "",
    `# Navigators Insights — Executive Brief (${dateIso})`,
    "Evidence-backed intelligence across multiple verified global news, market, government, science, safety & industry sources.",
    "",
    "## Top 3 Cross-Desk Signals",
  ];

  if (topSignals.length === 0) {
    emailLines.push("- No archived stories available yet.");
  } else {
    topSignals.forEach((sig, i) => {
      emailLines.push(
        `### ${i + 1}. [${sig.desk}] ${sig.title} (Impact ${sig.impactScore}/100)`,
        sig.summary,
        `- **What We Looked At:** ${sig.whatWeLookedAt}`,
        `- **Builder Action:** ${sig.builderMove}`,
        `- **Read Full Dossier:** ${sig.url}`,
        "",
      );
    });
  }

  if (topIdea) {
    emailLines.push(
      "## #1 High-Conviction Venture Idea",
      `### ${topIdea.title} (Conviction ${topIdea.conviction}/99)`,
      `- **Problem:** ${topIdea.problem}`,
      `- **Target Buyer:** ${topIdea.audience}`,
      `- **Why It Can Succeed:** ${topIdea.whyItCanSucceed}`,
      `- **Explore Full Blueprint:** ${topIdea.url}`,
      "",
    );
  }

  if (topTrend) {
    emailLines.push(
      "## #1 Global Wire Trend",
      `### ${topTrend.title} (${topTrend.category} · ${topTrend.momentum})`,
      topTrend.analysis,
      `- **Deep Read & World Reactions:** ${topTrend.url}`,
      "",
    );
  }

  emailLines.push(`Full live observatory: ${SITE_ORIGIN}/trends`);

  const socialLines: string[] = [
    `Today's builder & policy brief (${dateIso}) — 3 shifts moving the needle:`,
    "",
    ...topSignals.map((sig, i) => `${i + 1}/ [${sig.desk}] ${sig.title} — ${sig.builderMove}`),
  ];
  if (topIdea) {
    socialLines.push(
      "",
      `Top startup wedge (${topIdea.conviction}/99 conviction): ${topIdea.title} — ${topIdea.problem}`,
    );
  }
  if (topTrend) {
    socialLines.push("", `#1 Global Wire trend: ${topTrend.title} (${topTrend.category}).`);
  }
  socialLines.push("", `Full evidence-backed dossiers + 8 world macro-region boards: ${SITE_ORIGIN}/trends`);

  return {
    dateIso,
    topSignals,
    topIdea,
    topTrend,
    emailMarkdown: emailLines.join("\n"),
    socialDraft: socialLines.join("\n"),
  };
}
