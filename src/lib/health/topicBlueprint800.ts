import type { HealthSubTopicId, QueuedHealthTopic } from "./types";
import { HEALTH_SUBTOPICS } from "./taxonomy";
import { BODY_SEEDS_PART_A } from "./topicBlueprintBodyA";
import { BODY_SEEDS_PART_B } from "./topicBlueprintBodyB";
import { MIND_SEEDS_ALL } from "./topicBlueprintMind";

/**
 * Deduplicate all 800+ blueprint topics and round-robin interleave them across
 * all 16 sub-topics (1 from each sub-topic per round) so every 30-article batch
 * and autonomous synthesis pass spans Hair, Teeth, Skin, Gut, Sleep, Heart,
 * Bites, Confidence, Leadership, Focus, and Stress evenly.
 */
export function interleaveTopicsBySubTopic(
  topics: readonly QueuedHealthTopic[],
): readonly QueuedHealthTopic[] {
  const seen = new Set<string>();
  const buckets = new Map<string, QueuedHealthTopic[]>();
  const subTopicOrder: string[] = HEALTH_SUBTOPICS.map((st) => st.id);

  for (const stId of subTopicOrder) {
    buckets.set(stId, []);
  }

  for (const topic of topics) {
    if (!topic.slug || seen.has(topic.slug)) continue;
    seen.add(topic.slug);
    const key = topic.subTopic ?? "general";
    let list = buckets.get(key);
    if (!list) {
      list = [];
      buckets.set(key, list);
      subTopicOrder.push(key);
    }
    list.push(topic);
  }

  const out: QueuedHealthTopic[] = [];
  let round = 0;
  while (true) {
    let addedInRound = false;
    for (const key of subTopicOrder) {
      const list = buckets.get(key);
      if (list && round < list.length) {
        out.push(list[round]);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    round += 1;
  }
  return out;
}

export const MASTER_HEALTH_TOPIC_BLUEPRINTS: readonly QueuedHealthTopic[] =
  interleaveTopicsBySubTopic([
    ...BODY_SEEDS_PART_A,
    ...BODY_SEEDS_PART_B,
    ...MIND_SEEDS_ALL,
  ]);

export function getMasterBlueprintCountsBySubTopic(): Record<HealthSubTopicId, number> {
  const counts = {} as Record<HealthSubTopicId, number>;
  for (const topic of MASTER_HEALTH_TOPIC_BLUEPRINTS) {
    if (!topic.subTopic) continue;
    counts[topic.subTopic] = (counts[topic.subTopic] ?? 0) + 1;
  }
  return counts;
}
