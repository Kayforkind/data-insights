import {
  readPerspective,
  savePerspective,
  type CommentStance,
  type PerspectiveRecord,
  type StanceCluster,
} from "./perspectives";
import { chatJSON } from "./enrich";

/**
 * Perspective synthesis (plan note 02 stage 6, cost-disciplined per note 07).
 *
 * The LLM sees a SAMPLE — top-N liked comments per story (default 25) — not
 * the full capture. It returns stance clusters with two-sentence summaries in
 * our voice, cross-language tensions, and optional stance corrections for
 * comments the keyword heuristics missed (especially non-English ones).
 *
 * Honesty rules enforced here:
 * - Summaries are ours, never pasted comment text.
 * - Sample quotes reference comment ids; the UI caps quotes at 60 words and
 *   links each back to the source thread.
 * - If the LLM chain fails, the record keeps its `captured-only` state —
 *   capture data still renders, just without cluster summaries.
 */

const STANCES: CommentStance[] = [
  "supportive",
  "skeptical",
  "critical",
  "regional-lens",
  "correction",
  "humor",
];

const SYSTEM_PROMPT = `You synthesize public comment sections for a news analysis site.
Given numbered comments (some translated), produce:
1. "stances": 2-5 clusters. Each: stance (one of supportive|skeptical|critical|regional-lens|correction|humor),
   summary (max 2 sentences, your own words, name the concern/angle concretely), commentIds (ids belonging to the cluster).
   Every comment id you list must exist in the input. Do not quote comments verbatim in summaries.
2. "tensions": 0-3 one-sentence cross-language/cross-community contrasts, e.g.
   "Urdu commentary centers civilian risk; English commentary centers market impact." Only when genuinely present.
3. "reassignments": optional list of {id, stance} where the keyword guess was clearly wrong.
Return strict JSON: {"stances":[...],"tensions":[...],"reassignments":[...]}. No prose outside JSON.`;

export const SAMPLE_SIZE = 25;

export interface SynthesisResult {
  ok: boolean;
  model?: string;
  reason?: string;
}

/** Deterministic sample: top-N liked approved comments, keeping language mix. */
export function sampleComments(record: PerspectiveRecord, n = SAMPLE_SIZE): PerspectiveRecord["comments"] {
  const eligible = record.comments.filter((c) => c.status === "approved");
  const byLikes = eligible.slice().sort((a, b) => (b.likes ?? 0) - (a.likes ?? 0));
  const sample = byLikes.slice(0, n);
  // Guarantee at least one comment per non-English language when possible.
  const languages = new Set(eligible.map((c) => c.language).filter((l) => l && l !== "en" && l !== "un"));
  for (const lang of languages) {
    if (sample.some((c) => c.language === lang)) continue;
    const best = eligible.find((c) => c.language === lang);
    if (best) sample.push(best);
  }
  return sample;
}

type RawSynthesis = {
  stances?: { stance?: string; summary?: string; commentIds?: unknown[] }[];
  tensions?: unknown[];
  reassignments?: { id?: string; stance?: string }[];
};

function sanitizeStance(value: string): CommentStance | null {
  const v = value?.trim().toLowerCase();
  return (STANCES as string[]).includes(v ?? "") ? (v as CommentStance) : null;
}

function buildClusters(
  record: PerspectiveRecord,
  raw: RawSynthesis,
  sampleIds: Set<string>,
): StanceCluster[] {
  const sample = sampleComments(record);
  const idToSample = new Map(sample.map((c) => [c.id, c]));
  const clusters: StanceCluster[] = [];
  const used = new Set<string>();

  // The model may return real ids ("rd-abc…") OR ordinal numbers ("3") from
  // its numbered list. Accept both: numbers map to sample order (1-based).
  const resolveId = (rawId: string): string | null => {
    if (sampleIds.has(rawId)) return rawId;
    const n = Number(rawId);
    if (Number.isInteger(n) && n >= 1 && n <= sample.length) return sample[n - 1].id;
    return null;
  };

  for (const s of raw.stances ?? []) {
    const stance = sanitizeStance(String(s.stance ?? ""));
    const summary = typeof s.summary === "string" ? s.summary.trim().slice(0, 400) : "";
    if (!stance || !summary) continue;
    const members = (s.commentIds ?? [])
      .map((v) => String(v))
      .map(resolveId)
      .filter((id): id is string => !!id && !used.has(id));
    for (const id of members) used.add(id);
    const memberComments = members.map((id) => idToSample.get(id)).filter(Boolean);
    clusters.push({
      stance,
      share: 0, // computed below from full record
      languages: [...new Set(memberComments.map((c) => c!.language))],
      summary,
      sampleCommentIds: members.slice(0, 3),
    });
  }

  // Assign any sampled comments the LLM didn't cluster by their heuristic stance.
  const covered = new Set(clusters.flatMap((c) => c.sampleCommentIds));
  for (const c of sample) {
    if (covered.has(c.id) || used.has(c.id)) continue;
    const stance = c.stanceOf && c.stanceOf !== "off-topic" ? c.stanceOf : null;
    if (!stance) continue;
    let cluster = clusters.find((x) => x.stance === stance);
    if (!cluster) {
      cluster = { stance, share: 0, languages: [], summary: "", sampleCommentIds: [] };
      clusters.push(cluster);
    }
    cluster.sampleCommentIds.push(c.id);
    if (!cluster.languages.includes(c.language)) cluster.languages.push(c.language);
  }

  // Shares from the FULL approved set (not just the sample). LLM cluster
  // membership is authoritative for sampled comments; non-sampled comments
  // keep their keyword stance; explicit reassignments override both.
  const approved = record.comments.filter((c) => c.status === "approved");
  const reassignMap = new Map((raw.reassignments ?? []).map((r) => [String(r.id), sanitizeStance(String(r.stance ?? ""))]));
  const llmStance = new Map<string, CommentStance>();
  for (const cluster of clusters) {
    for (const id of cluster.sampleCommentIds) llmStance.set(id, cluster.stance);
  }
  const stanceOf = (id: string, fallback: CommentStance | undefined): CommentStance | "off-topic" =>
    reassignMap.get(id) ?? llmStance.get(id) ?? fallback ?? "off-topic";
  const counts = new Map<CommentStance, number>();
  let clustered = 0;
  for (const c of approved) {
    const stance = stanceOf(c.id, c.stanceOf);
    if (stance === "off-topic") continue;
    counts.set(stance, (counts.get(stance) ?? 0) + 1);
    clustered += 1;
  }
  const denom = clustered > 0 ? clustered : 1;
  for (const cluster of clusters) {
    cluster.share = (counts.get(cluster.stance) ?? 0) / denom;
  }
  return clusters
    .filter((c) => c.share > 0)
    .sort((a, b) => b.share - a.share);
}

function sanitizeTensions(raw: RawSynthesis): string[] {
  return (raw.tensions ?? [])
    .map((t) => (typeof t === "string" ? t.trim().slice(0, 240) : ""))
    .filter(Boolean)
    .slice(0, 3);
}

/**
 * Synthesize one story's perspective record. Safe to call on stories with
 * capture-only records; no-ops when there is nothing to synthesize.
 */
export async function synthesizePerspective(storyId: string): Promise<SynthesisResult> {
  const record = await readPerspective(storyId);
  if (!record) return { ok: false, reason: "no perspective record" };
  const sample = sampleComments(record);
  if (sample.length < 3) return { ok: false, reason: "fewer than 3 kept comments" };

  const lines = sample.map((c, i) => {
    const lang = c.language && c.language !== "un" ? `[${c.language}]` : "";
    const translated = c.translated ? ` (~${c.translated.slice(0, 160)})` : "";
    return `${i + 1}. ${lang} ${c.text.slice(0, 300)}${translated}`;
  });
  const user = `Story: ${storyId}\nComments (numbered, lang tags where known):\n${lines.join("\n")}`;

  const result = await chatJSON<RawSynthesis>(SYSTEM_PROMPT, user, {
    maxTokens: 900,
    temperature: 0.3,
    validate: (parsed) => Array.isArray(parsed?.stances) && parsed.stances.length > 0,
  });
  if (!result) return { ok: false, reason: "LLM chain unavailable" };

  const sampleIds = new Set(sample.map((c) => c.id));
  const clusters = buildClusters(record, result.data, sampleIds);
  if (clusters.length === 0) return { ok: false, reason: "synthesis produced no valid clusters" };

  const next: PerspectiveRecord = {
    ...record,
    clusters,
    tensions: sanitizeTensions(result.data),
    synthesis: "clustered",
    model: result.model,
    updatedAt: Date.now(),
  };
  await savePerspective(next);
  return { ok: true, model: result.model };
}
