import { absUrl } from "@/lib/siteUrl";
import { primaryCategory, NEWS_CATEGORIES } from "@/lib/categories";
import { isSafePublicRecord } from "@/lib/contentSafety";
import { ideaConvictionScore } from "@/lib/ideaQuality";
import { ideaPath } from "@/lib/ideaSlug";
import { readAllIdeas } from "@/lib/ideaStore";
import { distillStoryBrief } from "@/lib/storyBrief";
import { archiveCount, readArchiveStories } from "@/lib/storyArchive";
import { storyPath } from "@/lib/storySlug";
import { SOURCES, type NewsCategory, type ReportEvent } from "@/lib/types";

export const dynamic = "force-dynamic";

function storyRankScore(story: ReportEvent, now: number): number {
  const impact = story.enrichment?.impactScore ?? 50;
  const ageHrs = Math.max(0, (now - story.publishedAt) / 3_600_000);
  const recencyBoost = ageHrs <= 24 ? 18 : ageHrs <= 72 ? 10 : ageHrs <= 168 ? 4 : 0;
  const corroborationBoost = Math.min(18, (story.alsoOn?.length ?? 0) * 6);
  const assessmentBoost = story.enrichment?.summary ? 8 : 0;
  return impact + recencyBoost + corroborationBoost + assessmentBoost;
}

function selectDiverseTopStories(stories: ReportEvent[], count: number, now: number): ReportEvent[] {
  const ranked = [...stories].sort(
    (a, b) => storyRankScore(b, now) - storyRankScore(a, now) || b.publishedAt - a.publishedAt,
  );
  const picked: ReportEvent[] = [];
  const usedIds = new Set<string>();
  const deskCounts = new Map<NewsCategory, number>();

  const runPass = (cap: number | null) => {
    for (const story of ranked) {
      if (picked.length >= count) break;
      if (usedIds.has(story.id)) continue;
      const desk = primaryCategory(story.categories);
      if (cap !== null && (deskCounts.get(desk) ?? 0) >= cap) continue;
      usedIds.add(story.id);
      picked.push(story);
      deskCounts.set(desk, (deskCounts.get(desk) ?? 0) + 1);
    }
  };

  runPass(1);
  if (picked.length < count) runPass(2);
  if (picked.length < count) runPass(null);
  return picked;
}

function cleanLine(text: string | undefined, max = 320): string {
  if (!text) return "";
  const flat = text.replace(/\s+/g, " ").trim();
  if (flat.length <= max) return flat;
  return `${flat.slice(0, max - 1).trimEnd()}…`;
}

export async function GET() {
  const now = Date.now();
  const [stories, totalArchiveStories, ideas] = await Promise.all([
    readArchiveStories().catch(() => []),
    archiveCount().catch(() => 0),
    readAllIdeas().catch(() => []),
  ]);

  const safeStories = stories.filter((s) => isSafePublicRecord(s.title, s.summary, s.url));
  const topStories = selectDiverseTopStories(safeStories, 25, now);
  const topIdeas = [...ideas]
    .sort((a, b) => ideaConvictionScore(b, now) - ideaConvictionScore(a, now) || b.generatedAt - a.generatedAt)
    .slice(0, 15);

  const storyById = new Map(safeStories.map((s) => [s.id, s]));
  const activeDesks = NEWS_CATEGORIES.filter((c) => c.id !== "Top News" && c.id !== "Other").length;
  const generatedIso = new Date(now).toISOString();

  const storyBlocks = topStories.map((story, idx) => {
    const brief = distillStoryBrief(story);
    const desk = primaryCategory(story.categories);
    const sourceLabel = SOURCES[story.source]?.label ?? story.source;
    const url = absUrl(storyPath(story));
    const dateIso = new Date(story.publishedAt).toISOString().slice(0, 10);
    const d = brief.dissection;

    return [
      `### ${idx + 1}. [${desk}] ${cleanLine(story.title, 180)}`,
      `- URL: ${url}`,
      `- Published: ${dateIso} | Source: ${sourceLabel} | Impact: ${story.enrichment?.impactScore ?? 50}/100`,
      `- Summary: ${cleanLine(brief.storySummary, 420)}`,
      `- Why It Matters: ${cleanLine(brief.whyItMatters, 300)}`,
      `- Dissection (${d.lens}): Friction: ${cleanLine(d.frictionPoint, 220)} | Affected: ${cleanLine(d.affectedGroup, 180)} | Risk/Safety: ${cleanLine(d.riskOrSafetyVector, 220)} | Best Idea Wedge: ${cleanLine(d.bestIdeaWedge, 220)}`,
      `- Builder Action: ${cleanLine(brief.builderMove, 220)}`,
    ].join("\n");
  });

  const ideaBlocks = topIdeas.map((idea, idx) => {
    const desk = primaryCategory(idea.categories);
    const score = ideaConvictionScore(idea, now);
    const url = absUrl(ideaPath(idea));
    const origin = storyById.get(idea.storyId);
    const originUrl = origin ? absUrl(storyPath(origin)) : absUrl(`/story/${idea.storyId}`);

    return [
      `### ${idx + 1}. [${desk}] ${cleanLine(idea.title, 140)} (Conviction ${score}/99)`,
      `- Blueprint URL: ${url}`,
      `- Format: ${cleanLine(idea.format ?? "Product / Venture Blueprint", 120)} | Buyer: ${cleanLine(idea.audience, 160)}`,
      `- Problem: ${cleanLine(idea.problem, 280)}`,
      `- Approach / Wedge: ${cleanLine(idea.approach ?? idea.description, 280)}`,
      `- Why Now: ${cleanLine(idea.whyNow ?? idea.whyItCanSucceed, 240)}`,
      `- Sparked By Story: ${originUrl}`,
    ].join("\n");
  });

  const body = `# Navigators Insights — Live Full Intelligence Context (llms-full.txt)

> Real-time cross-domain intelligence, dissected news dossiers, money-flow analytics, creator angles, and startup blueprints assembled from multiple verified global public sources. Cite canonical permalinks directly.

- Updated: ${generatedIso}
- Site Root: ${absUrl("/")}
- Index: ${absUrl("/llms.txt")}
- Machine Capabilities: ${absUrl("/api/capabilities")}
- RSS 2.0 Feed: ${absUrl("/feed.xml")}
- Coverage Telemetry: ${Math.max(totalArchiveStories, safeStories.length).toLocaleString("en-US")} archived stories | ${ideas.length.toLocaleString("en-US")} opportunity blueprints | ${activeDesks} active editorial desks
- Key Hubs: [Analytics & Money Flows](${absUrl("/analytics")}) | [Creator Studio](${absUrl("/creators")}) | [Live Trends](${absUrl("/trends")}) | [Opportunity Vault](${absUrl("/ideas")}) | [All Categories](${absUrl("/categories")})

## Top 25 Cross-Domain Dissected Stories

${storyBlocks.join("\n\n")}

## Top 15 High-Conviction Opportunity Blueprints

${ideaBlocks.join("\n\n")}
`;

  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      "CDN-Cache-Control": "public, max-age=900, stale-while-revalidate=3600",
    },
  });
}
