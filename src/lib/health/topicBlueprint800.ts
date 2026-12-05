import type { HealthSubTopicId, QueuedHealthTopic } from "./types";
import { BODY_SEEDS_PART_A } from "./topicBlueprintBodyA";
import { BODY_SEEDS_PART_B } from "./topicBlueprintBodyB";
import { MIND_SEEDS_ALL } from "./topicBlueprintMind";

function deduplicateTopics(topics: readonly QueuedHealthTopic[]): readonly QueuedHealthTopic[] {
  const seen = new Set<string>();
  const out: QueuedHealthTopic[] = [];
  for (const topic of topics) {
    if (!topic.slug || seen.has(topic.slug)) continue;
    seen.add(topic.slug);
    out.push(topic);
  }
  return out;
}

export const MASTER_HEALTH_TOPIC_BLUEPRINTS: readonly QueuedHealthTopic[] = deduplicateTopics([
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
