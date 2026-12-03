import type { GeneratedIdea, IdeaValidation, NewsCategory, ReportEvent } from "./types";
import { chatJSON, ensureEnriched, HOUSE_VOICE } from "./enrich";
import { fetchSocialPulse } from "./socialTrends";
import { buildDeterministicVentureIdea } from "./ideaQuality";
import {
  upsertIdeas,
  readIdeasForStory,
  storyIdsWithIdeas,
  ideaIdFor,
} from "./ideaStore";
import { readArchiveStories, updateStorySocialPulse } from "./storyArchive";

/**
 * Idea engine: turns each story's assessment into concrete, problem-first
 * product/startup ideas. Every idea must (a) name the specific problem it
 * removes, and (b) trace back to a detail of the inspiration story — no
 * generic "AI for X" filler. Uses the same free-provider chain as the
 * assessment engine (chatJSON) with its own quality gate, so weak or vague
 * outputs never reach the archive.
 */

const SYSTEM_PROMPT = [
  "You are the idea engine of a founder intelligence platform — a blunt, experienced product mind.",
  HOUSE_VOICE,
  "Given a news story and its assessment (including its 90-day risk exposure and builder opportunity wedge), invent 1-2 concrete, varied ideas that may be a B2B micro-SaaS, developer tool, security CLI, vertical intelligence product, game, service, or small-team venture:",
  "(1) solve a REAL, painful problem the story reveals or implies — lead with the problem, never with generic 'AI for X' filler;",
  "(2) are genuinely INSPIRED by a concrete detail of the story (name that detail);",
  "(3) give a crisp, memorable product name (max 6 words — NEVER start with 'Productize:' or copy the headline);",
  "(4) name the specific PAYING BUYER / ICP persona under 'audience' (never the news company itself), give a concrete 2-week MVP build + pricing/distribution wedge under 'approach', and state the exact 'whyNow' catalyst;",
  "(5) include a concrete, cheap 7-day validation plan: how would a founder TEST demand before writing heavy code?",
  "Respond with ONLY compact JSON (no markdown fences):",
  '{"ideas":[{"title":"short memorable name (max 6 words)","format":"e.g. DevSecOps CLI + SaaS","problem":"the specific pain this removes, 1-2 sentences","inspiration":"which detail of the story sparked this, 1 sentence","description":"2-3 sentences: what it is and how it works at a high level","approach":"concrete 2-week MVP build spec and initial pricing or wedge","audience":"specific paying buyer persona (title + team)","whyNow":"exact regulatory, cost, or tech trigger making this urgent now","validation":{"hypothesis":"the falsifiable bet, 1 sentence","firstExperiment":"the cheapest real test to run first","successMetric":"the number that proves or kills it","weekOne":["3 concrete first-week steps"],"costEstimate":"rough time/money for the experiment"},"novelty":0-100,"feasibility":0-100}]}',
  "Never invent facts not present in or implied by the story. No generic ideas that ignore the story.",
  "If an audience pulse is provided (winning comments from Reddit/YouTube/Instagram), treat it as demand evidence: name the tension people are already voicing.",
].join(" ");

interface RawIdea {
  title?: unknown;
  problem?: unknown;
  inspiration?: unknown;
  description?: unknown;
  approach?: unknown;
  audience?: unknown;
  whyNow?: unknown;
  format?: unknown;
  validation?: {
    hypothesis?: unknown;
    firstExperiment?: unknown;
    successMetric?: unknown;
    weekOne?: unknown;
    costEstimate?: unknown;
  };
  novelty?: unknown;
  feasibility?: unknown;
}

function clampValidation(raw: RawIdea["validation"]): IdeaValidation | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const hypothesis = asString(raw.hypothesis, 300);
  const firstExperiment = asString(raw.firstExperiment, 400);
  const successMetric = asString(raw.successMetric, 200);
  const weekOne = Array.isArray(raw.weekOne)
    ? raw.weekOne.slice(0, 3).map((s) => asString(s, 200)).filter(Boolean)
    : [];
  if (hypothesis.length < 15 || firstExperiment.length < 15) return undefined;
  return {
    hypothesis,
    firstExperiment,
    successMetric: successMetric || "Any measured signal from the experiment",
    weekOne,
    costEstimate: asString(raw.costEstimate, 120) || "Weekend project",
  };
}

function asString(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function asScore(v: unknown, fallback: number): number {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : fallback;
}

/** Quality gate: an idea must be specific, substantive, and story-grounded. */
function passesIdeaGate(raw: RawIdea): boolean {
  const title = asString(raw.title, 80);
  const problem = asString(raw.problem, 600);
  const inspiration = asString(raw.inspiration, 400);
  const description = asString(raw.description, 900);
  if (title.length < 3 || /^productize\b/i.test(title)) return false;
  if (problem.length < 40) return false;
  if (inspiration.length < 20) return false;
  if (description.length < 80) return false;
  // Reject vague filler phrases that indicate the model ignored the story.
  const filler = /^(this idea|a platform|an app|some kind)/i;
  if (filler.test(problem) && problem.length < 60) return false;
  return true;
}

function clampIdea(raw: RawIdea): RawIdea {
  return {
    ...raw,
    novelty: asScore(raw.novelty, 55),
    feasibility: asScore(raw.feasibility, 60),
  };
}

function userPrompt(story: ReportEvent): string {
  const e = story.enrichment;
  const lines = [
    `Headline: ${story.title}`,
    `Source: ${story.source}`,
    `Sections: ${(story.categories ?? []).join(", ") || "General"}`,
    story.excerpt ? `Feed teaser: ${story.excerpt.slice(0, 300)}` : null,
    story.socialPulse
      ? [
          `Audience pulse on ${story.socialPulse.platform}: score ${story.socialPulse.score ?? "n/a"}${
            story.socialPulse.commentCount != null ? `, ${story.socialPulse.commentCount} comments` : ""
          }.`,
          story.socialPulse.reactions.length
            ? `What the audience is saying:\n${story.socialPulse.reactions
                .slice(0, 5)
                .map((r) => `- ${r.author}: ${r.text}`)
                .join("\n")}`
            : null,
        ]
          .filter(Boolean)
          .join("\n")
      : null,
    e
      ? [
          `Assessment summary: ${e.summary}`,
          `Key points: ${e.keyPoints.join(" | ")}`,
          `Why it matters: ${e.significance}`,
          e.riskAngle ? `90-day risk exposure: ${e.riskAngle}` : null,
          e.opportunityAngle ? `Builder opportunity wedge: ${e.opportunityAngle}` : null,
          e.entities.length ? `Entities: ${e.entities.join(", ")}` : null,
          `Signals to watch: ${e.whatToWatch.join(" | ")}`,
          `Impact score: ${e.impactScore}/100 (${e.sentiment})`,
        ]
          .filter(Boolean)
          .join("\n")
      : "No assessment available — reason from the headline and teaser.",
  ].filter(Boolean);
  return lines.join("\n\n");
}

function buildIdea(
  story: ReportEvent,
  raw: RawIdea,
  model: string,
): GeneratedIdea {
  return {
    id: ideaIdFor(story.id, asString(raw.title, 80)),
    storyId: story.id,
    storyTitle: story.title,
    storyUrl: story.url,
    title: asString(raw.title, 80),
    problem: asString(raw.problem, 600),
    inspiration: asString(raw.inspiration, 400),
    description: asString(raw.description, 900),
    approach: asString(raw.approach, 500) || undefined,
    audience: asString(raw.audience, 240) || undefined,
    whyNow: asString(raw.whyNow, 300) || undefined,
    format: asString(raw.format, 80) || undefined,
    validation: clampValidation(raw.validation),
    categories: (story.categories ?? []) as NewsCategory[],
    topics: story.topics,
    novelty: asScore(raw.novelty, 55),
    feasibility: asScore(raw.feasibility, 60),
    marketSignal: story.enrichment?.impactScore ?? 50,
    model,
    generatedAt: Date.now(),
  };
}

async function generateForStory(story: ReportEvent): Promise<GeneratedIdea[]> {
  const out = await chatJSON<{ ideas: RawIdea[] }>(SYSTEM_PROMPT, userPrompt(story), {
    maxTokens: 800,
    temperature: 0.8, // ideation wants range, unlike analysis
    validate: (parsed) => {
      const ideas = Array.isArray(parsed.ideas) ? parsed.ideas : [];
      return ideas.length > 0 && ideas.some((i) => passesIdeaGate(i as RawIdea));
    },
  });

  if (out) {
    const raws = Array.isArray(out.data.ideas) ? out.data.ideas : [];
    const ideas = raws
      .filter((r) => passesIdeaGate(r as RawIdea))
      .slice(0, 2)
      .map((r) => buildIdea(story, clampIdea(r as RawIdea), out.model));
    if (ideas.length > 0) return ideas;
  }
  return [buildDeterministicVentureIdea(story)];
}

/**
 * Ensure a story has ideas: cached → return; else generate (assessment first
 * if missing), persist into the idea archive, and return.
 */
export async function ensureIdeasForStory(story: ReportEvent): Promise<GeneratedIdea[]> {
  const existing = await readIdeasForStory(story.id);
  if (existing.length > 0) return existing;
  await ensureEnriched(story);
  if ((story.socialPulse?.reactions.length ?? 0) === 0) {
    const pulse = await fetchSocialPulse(story);
    if (pulse && pulse.reactions.length > 0) {
      story.socialPulse = pulse;
      await updateStorySocialPulse(story.id, pulse);
    }
  }
  const ideas = await generateForStory(story);
  await upsertIdeas(ideas);
  return ideas;
}

/**
 * Background/on-demand pass: generate ideas for the highest-signal assessed
 * stories that don't have any yet. Returns how many ideas were created.
 */
export async function generateIdeasBatch(limit = 2): Promise<number> {
  const [stories, covered] = await Promise.all([
    readArchiveStories(),
    storyIdsWithIdeas(),
  ]);
  const candidates = stories
    .filter((s) => !covered.has(s.id))
    .sort((a, b) => {
      const ai = a.enrichment?.impactScore ?? -1;
      const bi = b.enrichment?.impactScore ?? -1;
      if (ai !== bi) return bi - ai;
      return b.publishedAt - a.publishedAt;
    })
    .slice(0, limit);

  let made = 0;
  for (const story of candidates) {
    try {
      const ideas = await ensureIdeasForStory(story);
      made += ideas.length;
    } catch {
      // keep going — next tick retries
    }
  }
  return made;
}
