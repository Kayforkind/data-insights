import { BODY_ENTRIES_A } from "./bodyEntriesA";
import { BODY_ENTRIES_B } from "./bodyEntriesB";
import { MIND_ENTRIES } from "./mindEntries";
import batch01Raw from "../batches/batch-01.json";
import batch02Raw from "../batches/batch-02.json";
import batch03Raw from "../batches/batch-03.json";
import batch04Raw from "../batches/batch-04.json";
import batch05Raw from "../batches/batch-05.json";
import batch06Raw from "../batches/batch-06.json";
import {
  MASTER_HEALTH_TOPIC_BLUEPRINTS,
  interleaveTopicsBySubTopic,
} from "../topicBlueprint800";
import type {
  HealthAtlasEntry,
  QueuedHealthTopic,
} from "../types";
export {
  computeTruthScorecard,
  searchHealthDictionary,
  toHealthHubClientEntry,
  type HealthSearchHit,
  type TruthScorecardCounts,
} from "../search";

const BATCH_01_ENTRIES = batch01Raw as unknown as readonly HealthAtlasEntry[];
const BATCH_02_ENTRIES = batch02Raw as unknown as readonly HealthAtlasEntry[];
const BATCH_03_ENTRIES = batch03Raw as unknown as readonly HealthAtlasEntry[];
const BATCH_04_ENTRIES = batch04Raw as unknown as readonly HealthAtlasEntry[];
const BATCH_05_ENTRIES = batch05Raw as unknown as readonly HealthAtlasEntry[];
const BATCH_06_ENTRIES = batch06Raw as unknown as readonly HealthAtlasEntry[];

export const FLAGSHIP_HEALTH_ENTRIES: readonly HealthAtlasEntry[] = [
  ...BODY_ENTRIES_A,
  ...BODY_ENTRIES_B,
  ...MIND_ENTRIES,
  ...BATCH_01_ENTRIES,
  ...BATCH_02_ENTRIES,
  ...BATCH_03_ENTRIES,
  ...BATCH_04_ENTRIES,
  ...BATCH_05_ENTRIES,
  ...BATCH_06_ENTRIES,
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

export function findHealthEntryBySlug(
  slug: string,
  dynamicEntries: readonly HealthAtlasEntry[] = [],
): HealthAtlasEntry | undefined {
  const normalized = slug.trim().toLowerCase();
  return mergeHealthAtlasEntries(dynamicEntries).find((e) => e.slug === normalized);
}
