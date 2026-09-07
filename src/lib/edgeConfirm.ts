import type { ReportEvent } from "./types";
import { readArchiveStories } from "./storyArchive";
import { classifyEdge, type StoryEdge, type StoryEdgeType } from "./storyEdges";
import { recordEdgeReview, reviewsForStory, applyEdgeReviews } from "./edgeReviews";
import { chatJSON } from "./enrich";

/**
 * The typed-edge LLM confirm pass (plan note 04: heuristic → LLM → admin).
 *
 * The heuristic classifier (storyEdges.ts) is deliberately cheap and slightly
 * trigger-happy. This pass takes a small batch of *pairs per run*, shows the
 * LLM both headlines (plus summaries) with the heuristic's proposed type, and
 * asks for confirm / retype / dismiss with a one-line reason. Verdicts are
 * persisted in the edge-review store and applied on every story-page read, so
 * the page always renders: heuristic edges (unverified) + reviewed edges
 * (verified/corrected/dismissed) in one honest list.
 *
 * Budget: `EDGES_CONFIRM_PER_RUN` pairs (default 12), sampled deterministically
 * from the highest-confidence unreviewed heuristic edges. Failure of the LLM
 * chain leaves the store untouched — heuristic edges keep rendering unverified.
 */

const EDGE_TYPES: StoryEdgeType[] = [
  "continuation",
  "contradiction",
  "context",
  "consequence",
  "corroboration",
  "supply-chain",
  "theme-sibling",
  "idea-echo",
];

const SYSTEM_PROMPT = `You review proposed connections between two news stories for a news-analysis site.
Given two stories and a proposed edge type, decide:
- "confirm" if the proposed type is right,
- "retype" with the correct type from the list,
- "dismiss" if there is no meaningful connection.
Judge only from the given headlines/summaries; do not invent facts.
Edge types: continuation (same thread, later development), contradiction (claims conflict), context (older background), consequence (A likely causes B), corroboration (independent coverage of the same event), supply-chain (shared entity across industries), theme-sibling (same theme, different slice), idea-echo (same product idea suggested by both).
Return strict JSON: {"verdict":"confirm|retype|dismiss","type":"<edge type when confirm/retype>","reason":"<one line, max 140 chars>"}. No prose outside JSON.`;

export interface ConfirmRun {
  considered: number;
  reviewed: number;
  confirmed: number;
  retyped: number;
  dismissed: number;
  failed: number;
  notes: string[];
}

interface RawVerdict {
  verdict?: string;
  type?: string;
  reason?: string;
}

function sanitizeType(value: string): StoryEdgeType | null {
  const v = value?.trim().toLowerCase();
  return (EDGE_TYPES as string[]).includes(v ?? "") ? (v as StoryEdgeType) : null;
}

/** Collect candidate heuristic edges not yet reviewed, newest stories first. */
export async function collectUnreviewedEdges(limit: number): Promise<
  { edge: StoryEdge; newer: ReportEvent; older: ReportEvent }[]
> {
  const stories = await readArchiveStories();
  const byId = new Map(stories.map((s) => [s.id, s]));
  const recent = stories.slice(0, 40);
  const candidates: { edge: StoryEdge; newer: ReportEvent; older: ReportEvent }[] = [];

  for (const story of recent) {
    const reviewed = new Set(
      (await reviewsForStory(story.id)).map((r) => `${r.from}→${r.to}`),
    );
    // Compare against the same 40-story window (cheap, matches page behavior).
    const others = stories.filter((s) => s.id !== story.id && Math.abs(s.publishedAt - story.publishedAt) < 60 * 86_400_000).slice(0, 40);
    for (const edge of classifyAll(story, others)) {
      if (reviewed.has(`${edge.from}→${edge.to}`)) continue;
      const other = byId.get(edge.to);
      if (!other) continue;
      const [newer, older] = story.publishedAt >= other.publishedAt ? [story, other] : [other, story];
      candidates.push({ edge, newer, older });
    }
    if (candidates.length >= limit * 3) break; // stop scanning early once buffered
  }

  // Highest-confidence first, then newest pair.
  candidates.sort(
    (a, b) =>
      b.edge.confidence - a.edge.confidence ||
      Math.max(b.newer.publishedAt, b.older.publishedAt) - Math.max(a.newer.publishedAt, a.older.publishedAt),
  );
  return candidates.slice(0, limit);
}

function classifyAll(story: ReportEvent, candidates: ReportEvent[]): StoryEdge[] {
  const out: StoryEdge[] = [];
  for (const other of candidates) {
    const [newer, older] = story.publishedAt >= other.publishedAt ? [story, other] : [other, story];
    const edge = classifyEdge(older, newer);
    if (edge) out.push({ ...edge, from: story.id, to: other.id });
  }
  return out;
}

async function judgePair(
  edge: StoryEdge,
  newer: ReportEvent,
  older: ReportEvent,
): Promise<{ verdict: "confirm" | "retype" | "dismiss"; type: StoryEdgeType | null; reason: string } | null> {
  const user = [
    `Proposed edge: ${edge.type} (heuristic confidence ${edge.confidence.toFixed(2)}, heuristic reason: ${edge.reason})`,
    `Story A (older, ${new Date(older.publishedAt).toISOString().slice(0, 10)}): ${older.title}`,
    older.excerpt ? `  summary: ${String(older.excerpt).slice(0, 200)}` : "",
    `Story B (newer, ${new Date(newer.publishedAt).toISOString().slice(0, 10)}): ${newer.title}`,
    newer.excerpt ? `  summary: ${String(newer.excerpt).slice(0, 200)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const result = await chatJSON<RawVerdict>(SYSTEM_PROMPT, user, {
    maxTokens: 220,
    temperature: 0.1,
    validate: (parsed) =>
      typeof parsed?.verdict === "string" &&
      ["confirm", "retype", "dismiss"].includes(parsed.verdict.toLowerCase()),
  });
  if (!result) return null;

  const verdict = String(result.data.verdict).toLowerCase() as "confirm" | "retype" | "dismiss";
  const type =
    verdict === "confirm" ? edge.type : sanitizeType(String(result.data.type ?? ""));
  if (verdict !== "dismiss" && !type) return null;
  return {
    verdict,
    type: verdict === "dismiss" ? null : type,
    reason: String(result.data.reason ?? "").trim().slice(0, 160) || edge.reason,
  };
}

/** One confirm batch. Never throws; failures are counted, not fatal. */
export async function runEdgeConfirmPass(limit?: number): Promise<ConfirmRun> {
  const run: ConfirmRun = { considered: 0, reviewed: 0, confirmed: 0, retyped: 0, dismissed: 0, failed: 0, notes: [] };
  const batch = limit ?? (Number(process.env.EDGES_CONFIRM_PER_RUN) || 12);
  try {
    const candidates = await collectUnreviewedEdges(batch);
    run.considered = candidates.length;
    for (const { edge, newer, older } of candidates) {
      try {
        const verdict = await judgePair(edge, newer, older);
        if (!verdict) {
          run.failed += 1;
          continue;
        }
        await recordEdgeReview({
          from: edge.from,
          to: edge.to,
          type: verdict.type,
          verifiedBy: "llm",
          note: verdict.reason,
        });
        run.reviewed += 1;
        if (verdict.verdict === "confirm") run.confirmed += 1;
        else if (verdict.verdict === "retype") run.retyped += 1;
        else run.dismissed += 1;
      } catch (err) {
        run.failed += 1;
        run.notes.push(`pair ${edge.from}→${edge.to}: ${err instanceof Error ? err.message : "error"}`);
      }
    }
  } catch (err) {
    run.notes.push(`pass failed: ${err instanceof Error ? err.message : "error"}`);
  }
  return run;
}

/** Page-facing edges for one story: heuristics + persisted reviews, applied. */
export async function reviewedEdgesForStory(story: ReportEvent, candidates: ReportEvent[], cap = 8): Promise<StoryEdge[]> {
  const { edgesForStory } = await import("./storyEdges");
  const heuristic = edgesForStory(story, candidates, cap);
  const reviews = await reviewsForStory(story.id);
  return applyEdgeReviews(heuristic, reviews).slice(0, cap);
}
