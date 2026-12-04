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
  "You are the convergence synthesis editor of a founder and policy intelligence platform — a sharp senior strategist connecting dots across independent news dispatches.",
  HOUSE_VOICE,
  "Given the current UTC date and several converging news stories from the last 72 hours, write ONE evidence-backed convergence thesis:",
  "explicitly cite what evidence across these stories converges, explain the underlying technical/market/policy shift and why it is likely to succeed or reshape budgets over the next 90 days, list 3 concrete implications for founders and operators, and name one verifiable watch scenario.",
  "Respond with ONLY compact JSON (no markdown fences):",
  '{"thesis":"3-5 substantive sentences connecting the stories into one concrete shift, citing shared actors/numbers and explaining why this trend has staying power","implications":["3 concrete implications naming who wins, who is exposed, and what to build or adjust"],"watchScenario":"one specific verifiable scenario with its concrete trigger and timeframe"}',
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

const MECHANISM_CLUSTERS: { label: string; re: RegExp }[] = [
  { label: "Post-Quantum & Cryptography", re: /\b(post-quantum|pqc|ml-kem|ml-dsa|quantum-safe|quantum encrypt)\b/i },
  { label: "Tariffs, Trade & Export Controls", re: /\b(tariff|export control|trade war|sanction|customs duty|chip ban)\b/i },
  { label: "AI Coding & Autonomous Agents", re: /\b(agentic|coding agent|mcp server|autonomous agent|computer use|copilot)\b/i },
  { label: "Open-Weight & Local AI", re: /\b(open-weight|open weight|llama|qwen|deepseek|quantiz|local inference|ollama|vllm)\b/i },
  { label: "Active Zero-Days & Supply Chain", re: /\b(zero-day|0day|cisa kev|ransomware|supply[- ]chain attack|rce\b|backdoor)\b/i },
  { label: "Data Center Power & Grid Limits", re: /\b(data center|grid interconnection|nuclear power|smr\b|power grid|gigawatt)\b/i },
  { label: "Antitrust, Legislation & AI Rules", re: /\b(antitrust|ftc\b|doj\b|eu ai act|supreme court|senate bill|executive order)\b/i },
  { label: "Stablecoins & Regulated Payments", re: /\b(stablecoin|usdc|usdt|mica\b|cbdc|tokenized treasury)\b/i },
];

const ENTITY_BLOCK = new Set([
  "industry participant", "us", "u.s.", "uk", "eu", "ai", "here", "new", "report", "intelligence",
]);

/**
 * Pure clustering, exported for tests: prefers tight entity/mechanism convergence
 * clusters (stories actually talking about the same company, policy, or shift)
 * before falling back to broad primary-desk grouping for remaining stories.
 */
export function buildThemeClusters(
  stories: ReportEvent[],
  now = Date.now(),
): { topic: string; stories: ReportEvent[] }[] {
  const recent = stories.filter((s) => now - s.publishedAt < CLUSTER_WINDOW_MS);
  const clusters: { topic: string; stories: ReportEvent[]; priority: number }[] = [];
  const usedStoryIds = new Set<string>();

  // Pass 1: Entity convergence (same named actor across >=2 stories, preferring multi-source)
  const byEntity = new Map<string, { display: string; list: ReportEvent[] }>();
  for (const story of recent) {
    const rawEntities = [
      ...(story.enrichment?.entities ?? []),
      ...(story.who && story.who !== "Industry participant" ? [story.who] : []),
    ];
    const seenOnStory = new Set<string>();
    for (const raw of rawEntities) {
      const clean = raw.trim();
      const key = clean.toLowerCase();
      if (clean.length < 3 || clean.length > 36 || ENTITY_BLOCK.has(key) || seenOnStory.has(key)) {
        continue;
      }
      seenOnStory.add(key);
      const entry = byEntity.get(key) ?? { display: clean, list: [] };
      entry.list.push(story);
      byEntity.set(key, entry);
    }
  }
  const entityCandidates = [...byEntity.values()]
    .filter((e) => e.list.length >= MIN_CLUSTER_SIZE)
    .sort((a, b) => {
      const srcDiff =
        new Set(b.list.map((s) => s.source)).size - new Set(a.list.map((s) => s.source)).size;
      if (srcDiff !== 0) return srcDiff;
      return b.list.length - a.list.length;
    });
  for (const ent of entityCandidates) {
    const fresh = ent.list.filter((s) => !usedStoryIds.has(s.id));
    if (fresh.length < MIN_CLUSTER_SIZE) continue;
    const sorted = [...fresh].sort((a, b) => b.publishedAt - a.publishedAt);
    sorted.forEach((s) => usedStoryIds.add(s.id));
    clusters.push({ topic: `${ent.display} Convergence`, stories: sorted, priority: 3 });
  }

  // Pass 2: Mechanism convergence across remaining stories
  for (const mech of MECHANISM_CLUSTERS) {
    const matched = recent.filter((s) => {
      if (usedStoryIds.has(s.id)) return false;
      const hay = `${s.title} ${s.excerpt ?? ""} ${s.enrichment?.summary ?? ""}`;
      return mech.re.test(hay);
    });
    if (matched.length < MIN_CLUSTER_SIZE) continue;
    const sorted = [...matched].sort((a, b) => b.publishedAt - a.publishedAt);
    sorted.forEach((s) => usedStoryIds.add(s.id));
    clusters.push({ topic: mech.label, stories: sorted, priority: 2 });
  }

  // Pass 3: Broad primary-desk fallback for any remaining unclustered stories
  const byTopic = new Map<string, ReportEvent[]>();
  for (const story of recent) {
    if (usedStoryIds.has(story.id)) continue;
    const primary = (story.categories ?? [])[0] ?? story.topics[0];
    if (!primary) continue;
    const list = byTopic.get(primary) ?? [];
    list.push(story);
    byTopic.set(primary, list);
  }
  for (const [topic, list] of byTopic.entries()) {
    if (list.length < MIN_CLUSTER_SIZE) continue;
    clusters.push({
      topic,
      stories: [...list].sort((a, b) => b.publishedAt - a.publishedAt),
      priority: 1,
    });
  }

  return clusters
    .sort((a, b) => b.priority - a.priority || b.stories.length - a.stories.length)
    .map(({ topic, stories: list }) => ({ topic, stories: list }));
}

function clusterKey(topic: string, now: number): string {
  const bucket = new Date(now - (now % (3 * 24 * 3_600_000))).toISOString().slice(0, 10);
  return `${topic}:${bucket}`;
}

function clusterInput(stories: ReportEvent[]): string {
  const todayUtc = new Date().toISOString().slice(0, 10);
  const header = `Current UTC date: ${todayUtc}`;
  const items = stories
    .slice(0, 6)
    .map((s, i) => {
      const e = s.enrichment;
      return [
        `[${i + 1}] ${s.title} (${s.source}, ${new Date(s.publishedAt).toISOString().slice(0, 10)})`,
        e?.summary ? `Assessment: ${e.summary.slice(0, 320)}` : null,
        e?.significance ? `Significance: ${e.significance.slice(0, 260)}` : s.why.slice(0, 220),
        e?.whyItCouldSucceedOrMatter ? `Viability: ${e.whyItCouldSucceedOrMatter.slice(0, 220)}` : null,
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");
  return `${header}\n\n${items}`;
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
      maxTokens: 750,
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
