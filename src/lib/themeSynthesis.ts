import type { CrossStoryTheme, ReportEvent } from "./types";
import { chatJSON, HOUSE_VOICE } from "./enrich";
import { upsertThemes, readThemes } from "./themeStore";

/**
 * Cross-story opportunity synthesis: when several live stories point at the
 * same underlying shift, one story's assessment can't say it — a multi-story
 * thesis can. Clusters recent stories by shared primary topic, then (LLM if
 * available, deterministic otherwise) writes a thesis with concrete
 * implications and a watch scenario. Persisted so agents and the trends page
 * can consume it without re-running the engine.
 */

const CLUSTER_WINDOW_MS = 72 * 3_600_000;
const MIN_CLUSTER_SIZE = 2;
const MAX_CLUSTERS_PER_RUN = 2;
const THEME_TTL_MS = 7 * 24 * 3_600_000;

const SYSTEM_PROMPT = [
  "You are the synthesis engine of a founder intelligence platform — a senior editor connecting dots.",
  HOUSE_VOICE,
  "Given several related news stories from the last few days, write ONE thesis that connects them:",
  "what underlying shift do these stories collectively reveal, what does it imply for founders and operators, and what scenario should be watched?",
  "Respond with ONLY compact JSON (no markdown fences):",
  '{"thesis":"2-4 sentences connecting the stories into one shift","implications":["2-3 concrete implications for builders/operators"],"watchScenario":"one scenario with its concrete trigger"}',
  "Ground every sentence in the provided stories. Never invent facts.",
].join(" ");

interface RawTheme {
  thesis?: unknown;
  implications?: unknown;
  watchScenario?: unknown;
}

function asString(v: unknown, max: number): string {
  return typeof v === "string" ? v.trim().slice(0, max) : "";
}

function asStringList(v: unknown, maxItems: number, maxLen: number): string[] {
  return Array.isArray(v)
    ? v.slice(0, maxItems).map((x) => asString(x, maxLen)).filter(Boolean)
    : [];
}

/** Pure clustering, exported for tests: group recent stories by primary topic. */
export function buildThemeClusters(
  stories: ReportEvent[],
  now = Date.now(),
): { topic: string; stories: ReportEvent[] }[] {
  const recent = stories.filter((s) => now - s.publishedAt < CLUSTER_WINDOW_MS);
  const byTopic = new Map<string, ReportEvent[]>();
  for (const story of recent) {
    const primary = (story.categories ?? [])[0] ?? story.topics[0];
    if (!primary) continue;
    const list = byTopic.get(primary) ?? [];
    list.push(story);
    byTopic.set(primary, list);
  }
  return [...byTopic.entries()]
    .filter(([, list]) => list.length >= MIN_CLUSTER_SIZE)
    .map(([topic, list]) => ({
      topic,
      stories: [...list].sort((a, b) => b.publishedAt - a.publishedAt),
    }))
    .sort((a, b) => b.stories.length - a.stories.length);
}

function clusterKey(topic: string, now: number): string {
  const bucket = new Date(now - (now % (3 * 24 * 3_600_000))).toISOString().slice(0, 10);
  return `${topic}:${bucket}`;
}

function clusterInput(stories: ReportEvent[]): string {
  return stories
    .slice(0, 6)
    .map((s, i) => {
      const e = s.enrichment;
      return [
        `[${i + 1}] ${s.title} (${s.source}, ${new Date(s.publishedAt).toISOString().slice(0, 10)})`,
        e?.summary ? `Assessment: ${e.summary.slice(0, 240)}` : null,
        e?.significance ? `Significance: ${e.significance.slice(0, 200)}` : s.why.slice(0, 200),
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
}

function passesThemeGate(raw: RawTheme): boolean {
  if (asString(raw.thesis, 1200).length < 80) return false;
  if (asStringList(raw.implications, 4, 300).length < 2) return false;
  if (asString(raw.watchScenario, 400).length < 20) return false;
  return true;
}

function deterministicTheme(topic: string, stories: ReportEvent[], now: number): CrossStoryTheme {
  const lines = stories.slice(0, 4).map((s) => s.enrichment?.significance || s.why);
  return {
    key: clusterKey(topic, now),
    topic,
    storyIds: stories.slice(0, 6).map((s) => s.id),
    thesis: `${stories.length} live stories point at movement in ${topic}: ${stories
      .slice(0, 3)
      .map((s) => s.title.split(/[:—–-]/)[0].trim())
      .join("; ")}. Read together, the direction matters more than any single headline.`,
    implications: lines.filter(Boolean).slice(0, 3).map((l) => l.slice(0, 280)),
    watchScenario: stories[0]?.whatToWatch?.[0]?.slice(0, 300) ??
      `Whether ${topic} coverage keeps accelerating over the next 48 hours.`,
    model: "deterministic",
    generatedAt: Date.now(),
  };
}

/**
 * Synthesize themes for the freshest clusters that don't have a current one
 * yet. Called by the scheduler after idea generation. Returns how many themes
 * were written.
 */
export async function synthesizeThemes(limit = MAX_CLUSTERS_PER_RUN): Promise<number> {
  const { readArchiveStories } = await import("./storyArchive");
  const [stories, existing] = await Promise.all([readArchiveStories(), readThemes()]);
  const now = Date.now();
  const have = new Map(existing.map((t) => [t.key, t]));

  const clusters = buildThemeClusters(stories, now)
    .filter((c) => {
      const cached = have.get(clusterKey(c.topic, now));
      return !cached || now - cached.generatedAt > THEME_TTL_MS;
    })
    .slice(0, limit);

  let made = 0;
  for (const cluster of clusters) {
    const key = clusterKey(cluster.topic, now);
    const out = await chatJSON<RawTheme>(SYSTEM_PROMPT, clusterInput(cluster.stories), {
      maxTokens: 500,
      temperature: 0.3,
      validate: passesThemeGate,
    });
    const theme: CrossStoryTheme = out
      ? {
          key,
          topic: cluster.topic,
          storyIds: cluster.stories.slice(0, 6).map((s) => s.id),
          thesis: asString(out.data.thesis, 1200),
          implications: asStringList(out.data.implications, 4, 300),
          watchScenario: asString(out.data.watchScenario, 400),
          model: out.model,
          generatedAt: Date.now(),
        }
      : deterministicTheme(cluster.topic, cluster.stories, now);
    await upsertThemes([theme]);
    made += 1;
  }
  return made;
}
