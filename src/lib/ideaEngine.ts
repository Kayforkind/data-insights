import type { GeneratedIdea, IdeaValidation, NewsCategory, ReportEvent } from "./types";
import { NEWS_CATEGORIES } from "./categories";
import { chatJSON, ensureEnriched, HOUSE_VOICE } from "./enrich";
import { hasDecisiveFounderSignal, isConsumerFluff } from "./relevance";
import { fetchSocialPulse } from "./socialTrends";
import { buildDeterministicVentureIdea, ideaConvictionScore } from "./ideaQuality";
import {
  upsertIdeas,
  readAllIdeas,
  readIdeasForStory,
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
  "You are the idea engine of a cross-domain intelligence platform — a sharp venture operator, industry strategist, and product architect who extracts the single best, highest-conviction ideas from real-world events.",
  HOUSE_VOICE,
  "Great ideas come from EVERY domain, not just Silicon Valley developer tools. Dissect the story across these 5 explicit idea-mining lenses and pick whichever fits the story authentically:",
  "Lens 1 — Safety, Anti-Fraud & Consumer Protection Shield (scam/deepfake verifiers, elder/family alerts, product-recall trackers, breach & account-takeover defense);",
  "Lens 2 — Insurance & Real-World Physical Industry Workflow (specialty underwriting/hazard radar, claims evidence, freight/supply-chain exception alerts, factory/retail ops, healthcare clinic ops, housing/mortgage tools);",
  "Lens 3 — Community, Faith & Cultural Event Enablement (pilgrimage/holiday travel & crowd logistics, verified charitable giving, congregation ops, multilingual cultural calendars);",
  "Lens 4 — Discovery, Open-Catalog, Education & Creator Tooling (sky-event/exoplanet/JWST trackers, interactive science visualizers, STEM classroom kits, high-retention creator data-story packs);",
  "Lens 5 — B2B Micro-SaaS, DevTools & Compliance Automation (tariff/regulatory impact monitors, AI FinOps/evals, vertical intelligence, OSS infra).",
  "Tournament selection: internally brainstorm 3 distinct angles across the most relevant lenses, immediately discard generic 'AI wrapper' or vague concepts that ignore the story's real mechanism, and return ONLY the top 2 best-of-the-best, non-overlapping, story-grounded ideas with the clearest buyer urgency and buildability.",
  "Given the current UTC date, a news story, and its assessment (including evidence examined, 90-day risk exposure, and builder opportunity wedge), ensure each returned idea:",
  "(1) solves a REAL, painful, monetizable problem the story reveals or implies — lead with the problem, never generic 'AI for X' filler;",
  "(2) explicitly shows WHAT WE LOOKED AT (specific figures, filings, advisories, observatory findings, pain quotes, or market shifts from the story), WHY IT CAN SUCCEED (willingness to pay, urgency, distribution edge, small-team defensibility), and the INCUMBENT GAP (named legacy tools or manual workflows and why they miss this);",
  "(3) gives a crisp, memorable product name (max 6 words — NEVER start with 'Productize:' or copy the headline);",
  "(4) names the specific PAYING BUYER / ICP persona under 'audience' (never the news company itself), gives a concrete 2-week MVP build + pricing/distribution wedge under 'approach', and states the exact 'whyNow' catalyst;",
  "(5) includes a concrete, cheap 7-day validation plan with a numeric successMetric proving or killing real demand before heavy coding.",
  "Respond with ONLY compact JSON (no markdown fences):",
  '{"ideas":[{"title":"short memorable name (max 6 words)","format":"e.g. Consumer Safety App + Alert API / InsurTech SaaS / DevSecOps CLI / Community SaaS / Interactive Science App","problem":"the specific pain this removes, 2 sentences","inspiration":"which concrete detail of the story sparked this, 1 sentence","whatWeLookedAt":"1-2 sentences citing the exact story facts, numbers, regulatory/safety triggers, or audience reactions examined","whyItCanSucceed":"2-3 direct sentences explaining why this venture can win (buyer urgency, distribution wedge, pricing power, and small-team moat)","incumbentGap":"1-2 sentences naming existing incumbents or manual workflows and the exact gap they leave open","description":"3-4 concrete sentences: what the product is, how it works end-to-end, and the immediate workflow payoff","approach":"concrete 2-week MVP build spec and initial pricing or distribution wedge","audience":"specific paying buyer persona (title + team/community + budget)","whyNow":"exact regulatory, safety, seasonal, discovery, cost, or tech trigger making this urgent right now","validation":{"hypothesis":"the falsifiable bet, 1 sentence","firstExperiment":"the cheapest real test to run first","successMetric":"the numeric threshold that proves or kills it","weekOne":["3 concrete first-week steps"],"costEstimate":"rough time/money for the experiment"},"novelty":0-100,"feasibility":0-100}]}',
  "Never invent facts not present in or implied by the story. No generic ideas that ignore the story.",
  "If an audience pulse is provided (winning comments from Reddit/YouTube/Instagram/HN), treat it as demand evidence: name the tension people are already voicing.",
].join(" ");

interface RawIdea {
  title?: unknown;
  problem?: unknown;
  inspiration?: unknown;
  whatWeLookedAt?: unknown;
  whyItCanSucceed?: unknown;
  incumbentGap?: unknown;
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

const DEAL_OR_GOSSIP_RE =
  /\b(\$\d+\s*off|\d+%\s*off|cyber monday|black friday|prime day|best deals?|deal of the day|promo code|coupon|gift guide|save \$\d+|on sale now|lowest price ever|shopping guide|celebrity gossip|red carpet|horoscope|box office weekend|nba\b|nfl\b|mlb\b|nhl\b|premier league|champions league|la liga|world cup qualifier|shield ton|slam dunk|touchdown|quarterback|cricket match)\b/i;

/**
 * Commercializability gate for the startup idea engine: filters out retail
 * discount posts, buying-guide deals, and celebrity/gadget fluff that lack a
 * decisive technical, security, policy, biotech, climate, or market pain signal.
 */
export function isIdeaWorthyStory(story: ReportEvent): boolean {
  const hay = `${story.title} ${story.excerpt ?? ""}`;
  if (DEAL_OR_GOSSIP_RE.test(hay)) return false;
  if (hasDecisiveFounderSignal(story.title, story.excerpt)) return true;
  if (isConsumerFluff(story.title, story.excerpt)) return false;
  return true;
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
  const todayUtc = new Date().toISOString().slice(0, 10);
  const lines = [
    `Current UTC date: ${todayUtc}`,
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
          e.whatWeLookedAt?.length ? `Evidence examined: ${e.whatWeLookedAt.join(" | ")}` : null,
          `Key points: ${e.keyPoints.join(" | ")}`,
          `Why it matters: ${e.significance}`,
          e.whyItCouldSucceedOrMatter
            ? `Viability & execution thesis: ${e.whyItCouldSucceedOrMatter}`
            : null,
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
    problem: asString(raw.problem, 650),
    inspiration: asString(raw.inspiration, 420),
    description: asString(raw.description, 1200),
    approach: asString(raw.approach, 550) || undefined,
    audience: asString(raw.audience, 260) || undefined,
    whyNow: asString(raw.whyNow, 340) || undefined,
    whatWeLookedAt: asString(raw.whatWeLookedAt, 480) || undefined,
    whyItCanSucceed: asString(raw.whyItCanSucceed, 650) || undefined,
    incumbentGap: asString(raw.incumbentGap, 480) || undefined,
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
    maxTokens: 1600,
    temperature: 0.65,
    validate: (parsed) => {
      const ideas = Array.isArray(parsed.ideas) ? parsed.ideas : [];
      return ideas.length > 0 && ideas.some((i) => passesIdeaGate(i as RawIdea));
    },
  });

  if (out) {
    const raws = Array.isArray(out.data.ideas) ? out.data.ideas : [];
    const now = Date.now();
    const ideas = raws
      .filter((r) => passesIdeaGate(r as RawIdea))
      .map((r) => buildIdea(story, clampIdea(r as RawIdea), out.model))
      .sort((a, b) => ideaConvictionScore(b, now) - ideaConvictionScore(a, now))
      .slice(0, 2);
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

const EDITORIAL_CATEGORIES: readonly NewsCategory[] = NEWS_CATEGORIES.filter(
  (c) => c.id !== "Top News",
).map((c) => c.id);

const PRIORITY_DIVERSITY_DESKS = new Set<NewsCategory>([
  "Religion & Culture",
  "Cosmos & Discoveries",
  "Fraud & User Safety",
  "Insurance & Industries",
]);

const HARD_DATA_RE =
  /(?:\$\d|\b\d+(?:\.\d+)?%|CVE-\d{4}-\d+|\b\d+(?:\.\d+)?\s?(?:billion|million|trillion|GW|MW|light[- ]years?)\b)/i;

function storyCandidatePriority(s: ReportEvent): number {
  const impact = s.enrichment?.impactScore ?? 45;
  const corroboration = Math.min(18, (s.alsoOn?.length ?? 0) * 6);
  const hasHardNumbers = HARD_DATA_RE.test(`${s.title} ${s.excerpt ?? ""}`) ? 5 : 0;
  const diversityBoost = (s.categories ?? []).some((c) => PRIORITY_DIVERSITY_DESKS.has(c)) ? 4 : 0;
  return impact + corroboration + hasHardNumbers + diversityBoost;
}

function rankCandidateStories(stories: ReportEvent[]): ReportEvent[] {
  return [...stories].sort((a, b) => {
    const pa = storyCandidatePriority(a);
    const pb = storyCandidatePriority(b);
    if (pa !== pb) return pb - pa;
    return b.publishedAt - a.publishedAt;
  });
}

function countIdeasByCategory(ideas: readonly GeneratedIdea[]): Map<NewsCategory, number> {
  const counts = new Map<NewsCategory, number>();
  for (const idea of ideas) {
    for (const cat of new Set(idea.categories ?? [])) {
      if (cat === "Top News") continue;
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
  }
  return counts;
}

/**
 * Guarantee that every populated editorial category in the archive has startup
 * ideas ("ideas can come from anywhere"), seeding up to `maxPerCategory`
 * story-grounded venture briefs for any category currently at zero ideas.
 * Fast no-op when all populated desks are already covered.
 */
export async function ensureCategoryIdeaCoverage(maxPerCategory = 2): Promise<number> {
  const [stories, existingIdeas] = await Promise.all([readArchiveStories(), readAllIdeas()]);
  if (stories.length === 0) return 0;

  const coveredStoryIds = new Set(existingIdeas.map((i) => i.storyId));
  const catCounts = countIdeasByCategory(existingIdeas);
  const seeded: GeneratedIdea[] = [];

  for (const cat of EDITORIAL_CATEGORIES) {
    if ((catCounts.get(cat) ?? 0) > 0) continue;

    const inDesk = stories.filter(
      (s) => (s.categories ?? []).includes(cat) && !coveredStoryIds.has(s.id),
    );
    if (inDesk.length === 0) continue;

    const worthy = inDesk.filter(isIdeaWorthyStory);
    const picked = rankCandidateStories(worthy.length > 0 ? worthy : inDesk).slice(
      0,
      Math.max(1, maxPerCategory),
    );

    for (const story of picked) {
      const base = buildDeterministicVentureIdea(story);
      const cats: NewsCategory[] = base.categories.includes(cat)
        ? base.categories
        : [cat, ...base.categories];
      const idea: GeneratedIdea = { ...base, categories: cats };
      seeded.push(idea);
      coveredStoryIds.add(story.id);
      for (const c of new Set(cats)) {
        if (c === "Top News") continue;
        catCounts.set(c, (catCounts.get(c) ?? 0) + 1);
      }
    }
  }

  if (seeded.length > 0) {
    await upsertIdeas(seeded);
  }
  return seeded.length;
}

/**
 * Background/on-demand pass: first guarantee coverage across every populated
 * editorial category, then pick up to `limit` uncovered stories round-robin
 * starting from the categories with the fewest existing ideas so the board
 * never collapses into just 1–2 categories.
 */
export async function generateIdeasBatch(limit = 4, budgetMs = 75_000): Promise<number> {
  const startedAt = Date.now();
  const seeded = await ensureCategoryIdeaCoverage(2);
  const [stories, existingIdeas] = await Promise.all([readArchiveStories(), readAllIdeas()]);
  const covered = new Set(existingIdeas.map((i) => i.storyId));
  const catCounts = countIdeasByCategory(existingIdeas);

  const uncovered = stories.filter((s) => !covered.has(s.id));
  const worthy = uncovered.filter(isIdeaWorthyStory);
  const pool = rankCandidateStories(worthy.length > 0 ? worthy : uncovered);

  // Round-robin across categories ordered from fewest existing ideas to most.
  const categoriesByNeed = [...EDITORIAL_CATEGORIES].sort(
    (a, b) => (catCounts.get(a) ?? 0) - (catCounts.get(b) ?? 0),
  );
  const candidates: ReportEvent[] = [];
  const chosenIds = new Set<string>();

  for (const cat of categoriesByNeed) {
    if (candidates.length >= limit) break;
    const match = pool.find(
      (s) => !chosenIds.has(s.id) && (s.categories ?? []).includes(cat),
    );
    if (match) {
      chosenIds.add(match.id);
      candidates.push(match);
    }
  }

  // Fill any remaining slots with the highest-impact uncovered stories overall.
  for (const story of pool) {
    if (candidates.length >= limit) break;
    if (chosenIds.has(story.id)) continue;
    chosenIds.add(story.id);
    candidates.push(story);
  }

  let made = 0;
  for (const story of candidates) {
    if (made > 0 && Date.now() - startedAt > budgetMs) break;
    try {
      const ideas = await ensureIdeasForStory(story);
      made += ideas.length;
    } catch {
      // keep going — next tick retries
    }
  }
  return seeded + made;
}
