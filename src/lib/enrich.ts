import type { ReportEvent, StoryEnrichment } from "./types";
import { updateStoryEnrichment, readArchiveStories } from "./storyArchive";

/**
 * Analysis engine: pulls the article's readable text and asks a free LLM for
 * a structured assessment (summary, key points, significance, entities).
 * We store only OUR generated analysis — never the publisher's article text —
 * so the rights model stays intact while every story page gets real depth.
 *
 * Provider chain: FreeLLMAPI (self-hosted OpenAI-compatible router, local
 * Docker on 127.0.0.1:3001, public tunnel when deployed to cloud) →
 * OpenRouter → Groq → Kilo Code router → a deterministic fallback assembled
 * from the story's own classified fields, so the pipeline never breaks.
 *
 * FreeLLMAPI is first because one request there already fans out across its
 * whole provider pool with internal failover — the outer chain only runs when
 * the router itself is unreachable (e.g. laptop asleep in a cloud deploy).
 */

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) data-insights-scout/1.0";

/** Bump when the assessment prompt/schema materially changes. */
export const ASSESSMENT_VERSION = 4;

/**
 * The house voice, shared by every writing surface (assessments, dossiers,
 * ideas, board summaries). Research-backed anti-AI-slop rules: ban the tell
 * phrases, force concrete specificity, vary rhythm, forbid throat-clearing
 * openers. Every prompt that generates reader-facing prose appends this.
 */
export const HOUSE_VOICE = [
  "Voice — write like a sharp human editor, never like a bot:",
  "- Lead with the single most concrete fact (a number, name, date, or decision). Never open by restating the headline or with throat-clearing ('In a move that…', 'In today's fast-paced world…', 'This article discusses…').",
  "- Banned: 'delve', 'tapestry', 'landscape' (metaphorical), 'it's not just X, it's Y', 'plays a crucial/vital role', 'underscores', 'highlights the importance of', 'game-changing', 'groundbreaking', 'furthermore', 'moreover', 'in conclusion', 'navigate the complexities'.",
  "- Vary sentence length: mix a short punch (3-7 words) with longer sentences. Never stack three parallel clauses in a row.",
  "- Active verbs, specific nouns. Prefer 'OpenAI shipped', 'regulators fined' over 'it was announced'.",
  "- No rhetorical questions, no exclamation marks, no emoji, no 'In summary'.",
  "- State uncertainty plainly ('the filing does not say') instead of hedging adverbs ('possibly', 'arguably') everywhere.",
  "- Read it aloud mentally: if a sentence sounds like a press release, rewrite it plainer.",
].join(" ");

const SYSTEM_PROMPT = [
  "You are a veteran beat reporter writing a 90-word brief for busy founders — precise, skeptical, concrete.",
  HOUSE_VOICE,
  "Given a headline and the article text, respond with ONLY compact JSON (no markdown fences):",
  '{"summary": "2-3 sentences in your own words, opening on the most concrete fact", "keyPoints": ["3-5 short concrete takeaways - facts, not adjectives"], "significance": "1-2 sentences on why this matters for founders and operators - say who specifically should care and what changes for them", "entities": ["companies, people, orgs"], "sentiment": "positive"|"neutral"|"negative" for operators, "impactScore": 0-100 integer for how strongly this should register on a founder radar, "confidence": "high" if the article text was substantive else "low", "whatToWatch": ["2 concrete follow-up signals to monitor - name the event or filing to watch"]}',
  "Never reproduce long verbatim passages from the article — paraphrase.",
].join(" ");

interface Provider {
  name: string;
  base: string;
  key: string | undefined;
  /** FreeLLMAPI's local router accepts unauthenticated requests — the chain must not skip it when no key is configured. */
  keyOptional?: boolean;
  models: () => Promise<string[]>;
}

/** Free-model catalogs rotate constantly; discover them live instead of hardcoding. */
const modelCache = new Map<string, { models: string[]; at: number }>();
const MODEL_TTL = 10 * 60_000;

async function cachedModels(key: string, fetcher: () => Promise<string[]>): Promise<string[]> {
  const hit = modelCache.get(key);
  if (hit && Date.now() - hit.at < MODEL_TTL) return hit.models;
  const models = await fetcher();
  if (models.length > 0) modelCache.set(key, { models, at: Date.now() });
  return models;
}

async function openRouterModels(apiKey: string): Promise<string[]> {
  return cachedModels("openrouter", async () => {
    try {
      const res = await fetch("https://openrouter.ai/api/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { data?: { id: string }[] };
      const free = (data.data ?? []).map((m) => m.id).filter((id) => id.endsWith(":free"));
      // Prefer strong general models first; fall through to anything else free.
      const prefer = [
        /glm/i, /minimax-m?3/i, /nemotron.*super/i, /nemotron.*ultra/i,
        /gemma-?4/i, /deepseek/i, /llama/i, /qwen/i, /inkling/i,
      ];
      const picked: string[] = [];
      for (const re of prefer) {
        const hit = free.find((id) => re.test(id) && !picked.includes(id));
        if (hit) picked.push(hit);
      }
      return [...picked, ...free.filter((id) => !picked.includes(id))];
    } catch {
      return [];
    }
  });
}

/**
 * FreeLLMAPI endpoint resolution.
 * - FREELLMAPI_BASE_URL wins outright (full chat-completions URL).
 * - Cloud indicators (VERCEL / RENDER / FREELLMAPI_CLOUD=1) default to the
 *   public tunnel hostname, because 127.0.0.1 is unreachable from a cloud
 *   runtime (SSRF-blocked and physically meaningless there).
 * - Everything else uses the local Docker router.
 */
const FREELLMAPI_LOCAL = "http://127.0.0.1:3001/v1/chat/completions";
const FREELLMAPI_CLOUD = "https://freellmapi.trueleast.com/v1/chat/completions";

function freellmapiBase(): string {
  const override = process.env.FREELLMAPI_BASE_URL?.trim();
  if (override) return override;
  // Any managed cloud runtime is treated as off-machine: 127.0.0.1 cannot
  // reach the operator's local router from there.
  const cloud =
    process.env.FREELLMAPI_CLOUD === "1" ||
    process.env.VERCEL === "1" ||
    !!process.env.RENDER ||
    !!process.env.CLOUDFLARE ||
    !!process.env.CF_PAGES ||
    process.env.FREELLMAPI_CLOUD_AUTO !== "0" && !!process.env.CI;
  return cloud ? FREELLMAPI_CLOUD : FREELLMAPI_LOCAL;
}

async function groqModels(apiKey: string): Promise<string[]> {
  return cachedModels("groq", async () => {
    try {
      const res = await fetch("https://api.groq.com/openai/v1/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) return [];
      const data = (await res.json()) as { data?: { id: string }[] };
      const candidates = (data.data ?? [])
        .map((m) => m.id)
        .filter((id) => /llama|qwen|gpt-oss|kimi|glm/i.test(id));
      // Quality-ordered, not alphabetical: the chain tries the strongest
      // reasoning models first and only falls downward.
      const prefer = [
        /kimi-k2/i, /gpt-oss-120b/i, /qwen.*32b|qwen3$/i, /maverick/i,
        /scout/i, /gpt-oss/i, /qwen/i, /glm/i,
      ];
      const picked: string[] = [];
      for (const re of prefer) {
        const hit = candidates.find((id) => re.test(id) && !picked.includes(id));
        if (hit) picked.push(hit);
      }
      return [...picked, ...candidates.filter((id) => !picked.includes(id))];
    } catch {
      return [];
    }
  });
}

function freellmapiKey(): string | undefined {
  return process.env.FREELLMAPI_API_KEY?.trim() || undefined;
}

/**
 * Provider circuit breaker: after repeated consecutive transport failures a
 * provider is skipped for 5 minutes, so a dead provider doesn't burn the
 * chain's time budget on every request. Only transport-level failures count —
 * weak model output moves to the next model without penalizing the provider.
 *
 * Threshold is deliberately high (8): tunnel-routed and free-pool providers
 * regularly see slow responses, and a slow-but-working provider must NOT be
 * taken offline — that starved synthesis (themes/perspectives = 0) while the
 * provider was actually fine. Success resets the counter; cooldown expiry
 * lets the provider back in for a half-open trial.
 */
const BREAKER_THRESHOLD = 8;
const BREAKER_COOLDOWN_MS = 5 * 60_000;
const providerBreaker = new Map<string, { count: number; blockedUntil: number }>();

function providerBlocked(name: string, now = Date.now()): boolean {
  const state = providerBreaker.get(name);
  return !!state && state.blockedUntil > now;
}

function noteProviderFailure(name: string): void {
  const m = providerMetrics()[name];
  m.failure += 1;
  const state = providerBreaker.get(name) ?? { count: 0, blockedUntil: 0 };
  state.count += 1;
  if (state.count >= BREAKER_THRESHOLD) {
    state.blockedUntil = Date.now() + BREAKER_COOLDOWN_MS;
    state.count = 0;
    m.breakerTrips += 1;
    console.warn(`[enrich] provider ${name} tripped the breaker — cooling down 5 min`);
  }
  providerBreaker.set(name, state);
}

function noteProviderSuccess(name: string): void {
  providerMetrics()[name].success += 1;
  providerMetrics()[name].lastUsedAt = Date.now();
  providerBreaker.delete(name);
}

/**
 * Cumulative provider counters for observability (/api/metrics). Lives on
 * globalThis so the instrumentation bundle and route bundles share one truth.
 */
export interface ProviderMetric {
  success: number;
  failure: number;
  breakerTrips: number;
  lastUsedAt: number;
}

export function providerMetrics(): Record<string, ProviderMetric> {
  const g = globalThis as { __diProviderMetrics?: Record<string, ProviderMetric> };
  g.__diProviderMetrics ??= {};
  for (const p of providers()) {
    g.__diProviderMetrics[p.name] ??= { success: 0, failure: 0, breakerTrips: 0, lastUsedAt: 0 };
  }
  return g.__diProviderMetrics;
}

function providers(): Provider[] {
  return [
    {
      // The router itself needs no /models discovery: "auto" (or auto:fast)
      // makes it rank and fail over across every enabled provider internally.
      name: "freellmapi",
      base: freellmapiBase(),
      key: freellmapiKey(),
      keyOptional: true,
      models: () => Promise.resolve(["auto:fast", "auto"]),
    },
    {
      // Groq before OpenRouter: hosted inference is fast and rarely
      // rate-limited, while the free pools 429 constantly — a flaky provider
      // early in the chain burns the call budget before the reliable one
      // gets its turn.
      name: "groq",
      base: "https://api.groq.com/openai/v1/chat/completions",
      key: process.env.GROQ_API_KEY,
      models: () =>
        process.env.GROQ_API_KEY
          ? groqModels(process.env.GROQ_API_KEY)
          : Promise.resolve([]),
    },
    {
      name: "openrouter",
      base: "https://openrouter.ai/api/v1/chat/completions",
      key: process.env.OPENROUTER_API_KEY,
      models: () =>
        process.env.OPENROUTER_API_KEY
          ? openRouterModels(process.env.OPENROUTER_API_KEY)
          : Promise.resolve([]),
    },
    {
      name: "kilocode",
      base: "https://api.kilocode.ai/api/v1/chat/completions",
      key: process.env.KILOCODE_API_KEY,
      models: () => Promise.resolve(["anthropic/claude-sonnet-4.5", "google/gemini-2.5-flash"]),
    },
  ];
}

/** Extract the article's readable text (never stored — analysis input only). */
export async function fetchArticleText(url: string, max = 6000): Promise<string> {
  if (!url.startsWith("http")) return "";
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html" },
      redirect: "follow",
      signal: AbortSignal.timeout(9_000),
    });
    if (!res.ok) return "";
    const raw = (await res.text()).slice(0, 400_000);
    const text = raw
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<(nav|footer|header|aside|form|noscript|svg|iframe)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, " ")
      .trim();
    return text.slice(0, max);
  } catch {
    return "";
  }
}

function extractJson<T>(content: string): Partial<T> | null {
  const cleaned = content.replace(/```json|```/gi, " ").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1)) as Partial<T>;
  } catch {
    return null;
  }
}

/**
 * Quality gate: a model response only counts if it actually adds analysis
 * value. Weak/malformed outputs move the chain to the next model instead of
 * polluting the archive. Exported for the test suite.
 */
export function passesQualityGate(a: Partial<StoryEnrichment>): boolean {
  if (typeof a.summary !== "string" || a.summary.trim().length < 60) return false;
  if (!Array.isArray(a.keyPoints) || a.keyPoints.length < 2) return false;
  if (a.significance != null && typeof a.significance !== "string") return false;
  return true;
}

function clampEnrichment(a: Partial<StoryEnrichment>): Partial<StoryEnrichment> {
  const sentiment = String(a.sentiment ?? "neutral").toLowerCase();
  const confidence = String(a.confidence ?? "medium").toLowerCase();
  const impact = Number(a.impactScore);
  const SENTIMENTS = new Set(["positive", "neutral", "negative"]);
  return {
    ...a,
    sentiment: (SENTIMENTS.has(sentiment) ? sentiment : "neutral") as StoryEnrichment["sentiment"],
    impactScore: Number.isFinite(impact) ? Math.max(0, Math.min(100, Math.round(impact))) : 50,
    confidence: (["high", "medium", "low"].includes(confidence) ? confidence : "medium") as StoryEnrichment["confidence"],
  };
}

/**
 * Per-attempt cap and whole-call budget. The 35s attempt timeout was tripping
 * the breaker against slow-but-alive providers (tunnel-routed reasoning
 * models routinely take 40-60s), and an unbounded chain of retries could eat
 * an entire tick. Attempts now stop at the budget: quality first, but the
 * tick always gets its time back.
 */
const ATTEMPT_TIMEOUT_MS = Number(process.env.LLM_ATTEMPT_TIMEOUT_MS) || 55_000;
const CALL_BUDGET_MS = Number(process.env.LLM_CALL_BUDGET_MS) || 150_000;

/**
 * Generic JSON chat over the free-provider chain (FreeLLMAPI → Groq →
 * OpenRouter → Kilo Code). Tries every discovered model until one returns
 * JSON that passes the caller's `validate` gate or the call budget runs out;
 * returns null if the whole chain fails.
 */
export async function chatJSON<T>(
  system: string,
  user: string,
  opts: { maxTokens?: number; temperature?: number; validate: (parsed: Partial<T>) => boolean },
): Promise<{ data: Partial<T>; model: string } | null> {
  const deadline = Date.now() + CALL_BUDGET_MS;
  for (const provider of providers()) {
    if (!provider.key && !provider.keyOptional) continue;
    if (providerBlocked(provider.name)) continue; // circuit open — skip
    const models = await provider.models();
    for (const model of models.slice(0, 8)) {
      if (Date.now() > deadline) {
        console.warn(`[enrich] call budget (${Math.round(CALL_BUDGET_MS / 1000)}s) exhausted — returning without synthesis`);
        return null;
      }
      try {
        const res = await fetch(provider.base, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(provider.key ? { Authorization: `Bearer ${provider.key}` } : {}),
            "HTTP-Referer": "http://localhost:3457",
            "X-Title": "Navigators Insights",
          },
          body: JSON.stringify({
            model,
            temperature: opts.temperature ?? 0.2,
            max_tokens: opts.maxTokens ?? 700,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
          }),
          signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
        });
        if (!res.ok) {
          noteProviderFailure(provider.name);
          continue; // 404 (rotated out), 429 (busy pool) → next model
        }
        const data = (await res.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        // FreeLLMAPI names the backing provider in x-routed-via — surface it
        // so the archive records which pool member actually did the work.
        const routedVia = res.headers.get("x-routed-via")?.trim();
        const content = data.choices?.[0]?.message?.content ?? "";
        const parsed = extractJson<T>(content);
        if (parsed && opts.validate(parsed)) {
          noteProviderSuccess(provider.name);
          return {
            data: parsed,
            model: routedVia
              ? `${provider.name}/${routedVia}`
              : `${provider.name}/${model}`,
          };
        }
        // Weak output → let the next model try (no breaker penalty)
      } catch {
        noteProviderFailure(provider.name);
        // try next model / provider
      }
    }
  }
  return null;
}

async function callLLM(title: string, sourceLabel: string, articleText: string): Promise<{ analysis: Partial<StoryEnrichment>; model: string } | null> {
  const userPrompt = [
    `Headline: ${title}`,
    `Source: ${sourceLabel}`,
    articleText
      ? `Article text (may be truncated):\n${articleText}`
      : "Article text unavailable — analyze from the headline alone; keep summary to 1-2 sentences and say less.",
  ].join("\n\n");

  const out = await chatJSON<StoryEnrichment>(SYSTEM_PROMPT, userPrompt, {
    maxTokens: 700,
    temperature: 0.2,
    validate: passesQualityGate,
  });
  if (!out) return null;
  return { analysis: clampEnrichment(out.data), model: out.model };
}

function deterministicFallback(story: ReportEvent): StoryEnrichment {
  const text = `${story.title} ${story.excerpt ?? ""}`.toLowerCase();
  const neg = ["breach", "layoff", "attack", "exploit", "fine", "ban", "risk", "outage", "collapse", "fraud", "shutdown", "recall"].filter((k) => text.includes(k)).length;
  const pos = ["launch", "raises", "growth", "breakthrough", "partnership", "wins", "record", "expands", "approves", "success"].filter((k) => text.includes(k)).length;
  const sentiment = neg > pos ? "negative" : pos > neg ? "positive" : "neutral";
  const hoursOld = Math.max(0, (Date.now() - story.publishedAt) / 3_600_000);
  const impactScore = Math.min(
    99,
    Math.round(
      34 +
        Math.log10((story.score ?? 0) + 10) * 9 +
        Math.max(0, 22 - hoursOld) +
        (story.excerpt ? 6 : 0),
    ),
  );
  return {
    summary: story.excerpt ? story.excerpt.slice(0, 240) : story.summary,
    keyPoints: story.ideasWorthExploring.slice(0, 3),
    significance: story.why,
    entities: story.who && story.who !== "Industry participant" ? [story.who] : [],
    sentiment,
    impactScore,
    confidence: story.excerpt ? "low" : "low",
    whatToWatch: story.whatToWatch.slice(0, 2),
    model: "deterministic",
    assessmentVersion: ASSESSMENT_VERSION,
    generatedAt: Date.now(),
  };
}

/** Analyze one story (article → LLM). Returns the enrichment, does not persist. */
export async function analyzeStory(story: ReportEvent): Promise<StoryEnrichment> {
  const articleText = await fetchArticleText(story.url);
  const llm = await callLLM(story.title, story.source, articleText);
  if (llm) {
    const a = llm.analysis;
    return {
      summary: String(a.summary ?? story.summary).slice(0, 900),
      keyPoints: (a.keyPoints ?? []).slice(0, 5).map((k) => String(k).slice(0, 220)),
      significance: String(a.significance ?? story.why).slice(0, 500),
      entities: (a.entities ?? []).slice(0, 8).map((e) => String(e).slice(0, 80)),
      sentiment: a.sentiment ?? "neutral",
      impactScore: a.impactScore ?? 50,
      confidence: articleText.length > 1200 ? (a.confidence ?? "high") : "medium",
      whatToWatch: (a.whatToWatch ?? []).slice(0, 3).map((w) => String(w).slice(0, 200)),
      model: llm.model,
      assessmentVersion: ASSESSMENT_VERSION,
      generatedAt: Date.now(),
    };
  }
  return deterministicFallback(story);
}

/** Assessments stamped before the current version get re-analyzed. */
function isStaleSchema(e: StoryEnrichment): boolean {
  return (e.assessmentVersion ?? 1) < ASSESSMENT_VERSION;
}

/**
 * Ensure a story has analysis: cached (and current schema) → return; else
 * analyze (LLM chain), persist into the archive, and return. Falls back to a
 * deterministic enrichment if every provider fails, so callers always get a
 * result.
 */
export async function ensureEnriched(story: ReportEvent): Promise<StoryEnrichment> {
  if (story.enrichment && !isStaleSchema(story.enrichment)) return story.enrichment;
  const enrichment = await analyzeStory(story);
  await updateStoryEnrichment(story.id, enrichment);
  return enrichment;
}

/**
 * Background pass: analyze the newest stories that lack enrichment, plus
 * bounded re-runs of assessments stamped with an older ASSESSMENT_VERSION
 * (re-run policy: only stories in the newest 80 are refreshed, so a version
 * bump converges over a few ticks instead of re-billing the whole archive).
 * Called by the autonomous scheduler after each ingest.
 */
export async function enrichTopStories(limit = 6): Promise<number> {
  const stories = (await readArchiveStories())
    .slice(0, 80)
    .filter((s) => !s.enrichment || isStaleSchema(s.enrichment))
    .slice(0, limit);
  let done = 0;
  for (const story of stories) {
    try {
      await ensureEnriched(story);
      done += 1;
    } catch {
      // keep going — next tick retries
    }
  }
  return done;
}
