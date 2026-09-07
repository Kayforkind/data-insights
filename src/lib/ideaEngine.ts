import type { GeneratedIdea, IdeaValidation, NewsCategory, ReportEvent } from "./types";
import { chatJSON, ensureEnriched, HOUSE_VOICE } from "./enrich";
import { fetchSocialPulse } from "./socialTrends";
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
  "Given a news story and its assessment, invent 1-2 concrete, varied ideas that may be a game, software product, information-security product, service, hardware concept, or other small-team venture:",
  "(1) solve a REAL, specific problem the story reveals or implies — lead with the problem, never with the technology;",
  "(2) are genuinely INSPIRED by a concrete detail of the story (name that detail);",
  "(3) are buildable by a small team in months, not moonshots; choose the format that best solves the problem and make the format explicit in the title or description.",
  "(4) include a concrete, cheap validation plan: how would a founder TEST the idea before building it?",
  "Respond with ONLY compact JSON (no markdown fences):",
  '{"ideas":[{"title":"short memorable name (max 6 words)","problem":"the specific pain this removes, 1-2 sentences","inspiration":"which detail of the story sparked this, 1 sentence","description":"2-3 sentences: what it is and how it works at a high level","approach":"what an MVP looks like / the first concrete step","audience":"who has this problem","whyNow":"why this is newly possible or urgent","validation":{"hypothesis":"the falsifiable bet, 1 sentence","firstExperiment":"the cheapest real test to run first","successMetric":"the number that proves or kills it","weekOne":["3 concrete first-week steps"],"costEstimate":"rough time/money for the experiment"},"novelty":0-100,"feasibility":0-100}]}',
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
  if (title.length < 3) return false;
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

/**
 * Deterministic fallback: assemble a grounded idea from the story's own
 * assessment fields, so the ideas surface keeps growing even when every
 * LLM provider fails.
 */
function deterministicIdea(story: ReportEvent): GeneratedIdea {
  const e = story.enrichment;
  const problem =
    e?.significance?.trim() ||
    story.why ||
    `${story.title} creates friction that nobody has productized yet.`;
  const spark =
    e?.keyPoints?.[0] ?? story.ideasWorthExploring[0] ?? story.whatToWatch[0] ?? story.summary;
  const title = `Productize: ${
    story.title.split(/[:—–-]/)[0].trim().slice(0, 42)
  }`;
  return {
    id: ideaIdFor(story.id, title),
    storyId: story.id,
    storyTitle: story.title,
    storyUrl: story.url,
    title,
    problem: problem.slice(0, 500),
    inspiration: `Sparked by: ${spark.slice(0, 240)}`,
    description:
      e?.summary?.slice(0, 400) ??
      story.summary.slice(0, 400) ??
      "A tool built around the development in this story.",
    approach: e?.whatToWatch?.[0]?.slice(0, 300) ?? undefined,
    audience: story.who && story.who !== "Industry participant" ? story.who : undefined,
    validation: {
      hypothesis: `People with this problem will engage with a focused tool built around "${story.title.slice(0, 80)}"`,
      firstExperiment: e?.whatToWatch?.[0]?.slice(0, 300) ?? "Post a one-screen description of the tool where the audience gathers and collect sign-ups",
      successMetric: "At least 10 interested sign-ups or replies from the target audience",
      weekOne: [
        "Write the one-screen problem description",
        "Share it with 20 people in the audience",
        "Track replies and sign-ups",
      ],
      costEstimate: "A weekend, no budget",
    },
    categories: (story.categories ?? []) as NewsCategory[],
    topics: story.topics,
    novelty: 45,
    feasibility: 55,
    marketSignal: e?.impactScore ?? 50,
    model: "deterministic",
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
  return [deterministicIdea(story)];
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
