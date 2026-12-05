import { BODY_ENTRIES_A } from "./bodyEntriesA";
import { BODY_ENTRIES_B } from "./bodyEntriesB";
import { MIND_ENTRIES } from "./mindEntries";
import batch01Raw from "../batches/batch-01.json";
import batch02Raw from "../batches/batch-02.json";
import batch03Raw from "../batches/batch-03.json";
import { inferSubTopicForEntry } from "../taxonomy";
import {
  MASTER_HEALTH_TOPIC_BLUEPRINTS,
  interleaveTopicsBySubTopic,
} from "../topicBlueprint800";
import type {
  HealthAtlasEntry,
  HealthSectionId,
  HealthSubTopicId,
  HealthWing,
  QueuedHealthTopic,
} from "../types";

const BATCH_01_ENTRIES = batch01Raw as unknown as readonly HealthAtlasEntry[];
const BATCH_02_ENTRIES = batch02Raw as unknown as readonly HealthAtlasEntry[];
const BATCH_03_ENTRIES = batch03Raw as unknown as readonly HealthAtlasEntry[];

export const FLAGSHIP_HEALTH_ENTRIES: readonly HealthAtlasEntry[] = [
  ...BODY_ENTRIES_A,
  ...BODY_ENTRIES_B,
  ...MIND_ENTRIES,
  ...BATCH_01_ENTRIES,
  ...BATCH_02_ENTRIES,
  ...BATCH_03_ENTRIES,
];

const FLAGSHIP_SLUG_SET = new Set(FLAGSHIP_HEALTH_ENTRIES.map((e) => e.slug));

/**
 * 800+ prioritized holistic dictionary topics spanning all 16 sub-topics across
 * Body & Mind, excluding slugs already shipped in static flagship batches.
 */
export const UPCOMING_HEALTH_TOPICS: readonly QueuedHealthTopic[] =
  interleaveTopicsBySubTopic(
    MASTER_HEALTH_TOPIC_BLUEPRINTS.filter((t) => !FLAGSHIP_SLUG_SET.has(t.slug)),
  );

export function mergeHealthAtlasEntries(
  dynamicEntries: readonly HealthAtlasEntry[] = [],
): HealthAtlasEntry[] {
  const bySlug = new Map<string, HealthAtlasEntry>();
  for (const e of FLAGSHIP_HEALTH_ENTRIES) bySlug.set(e.slug, e);
  for (const d of dynamicEntries) {
    if (!bySlug.has(d.slug)) bySlug.set(d.slug, d);
  }
  return [...bySlug.values()];
}

export interface TruthScorecardCounts {
  supported: number;
  overhyped: number;
  mythsAndUnproven: number;
}

/** Compute Concept 5 stamped Truth Scorecard counters from audited viral claims. */
export function computeTruthScorecard(
  claims: readonly HealthAtlasEntry["viralAudit"]["claims"][number][],
): TruthScorecardCounts {
  let supported = 0;
  let overhyped = 0;
  let mythsAndUnproven = 0;
  for (const c of claims) {
    if (c.verdict === "Supported") supported += 1;
    else if (c.verdict === "Nuanced / Overhyped") overhyped += 1;
    else mythsAndUnproven += 1;
  }
  return { supported, overhyped, mythsAndUnproven };
}

export function findHealthEntryBySlug(
  slug: string,
  dynamicEntries: readonly HealthAtlasEntry[] = [],
): HealthAtlasEntry | undefined {
  const normalized = slug.trim().toLowerCase();
  return mergeHealthAtlasEntries(dynamicEntries).find((e) => e.slug === normalized);
}

export interface HealthSearchHit {
  entry: HealthAtlasEntry;
  score: number;
  matchedTerms: string[];
}

/**
 * Deterministic symptom, exposure, viral-claim, and performance matcher.
 * Ranks entries by exact keyword phrases, symptom tags, likelihood triggers,
 * viral claims, and body copy.
 */
export function searchHealthDictionary(
  entries: readonly HealthAtlasEntry[],
  query: string,
  filters?: {
    wing?: HealthWing | "all";
    sectionId?: HealthSectionId | "all";
    subTopic?: HealthSubTopicId | "all";
  },
): HealthSearchHit[] {
  const filtered = entries.filter((e) => {
    if (filters?.wing && filters.wing !== "all" && e.wing !== filters.wing) return false;
    if (filters?.sectionId && filters.sectionId !== "all" && e.sectionId !== filters.sectionId) {
      return false;
    }
    if (
      filters?.subTopic &&
      filters.subTopic !== "all" &&
      inferSubTopicForEntry(e) !== filters.subTopic
    ) {
      return false;
    }
    return true;
  });

  const clean = query.trim().toLowerCase();
  if (!clean) {
    return filtered.map((entry) => ({ entry, score: 1, matchedTerms: [] }));
  }

  const tokens = clean
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const hits: HealthSearchHit[] = [];

  for (const entry of filtered) {
    let score = 0;
    const matched = new Set<string>();

    const titleLower = entry.title.toLowerCase();
    const subLower = entry.subtitle.toLowerCase();
    const keywordsLower = entry.symptomKeywords.map((k) => k.toLowerCase());
    const triggersLower = entry.likelihoodMatrix.bands
      .flatMap((b) => [b.label, b.explanation, ...b.triggersAndClues])
      .join(" ")
      .toLowerCase();
    const claimsLower = entry.viralAudit.claims
      .map((c) => `${c.claim} ${c.critique}`)
      .join(" ")
      .toLowerCase();
    const bodyLower = entry.ourUnderstanding.join(" ").toLowerCase();

    if (titleLower.includes(clean)) {
      score += 35;
      matched.add(clean);
    }
    for (const kw of keywordsLower) {
      if (kw.includes(clean) || clean.includes(kw)) {
        score += 30;
        matched.add(kw);
      }
    }

    for (const tok of tokens) {
      if (titleLower.includes(tok)) {
        score += 12;
        matched.add(tok);
      }
      if (keywordsLower.some((k) => k.includes(tok))) {
        score += 10;
        matched.add(tok);
      }
      if (subLower.includes(tok)) {
        score += 6;
        matched.add(tok);
      }
      if (triggersLower.includes(tok)) {
        score += 5;
        matched.add(tok);
      }
      if (claimsLower.includes(tok)) {
        score += 4;
        matched.add(tok);
      }
      if (bodyLower.includes(tok)) {
        score += 2;
      }
    }

    if (score > 0) {
      hits.push({ entry, score, matchedTerms: [...matched].slice(0, 5) });
    }
  }

  return hits.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
}
