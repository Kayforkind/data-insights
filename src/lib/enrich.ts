import { SOURCES, type ReportEvent, type StoryEnrichment } from "./types";
import { updateStoryEnrichment, readArchiveStories } from "./storyArchive";
import { isCloudRuntime, normalizeGatewayBase } from "./freellm";
import { isBoilerplateAssessment, isRealAssessment } from "./rights";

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
export const ASSESSMENT_VERSION = 6;

/**
 * Which capability of the provider chain wrote an assessment.
 *
 * `ASSESSMENT_VERSION` covers the prompt and the schema: change either and old
 * results are re-analyzed. It cannot see the *chain*, which is the other half
 * of whether a story got analyzed at all — a week of 429s, a breaker tripped by
 * rate limits, or a catalog full of prose-writers all produce stubs stamped
 * with a perfectly current `assessmentVersion`. The old rule then held those
 * stubs for six hours after the chain was fixed, so the board showed "From the
 * publisher" for stories we could have analyzed on the next tick. Bump this
 * when a fix changes what the chain can answer.
 */
export const CHAIN_VERSION = 2;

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
  "You are a veteran beat reporter, cross-domain analyst, and product strategy editor writing a deep, evidence-backed intelligence dossier — concrete, skeptical, transparent about what evidence was examined, zero fluff.",
  "Dissect stories across EVERY human domain — technology, financial markets, government policy, cybercrime/frauds/scams & user safety, insurance & real-world industries (supply chain, manufacturing, retail, healthcare ops, housing), stars/galaxies/cosmos & scientific discoveries, and religions/faith/cultural events.",
  "For every story, uncover: (a) the acute friction, gap, or shift underneath the headline, (b) the exact people, communities, consumers, policyholders, researchers, or industries affected, (c) the concrete safety/trust/cost/operational risk vector, and (d) the sharpest non-obvious product, service, creator, or operator opportunity wedge.",
  HOUSE_VOICE,
  "Given the current UTC date, a headline, optional publisher feed teaser, cross-source corroboration, and article text, respond with ONLY compact JSON (no markdown fences):",
  '{"summary": "4-6 substantive sentences giving the full factual story: who did what, concrete figures, specs, policy/industry/scientific mechanics, timelines, and immediate context", "whatWeLookedAt": ["3-4 specific evidence items examined to reach this assessment — e.g. named primary filing/release/agency alert/observatory finding/repo, concrete metrics/figures, cross-outlet corroboration, or practitioner/community reaction"], "keyPoints": ["4-5 concrete factual takeaways — numbers, mechanisms, affected groups, scope, or tradeoffs"], "significance": "3-4 sharp sentences on why this matters over the next 90 days — name who specifically wins, loses, or faces new friction and what build/buy/policy/safety/defend decision shifts", "whyItCouldSucceedOrMatter": "2-3 direct sentences assessing real-world viability and impact: why this initiative, discovery, policy shift, or market move changes behavior — and the single biggest friction point or bottleneck underneath it", "riskAngle": "1-2 crisp sentences naming the concrete 90-day operational, fraud/user-safety, insurance/liability, regulatory, dependency, or competitive risk", "opportunityAngle": "1-2 crisp sentences naming the strongest domain-authentic product wedge, safety shield, industry workflow tool, community/event utility, or creator/data opportunity", "builderMove": "1 concrete, practical headline action a founder, operator, safety lead, or creator should take right now", "actionChecklist": ["Step 1: immediate verification, safety check, or audit to run today", "Step 2: concrete benchmark, stakeholder/buyer check, or prototype spike to run this week", "Step 3: 30-day build, defense, or positioning move"], "entities": ["companies, people, agencies, observatories, institutions, orgs"], "sentiment": "positive"|"neutral"|"negative" for operators and consumers, "impactScore": 0-100 integer for how strongly this should register on an intelligence radar, "confidence": "high" if the article text was substantive else "medium" if a feed teaser was present else "low", "whatToWatch": ["2-3 specific verifiable follow-up milestones, releases, advisories, votes, benchmarks, discoveries, or filings to monitor"]}',
  "Never reproduce long verbatim passages from the article — synthesize in your own words.",
  "When cross-source corroboration is provided, synthesize the combined factual picture across outlets without inventing unstated details.",
].join(" ");

interface Provider {
  name: string;
  base: string;
  key: string | undefined;
  /** True only where a keyless request can succeed (FreeLLMAPI's local Docker router). */
  keyOptional?: boolean;
  models: () => Promise<string[]>;
}

/**
 * Model catalogs are catalogs of *everything* a provider serves, and the
 * completion endpoint only takes a fraction of them. Groq's own list leads
 * with text-to-speech and prompt-guard models, and its "llama" ids include
 * two guard classifiers — so a chain that takes the first eight entries burns
 * its whole budget posting journalism at models that cannot read it, and (in
 * the worst case) stores a guard model's output as our assessment. Filtering
 * by what a model *is* beats hoping the catalog is ordered helpfully.
 */
const NON_CHAT = /whisper|tts|speech|audio|orpheus|prompt-guard|guard|safeguard|moderation|embed|rerank|dall|stable-diffusion|flux|clip-v|lyria|musicgen/i;

/** True when a catalog id is a text model we can ask to write JSON. */
export function isChatModel(id: string): boolean {
  return !NON_CHAT.test(id);
}

/**
 * What a failure means. This distinction is the difference between a chain
 * that works and one that disables itself: a free pool answers 429 for most
 * of the day, and counting those as provider outages put the only healthy
 * provider in a five-minute penalty box — after which every story fell back
 * to the deterministic stub.
 *
 *   model    this model is busy, gone, or off-limits → rotate, cool it down,
 *            and leave the provider's reputation alone
 *   provider the provider itself is unwell (5xx) → count it toward the breaker
 */
export function classifyHttpFailure(status: number): "model" | "provider" {
  if (status >= 500) return "provider";
  return "model";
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

/**
 * Kilo Code's AI gateway, whose free rows are the only ones a free key may
 * call: a paid id answers 401 PAID_MODEL_AUTH_REQUIRED, which reads like a
 * broken provider when the model was simply never ours to use. Discovered
 * live because its free pool rotates, with one alias kept as a floor so a
 * catalog hiccup cannot take the provider out of the chain entirely.
 */
let kiloAuthRejectedUntil = 0;

async function kiloModels(apiKey: string): Promise<string[]> {
  if (Date.now() < kiloAuthRejectedUntil) return [];
  const discovered = await cachedModels("kilocode", async () => {
    try {
      const res = await fetch("https://api.kilo.ai/api/gateway/models", {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 401 || res.status === 403) {
        kiloAuthRejectedUntil = Date.now() + 6 * 3_600_000;
        return [];
      }
      if (!res.ok) return [];
      const data = (await res.json()) as { data?: { id: string }[] };
      return freeKiloModels((data.data ?? []).map((m) => m.id));
    } catch {
      return [];
    }
  });
  if (Date.now() < kiloAuthRejectedUntil) return [];
  return discovered.length > 0 ? discovered : ["kilo-auto/free"];
}

/**
 * Which of Kilo's catalog ids a free key may actually call, best first.
 *
 * The free rows are `:free` suffixed plus the `kilo-auto/*` aliases, and the
 * automatic alias leads because it picks a healthy pool member for us. A paid
 * id is worse than useless here: it answers 401 PAID_MODEL_AUTH_REQUIRED.
 */
export function freeKiloModels(ids: readonly string[]): string[] {
  const free = ids.filter((id) => /:free$/.test(id) || id.startsWith("kilo-auto/")).filter(isChatModel);
  const prefer = [
    /^kilo-auto\/free$/, /^kilo-auto\//, /nemotron.*ultra/i, /nemotron.*super/i,
    /deepseek/i, /qwen/i, /glm/i, /gemini/i, /llama/i,
  ];
  const picked: string[] = [];
  for (const re of prefer) {
    const hit = free.find((id) => re.test(id) && !picked.includes(id));
    if (hit) picked.push(hit);
  }
  return [...picked, ...free.filter((id) => !picked.includes(id))];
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
      const free = (data.data ?? [])
        .map((m) => m.id)
        .filter((id) => id.endsWith(":free"))
        .filter(isChatModel);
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

/**
 * Addresses only the machine that made the request can reach. A cloud
 * deployment can never use one — Cloudflare's `global_fetch_strictly_public`
 * refuses it outright — so on a cloud runtime a loopback base is not a
 * preference, it is a guaranteed-dead first provider in the chain.
 */
export function isPrivateAddress(url: string): boolean {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  if (!host) return false;
  return (
    host === "localhost" ||
    host === "::1" ||
    host === "[::1]" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^169\.254\./.test(host)
  );
}

/**
 * Which FreeLLMAPI endpoint to use. An explicit override wins — unless it is
 * a private address on a cloud runtime, where it cannot possibly resolve to
 * anything; in that case the public tunnel is the only honest answer, and the
 * caller is warned rather than left with a chain that silently never fires.
 */
export function resolveFreeLlmBase(override: string | undefined, cloud: boolean): string {
  const configured = override?.trim();
  if (configured) {
    if (!(cloud && isPrivateAddress(configured))) return configured;
    console.warn(
      "[enrich] FREELLMAPI_BASE_URL points at a private address, which a cloud runtime cannot reach — using the public tunnel instead",
    );
  }
  return cloud ? FREELLMAPI_CLOUD : FREELLMAPI_LOCAL;
}

/**
 * The chat-completions URL, from whatever shape the operator configured.
 *
 * The variable is called a *base* but was consumed as a complete endpoint, and
 * the tunnel's own web UI answers `200 text/html` on `/` and `/v1` — so a
 * value one path segment short (say `https://host/v1`, which reads perfectly
 * correct) made every request "answer HTML" and dropped the first provider
 * out of the chain, in production, silently. Callers now ask for the endpoint
 * they need instead of trusting the value's shape.
 */
export function normalizeChatUrl(configured: string | undefined): string | undefined {
  const base = normalizeGatewayBase(configured);
  return base ? `${base}/chat/completions` : undefined;
}

function freellmapiBase(): string {
  const resolved = resolveFreeLlmBase(
    process.env.FREELLMAPI_CHAT_URL ?? process.env.FREELLMAPI_BASE_URL,
    isCloudRuntime(),
  );
  return normalizeChatUrl(resolved) ?? resolved;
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
        .filter((id) => /llama|qwen|gpt-oss|kimi|glm/i.test(id))
        // "llama" also matches llama-prompt-guard; "gpt-oss" matches the
        // safeguard classifier. Neither writes a brief.
        .filter(isChatModel);
      // Quality-ordered, not alphabetical: the chain tries the strongest
      // reasoning models first and only falls downward.
      const prefer = [
        /kimi-k2/i, /gpt-oss-120b/i, /llama-4|llama4/i, /qwen.*3\.?\d*b?/i,
        /maverick/i, /scout/i, /gpt-oss/i, /qwen/i, /glm/i, /llama-?\.?3/i,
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
 * Cooldowns, at both levels.
 *
 *   MODEL    a rate-limited model is skipped for a minute; a model that no
 *            longer exists (404) for ten — it will not come back this shift
 *   PROVIDER a shared account quota is throttled for a minute, and its other
 *            models are not worth posting to either
 *
 * The distinction matters for cost and honesty: a free pool answers 429 for
 * every model it serves, so trying all twelve to learn the same thing is
 * eleven wasted requests, and cooling all twelve individually made the *next*
 * story find an empty chain and bail instantly.
 */
const MODEL_COOLDOWN_MS = 60_000;
const GONE_COOLDOWN_MS = 10 * 60_000;
const PROVIDER_THROTTLE_MS = 60_000;

/**
 * A misconfigured provider is not an outage. A wrong base URL or a missing key
 * answers every request identically forever, so it is benched longer than a
 * quota — and visibly, because "freellmapi is serving HTML" is a config bug
 * with a config fix, not a reason to keep firing doomed requests per story.
 */
const MISCONFIG_COOLDOWN_MS = 10 * 60_000;

const modelCooldown = new Map<string, number>();
const providerThrottle = new Map<string, number>();
const providerMisconfigured = new Map<string, number>();

function cooling(until: number | undefined, now = Date.now()): boolean {
  return until !== undefined && until > now;
}

export function modelCooling(key: string, now = Date.now()): boolean {
  const until = modelCooldown.get(key);
  if (until !== undefined && until <= now) modelCooldown.delete(key);
  return cooling(until, now);
}

function noteModelCooling(key: string, ms: number): void {
  modelCooldown.set(key, Date.now() + ms);
}

/**
 * Models that answer *badly* rather than briefly.
 *
 * A 429 is a quota and clears itself. A model that takes 55s and times out, or
 * that answers 2,800 characters of prose without a JSON object in it, will do
 * the same thing on the next story — and with twelve models per provider it is
 * re-attempted on every single story, in catalog order, before the chain
 * reaches the one that works. One story in production spent seven attempts
 * this way, a third of the whole call budget spent on a model that was never
 * going to answer.
 *
 * So malformed and slow answers accumulate strikes and, at the limit, the
 * model is benched for the shift — like a 404, but for behaviour rather than
 * existence. Two strikes, not one: free pools hiccup, and a good model must
 * not be dropped for one bad roll.
 */
const MODEL_STRIKE_LIMIT = 2;
const BAD_MODEL_COOLDOWN_MS = 10 * 60_000;
const modelStrikes = new Map<string, number>();
const modelBenchNote = new Map<string, string>();

export function noteModelStrike(key: string, why: string): void {
  const strikes = (modelStrikes.get(key) ?? 0) + 1;
  if (strikes < MODEL_STRIKE_LIMIT) {
    modelStrikes.set(key, strikes);
    return;
  }
  modelStrikes.delete(key);
  modelBenchNote.set(key, why);
  noteModelCooling(key, BAD_MODEL_COOLDOWN_MS);
  trace(`${key} benched 10 min — ${why}`);
}

/** Which models are out of the running and for how long — for /api/admin/llm-probe. */
export function benchedModels(now = Date.now()): { key: string; forMs: number; reason: string }[] {
  return [...modelCooldown.entries()]
    .filter(([, until]) => until > now)
    .map(([key, until]) => ({
      key,
      forMs: until - now,
      reason: modelBenchNote.get(key) ?? "recently refused",
    }))
    .sort((a, b) => b.forMs - a.forMs);
}

/**
 * Put the model that answered last time at the front of the catalog.
 *
 * Free pools lead with models that cannot follow the JSON contract, so the
 * chain walks a fixed list per story and re-discovers the working model every
 * time. Remembering it turns a seven-attempt story into a one-attempt story
 * for the rest of the isolate's life. Pure, and order is the only thing it
 * changes — a benched favourite is skipped by the loop and the catalog resumes.
 */
export function promoteModel(models: string[], lastGood: string | undefined): string[] {
  if (!lastGood) return models;
  const at = models.indexOf(lastGood);
  if (at <= 0) return models;
  return [lastGood, ...models.slice(0, at), ...models.slice(at + 1)];
}

const lastGoodModel = new Map<string, string>();

/**
 * The provider's account is rate-limited, not broken — a minute by default,
 * or however long its own `retry-after` asks for. A quota that resets at a
 * stated time is not improved by retrying before it.
 */
function noteProviderThrottled(name: string, ms = PROVIDER_THROTTLE_MS): void {
  providerThrottle.set(name, Date.now() + Math.max(PROVIDER_THROTTLE_MS, ms));
  providerMetrics()[name].throttled += 1;
}

function noteProviderMisconfigured(name: string): void {
  providerMisconfigured.set(name, Date.now() + MISCONFIG_COOLDOWN_MS);
  providerMetrics()[name].misconfigured += 1;
  console.warn(
    `[enrich] provider ${name} served HTML, not an API — benched for 10 min (check its base URL and key)`,
  );
}

/** Out of the running right now: outage, quota, or a broken configuration. */
function providerCooling(name: string, now = Date.now()): boolean {
  return (
    providerBlocked(name, now) ||
    cooling(providerThrottle.get(name), now) ||
    cooling(providerMisconfigured.get(name), now)
  );
}

/** Cap on a provider's own retry-after — a bad header must not bench it for hours. */
const MAX_HONORED_RETRY_MS = 15 * 60_000;

/**
 * How long a 429 asked us to wait, in ms, or null when it did not say. Groq
 * reports an exhausted daily token quota here (347s, then 88s as the window
 * rolled), and a flat 60s cooldown against it just re-hammers a pool that has
 * already told us exactly when it will be ready.
 */
export function retryAfterMs(res: Response): number | null {
  const raw = res.headers.get("retry-after")?.trim();
  if (!raw) return null;
  const seconds = Number(raw);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(seconds * 1000, MAX_HONORED_RETRY_MS);
  }
  const at = Date.parse(raw);
  if (Number.isFinite(at)) return Math.min(Math.max(0, at - Date.now()), MAX_HONORED_RETRY_MS);
  return null;
}

/**
 * True when a response body is a web page rather than an API answer — a
 * login screen, a tunnel's error page, a marketing site at the wrong host.
 */
export function looksLikeHtml(body: string): boolean {
  return /^\s*<(!doctype|html)/i.test(body);
}

/**
 * Cumulative provider counters for observability (/api/metrics). Lives on
 * globalThis so the instrumentation bundle and route bundles share one truth.
 */
export interface ProviderMetric {
  success: number;
  failure: number;
  breakerTrips: number;
  /** Times the provider's account answered "you are over your limit". */
  throttled: number;
  /** Times it answered HTML or unparseable JSON instead of an API response. */
  misconfigured: number;
  lastUsedAt: number;
}

export function providerMetrics(): Record<string, ProviderMetric> {
  const g = globalThis as { __diProviderMetrics?: Record<string, ProviderMetric> };
  g.__diProviderMetrics ??= {};
  for (const p of providers()) {
    g.__diProviderMetrics[p.name] ??= {
      success: 0,
      failure: 0,
      breakerTrips: 0,
      throttled: 0,
      misconfigured: 0,
      lastUsedAt: 0,
    };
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
      // The local Docker router accepts unauthenticated requests; the public
      // tunnel does not — asked keyless it answers 401 "Invalid API key", and
      // in a Cloudflare deploy it served an HTML page instead. Either way a
      // keyless tunnel is a guaranteed-doomed first request in every chain, so
      // it is skipped and named rather than fired at on each story.
      keyOptional: !isCloudRuntime(),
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
      // api.kilocode.ai serves Kilo Code's marketing site — every request to
      // it, /models included, came back as an HTML 404 page. The gateway is on
      // api.kilo.ai, and its hardcoded ids (claude-sonnet, gemini-flash) are
      // paid models that answer 401 for a free key.
      name: "kilocode",
      base: "https://api.kilo.ai/api/gateway/chat/completions",
      key: process.env.KILOCODE_API_KEY,
      models: () =>
        process.env.KILOCODE_API_KEY
          ? kiloModels(process.env.KILOCODE_API_KEY)
          : Promise.resolve([]),
    },
  ];
}

/**
 * Hard-paywalled or WAF-blocked hosts whose RSS feed summaries are already clean
 * and whose full HTML endpoints consistently answer 403/timeout from cloud IPs.
 */
const SKIP_ARTICLE_SCRAPE_HOSTS = new Set([
  "seekingalpha.com",
  "wsj.com",
  "ft.com",
  "bloomberg.com",
  "barrons.com",
  "economist.com",
  "reddit.com",
  "x.com",
  "twitter.com",
]);

/** Extract the article's readable text (never stored — analysis input only). */
export async function fetchArticleText(url: string, max = 6000): Promise<string> {
  if (!url.startsWith("http")) return "";
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    if (SKIP_ARTICLE_SCRAPE_HOSTS.has(host)) return "";
  } catch {
    return "";
  }
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html" },
      redirect: "follow",
      signal: AbortSignal.timeout(9_000),
    });
    if (!res.ok) return "";
    const raw = (await res.text()).slice(0, 400_000);
    const strip = (html: string) =>
      html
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

    // Prefer <article> or <main> so navigation menus and cookie banners don't fill the window.
    const articleMatch = raw.match(/<article\b[\s\S]*?<\/article>/i);
    const mainMatch = !articleMatch ? raw.match(/<main\b[\s\S]*?<\/main>/i) : null;
    const focused = articleMatch ? strip(articleMatch[0]) : mainMatch ? strip(mainMatch[0]) : "";
    const text = focused.length >= 350 ? focused : strip(raw);
    if (text.length < 160) return "";
    if (
      text.length < 400 &&
      /enable javascript and cookies|just a moment\.\.\.|accept all cookies to continue/i.test(
        text.slice(0, 300),
      )
    ) {
      return "";
    }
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
  return qualityGateReason(a) === null;
}

/**
 * Which clause of the gate a model's answer failed, or null when it passed.
 *
 * The gate is why a perfectly reachable provider still leaves a story stubbed:
 * the chain answered, the answer was counted as "no usable JSON", and the next
 * tick repeats it. Naming the clause turns "the chain is broken" into "the
 * model wrote 44 characters against a 60-character minimum".
 */
export function qualityGateReason(a: Partial<StoryEnrichment>): string | null {
  if (typeof a.summary !== "string") return "summary missing";
  const summaryLen = a.summary.trim().length;
  if (summaryLen < 60) return `summary ${summaryLen} chars (<60)`;
  if (!Array.isArray(a.keyPoints)) return "keyPoints missing";
  if (a.keyPoints.length < 2) return `keyPoints ${a.keyPoints.length} (<2)`;
  if (a.significance != null && typeof a.significance !== "string") {
    return "significance not a string";
  }
  if (a.builderMove != null && typeof a.builderMove !== "string") {
    return "builderMove not a string";
  }
  if (a.riskAngle != null && typeof a.riskAngle !== "string") {
    return "riskAngle not a string";
  }
  if (a.opportunityAngle != null && typeof a.opportunityAngle !== "string") {
    return "opportunityAngle not a string";
  }
  if (a.whyItCouldSucceedOrMatter != null && typeof a.whyItCouldSucceedOrMatter !== "string") {
    return "whyItCouldSucceedOrMatter not a string";
  }
  if (a.whatWeLookedAt != null && !Array.isArray(a.whatWeLookedAt)) {
    return "whatWeLookedAt not an array";
  }
  if (a.actionChecklist != null && !Array.isArray(a.actionChecklist)) {
    return "actionChecklist not an array";
  }
  if (isBoilerplateAssessment(a)) {
    return "boilerplate or unavailable-text meta-refusal";
  }
  return null;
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
 * How many models to try per provider. Eight was too few once throttling is
 * per model: a busy free pool answered 429 for all eight and the provider was
 * written off for having a full catalog of healthy models.
 */
const MODELS_PER_PROVIDER = 12;

/**
 * Per-attempt trace. "Why did this story fall back to the stub?" is otherwise
 * unanswerable from outside the worker — the counters on /api/metrics live in
 * one isolate and the chain is otherwise silent.
 *
 * Every line is kept in a bounded ring buffer that /api/admin/llm-probe reads,
 * so the question is answerable in one request instead of by tailing the
 * worker's logs around a scheduled tick; LLM_DEBUG=1 mirrors it to the console.
 */
const ATTEMPT_LOG_LIMIT = 80;
const attemptLog: { at: number; message: string }[] = [];

function trace(message: string): void {
  attemptLog.push({ at: Date.now(), message });
  if (attemptLog.length > ATTEMPT_LOG_LIMIT) {
    attemptLog.splice(0, attemptLog.length - ATTEMPT_LOG_LIMIT);
  }
  if (process.env.LLM_DEBUG === "1") console.log(`[enrich] ${message}`);
}

/** The chain's black box: the most recent attempts, oldest first. */
export function recentAttempts(): { at: number; message: string }[] {
  return [...attemptLog];
}

/**
 * How large an answer we will pay for when a model needs room to think.
 *
 * The assessment itself is ~90 words. The rest of this allowance exists
 * because a reasoning model's <think> preamble is charged to the same cap as
 * the answer: qwen3.6-27b spent 700 tokens thinking, wrote 2,881 characters,
 * and reported finish_reason "length" without reaching a single brace. Read as
 * "the model can't do JSON", that cost a strike, a ten-minute bench, and an
 * attempt on every story — the cap was ours, the failing was ours.
 */
const MAX_ANSWER_TOKENS = Number(process.env.LLM_MAX_ANSWER_TOKENS) || 2400;

/**
 * Why a model's answer could not be used, in the words the bench records.
 * Three different failures read identically from outside the worker — "no
 * assessment" — and they have three different fixes, so the strike names which
 * one it was. Pure, so the wording cannot drift from the conditions.
 */
export function unusableReason(answer: { content: string; finish: string }): string {
  if (!answer.content) return "returns empty content";
  if (answer.finish === "length") return "never reaches the JSON in its allowance";
  return "answers without usable JSON";
}

type ModelAnswer =
  | { kind: "answered"; content: string; finish: string; routedVia?: string }
  | { kind: "unreadable"; bytes: number }
  | { kind: "http"; status: number; retryAfterMs: number | null }
  | { kind: "page" }
  | { kind: "transport"; error: unknown };

/**
 * One request to one model, reduced to what the policy layer needs to decide
 * anything: did the endpoint answer at all, what did it say, and — the case
 * that was costing the most — did it stop because of us rather than because of
 * itself? `finish` is carried out for exactly that last question.
 */
async function askModel(
  provider: Provider,
  model: string,
  system: string,
  user: string,
  maxTokens: number,
  temperature: number,
): Promise<ModelAnswer> {
  let res: Response;
  let body: string;
  try {
    res = await fetch(provider.base, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(provider.key ? { Authorization: `Bearer ${provider.key}` } : {}),
        "HTTP-Referer": "https://insights.navigatorslab.com",
        "X-Title": "Navigators Insights",
      },
      body: JSON.stringify({
        model,
        temperature,
        max_tokens: maxTokens,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
    });
    if (!res.ok) {
      return { kind: "http", status: res.status, retryAfterMs: retryAfterMs(res) };
    }
    body = await res.text();
  } catch (error) {
    return { kind: "transport", error };
  }
  if (looksLikeHtml(body)) return { kind: "page" };
  let data: { choices?: { message?: { content?: string }; finish_reason?: string }[] };
  try {
    data = JSON.parse(body) as typeof data;
  } catch {
    return { kind: "unreadable", bytes: body.length };
  }
  // FreeLLMAPI names the backing provider in x-routed-via — surface it so the
  // archive records which pool member actually did the work.
  const choice = data.choices?.[0];
  return {
    kind: "answered",
    content: choice?.message?.content ?? "",
    finish: choice?.finish_reason ?? "",
    routedVia: res.headers.get("x-routed-via")?.trim() || undefined,
  };
}

/**
 * Generic JSON chat over the free-provider chain (FreeLLMAPI → Groq →
 * OpenRouter → Kilo Code). Tries every discovered model until one returns
 * JSON that passes the caller's `validate` gate or the call budget runs out;
 * returns null if the whole chain fails.
 */
export async function chatJSON<T>(
  system: string,
  user: string,
  opts: {
    maxTokens?: number;
    temperature?: number;
    /** Wall-clock for this whole chain (default CALL_BUDGET_MS). A caller that
     * shares its request with other work passes what it can actually afford. */
    budgetMs?: number;
    validate: (parsed: Partial<T>) => boolean;
  },
): Promise<{ data: Partial<T>; model: string } | null> {
  const deadline = Date.now() + (opts.budgetMs ?? CALL_BUDGET_MS);
  for (const provider of providers()) {
    if (!provider.key && !provider.keyOptional) continue;
    if (providerCooling(provider.name)) {
      trace(`${provider.name} skipped — cooling down or throttled`);
      continue;
    }
    // Promote before capping: the model that worked last time must survive the
    // cut even when the catalog lists it past the twelfth row.
    const models = promoteModel(
      (await provider.models()).filter(isChatModel),
      lastGoodModel.get(provider.name),
    ).slice(0, MODELS_PER_PROVIDER);
    if (models.length === 0) trace(`${provider.name} skipped — no chat models in its catalog`);
    let throttledInARow = 0;
    modelLoop: for (const model of models) {
      const cooldownKey = `${provider.name}/${model}`;
      if (modelCooling(cooldownKey)) continue; // recently refused — next model
      if (Date.now() > deadline) {
        console.warn(`[enrich] call budget (${Math.round(CALL_BUDGET_MS / 1000)}s) exhausted — returning without synthesis`);
        return null;
      }

      const temperature = opts.temperature ?? 0.2;
      const cap = opts.maxTokens ?? 700;
      let answer = await askModel(provider, model, system, user, cap, temperature);

      // An answer cut off at our own cap is retried once with room to finish,
      // before any of this is counted as the model's fault. Only when it is
      // also unusable: a model that spent its allowance thinking and never
      // reached the JSON is the case worth paying for twice, and the case that
      // was silently benching healthy free models.
      if (
        answer.kind === "answered" &&
        answer.finish === "length" &&
        !extractJson<T>(answer.content) &&
        cap < MAX_ANSWER_TOKENS &&
        Date.now() < deadline
      ) {
        const bigger = Math.min(MAX_ANSWER_TOKENS, cap * 3);
        trace(
          `${provider.name}/${model} cut off at the ${cap}-token cap mid-answer — retrying with ${bigger}`,
        );
        answer = await askModel(provider, model, system, user, bigger, temperature);
      }

      if (answer.kind === "transport") {
        const kind = answer.error instanceof Error ? answer.error.name : "error";
        trace(
          `${provider.name}/${model} threw ${kind}: ${
            answer.error instanceof Error ? answer.error.message.slice(0, 80) : ""
          }`,
        );
        // A model that is too slow to answer is a model problem, not an
        // outage: striking it stops it being re-attempted on every story,
        // while the provider's breaker stays reserved for endpoints that are
        // genuinely unreachable (and whose other models would fail too).
        if (kind === "TimeoutError" || kind === "AbortError") {
          noteModelStrike(cooldownKey, "too slow to answer");
        } else {
          noteProviderFailure(provider.name);
        }
        continue;
      }

      if (answer.kind === "page") {
        trace(
          `${provider.name}/${model} answered HTML, not an API — wrong base URL or key for this provider`,
        );
        noteProviderMisconfigured(provider.name);
        break modelLoop; // its siblings share the same base URL and key
      }

      if (answer.kind === "http") {
        trace(`${provider.name}/${model} HTTP ${answer.status}`);
        if (answer.status === 401 || answer.status === 403) {
          if (provider.name === "kilocode") {
            kiloAuthRejectedUntil = Date.now() + 6 * 3_600_000;
          }
          noteProviderMisconfigured(provider.name);
          break modelLoop; // sibling models share the same rejected API key
        }
        if (classifyHttpFailure(answer.status) === "provider") {
          noteProviderFailure(provider.name);
          continue;
        }
        if (answer.status === 429) {
          // A free pool's quota is per account, so the next model will say
          // the same thing: cool this model, and give up on its siblings
          // after the second refusal. When the provider states when its
          // quota resets, believe it rather than retrying into it.
          const wait = answer.retryAfterMs ?? MODEL_COOLDOWN_MS;
          noteModelCooling(cooldownKey, Math.max(wait, MODEL_COOLDOWN_MS));
          throttledInARow += 1;
          if (throttledInARow >= 2) {
            noteProviderThrottled(provider.name, wait);
            break modelLoop;
          }
          continue;
        }
        // Gone or forbidden: this model will not come back this shift, but
        // its siblings are worth trying.
        noteModelCooling(cooldownKey, GONE_COOLDOWN_MS);
        continue;
      }

      if (answer.kind === "unreadable") {
        trace(`${provider.name}/${model} answered unparseable JSON (${answer.bytes} bytes)`);
        continue;
      }

      const parsed = extractJson<T>(answer.content);
      if (parsed && opts.validate(parsed)) {
        noteProviderSuccess(provider.name);
        lastGoodModel.set(provider.name, model);
        trace(`${provider.name}/${model} OK — ${answer.content.length} chars, passed the gate`);
        return {
          data: parsed,
          model: answer.routedVia
            ? `${provider.name}/${answer.routedVia}`
            : `${provider.name}/${model}`,
        };
      }
      // Weak output → let the next model try (no breaker penalty)
      trace(
        parsed
          ? `${provider.name}/${model} answered but failed the gate: ${qualityGateReason(parsed) ?? "unstated"}`
          : `${provider.name}/${model} returned ${answer.content ? `${answer.content.length} chars, no usable JSON` : "empty content"}`,
      );
      // A model that cannot produce JSON is worth a strike so the chain stops
      // paying for it on every story — but only when the fault is its own. An
      // answer still cut off at the wider cap is the model never reaching the
      // JSON, which is a real habit and worth the bench.
      if (!parsed) {
        noteModelStrike(cooldownKey, unusableReason(answer));
      }
    }
  }
  return null;
}

const CORROBORATION_STOPWORDS = new Set([
  "with", "from", "that", "this", "into", "over", "after", "amid", "will",
  "says", "said", "report", "reports", "news", "new", "more", "than", "their",
  "about", "first", "users",
]);
const CORROBORATION_WINDOW_MS = 72 * 3_600_000;

function corroborationTokens(title: string): Set<string> {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !CORROBORATION_STOPWORDS.has(w));
  return new Set(words);
}

/**
 * Assemble multi-source corroboration context from `story.alsoOn` and parallel
 * cross-source stories in the recent 72-hour window so LLM assessments capture
 * the combined picture across outlets instead of a single teaser in isolation.
 */
export function buildCorroborationContext(
  story: ReportEvent,
  pool: readonly ReportEvent[] = [],
): string | undefined {
  const lines: string[] = [];
  const alsoOnLabels = (story.alsoOn ?? [])
    .filter((s) => s !== story.source)
    .map((s) => SOURCES[s]?.label ?? s);
  if (alsoOnLabels.length > 0) {
    lines.push(`Corroborated across outlets: ${alsoOnLabels.join(", ")}.`);
  }

  if (pool.length > 0) {
    const baseTokens = corroborationTokens(story.title);
    const hasSpecificWho = Boolean(
      story.who && story.who.trim().length >= 3 && story.who !== "Industry participant",
    );
    const matched: ReportEvent[] = [];
    for (const cand of pool) {
      if (cand.id === story.id || cand.source === story.source) continue;
      if (Math.abs(cand.publishedAt - story.publishedAt) > CORROBORATION_WINDOW_MS) continue;
      let sharedTokens = 0;
      if (baseTokens.size > 0) {
        const candTokens = corroborationTokens(cand.title);
        for (const t of baseTokens) {
          if (candTokens.has(t)) sharedTokens += 1;
        }
      }
      const sameWho = hasSpecificWho && cand.who === story.who;
      if (sharedTokens >= 2 || sameWho) {
        matched.push(cand);
        if (matched.length >= 3) break;
      }
    }
    for (const m of matched) {
      const label = SOURCES[m.source]?.label ?? m.source;
      const snippet = m.excerpt ? ` — ${m.excerpt.slice(0, 180)}` : "";
      lines.push(`- [${label}] ${m.title}${snippet}`);
    }
  }

  return lines.length > 0 ? lines.join("\n") : undefined;
}

async function callLLM(
  title: string,
  sourceLabel: string,
  articleText: string,
  excerpt?: string,
  budgetMs?: number,
  corroboration?: string,
): Promise<{ analysis: Partial<StoryEnrichment>; model: string } | null> {
  const todayUtc = new Date().toISOString().slice(0, 10);
  const userPrompt = [
    `Current UTC date: ${todayUtc}`,
    `Headline: ${title}`,
    `Source: ${sourceLabel}`,
    excerpt ? `Publisher feed teaser: ${excerpt}` : null,
    corroboration ? `Cross-source corroboration & parallel angles:\n${corroboration}` : null,
    articleText
      ? `Article text (may be truncated):\n${articleText}`
      : excerpt
        ? "Full article text unavailable — synthesize strictly from the headline and publisher feed teaser above without inventing extra facts."
        : "Article text unavailable — analyze from the headline alone; keep summary factual and state clearly what is confirmed vs unknown.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const out = await chatJSON<StoryEnrichment>(SYSTEM_PROMPT, userPrompt, {
    maxTokens: 1400,
    temperature: 0.2,
    budgetMs,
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
    chainVersion: CHAIN_VERSION,
    generatedAt: Date.now(),
  };
}

/** Analyze one story (article → LLM). Returns the enrichment, does not persist.
 * `budgetMs` bounds the whole chain so a caller sharing its request with other
 * work (the tick owes the site its trends boards) can pass what it can afford. */
export async function analyzeStory(
  story: ReportEvent,
  budgetMs?: number,
  pool?: readonly ReportEvent[],
): Promise<StoryEnrichment> {
  const articleText = await fetchArticleText(story.url);
  // Recorded with the attempt it belongs to: a headline-only prompt is held to
  // the same gate as a full article, and that difference explains many falls.
  trace(`article for "${story.title.slice(0, 64)}" → ${articleText.length} chars of text`);
  const sourceLabel = SOURCES[story.source]?.label ?? story.source;
  const corroboration = buildCorroborationContext(story, pool);
  const llm = await callLLM(
    story.title,
    sourceLabel,
    articleText,
    story.excerpt,
    budgetMs,
    corroboration,
  );
  if (llm) {
    const a = llm.analysis;
    const rawMove = typeof a.builderMove === "string" ? a.builderMove.trim().slice(0, 320) : "";
    const rawRisk = typeof a.riskAngle === "string" ? a.riskAngle.trim().slice(0, 420) : "";
    const rawOpp = typeof a.opportunityAngle === "string" ? a.opportunityAngle.trim().slice(0, 420) : "";
    const rawWhySucceed =
      typeof a.whyItCouldSucceedOrMatter === "string"
        ? a.whyItCouldSucceedOrMatter.trim().slice(0, 650)
        : "";
    const rawEvidence = Array.isArray(a.whatWeLookedAt)
      ? a.whatWeLookedAt
          .map((item) => String(item ?? "").trim().slice(0, 240))
          .filter((item) => item.length > 0)
          .slice(0, 4)
      : [];
    const rawChecklist = Array.isArray(a.actionChecklist)
      ? a.actionChecklist
          .map((item) => String(item ?? "").trim().slice(0, 240))
          .filter((item) => item.length > 0)
          .slice(0, 3)
      : [];
    return {
      summary: String(a.summary ?? story.summary).slice(0, 1500),
      keyPoints: (a.keyPoints ?? []).slice(0, 5).map((k) => String(k).slice(0, 260)),
      significance: String(a.significance ?? story.why).slice(0, 900),
      ...(rawMove ? { builderMove: rawMove } : {}),
      ...(rawRisk ? { riskAngle: rawRisk } : {}),
      ...(rawOpp ? { opportunityAngle: rawOpp } : {}),
      ...(rawEvidence.length > 0 ? { whatWeLookedAt: rawEvidence } : {}),
      ...(rawWhySucceed ? { whyItCouldSucceedOrMatter: rawWhySucceed } : {}),
      ...(rawChecklist.length > 0 ? { actionChecklist: rawChecklist } : {}),
      entities: (a.entities ?? []).slice(0, 8).map((e) => String(e).slice(0, 80)),
      sentiment: a.sentiment ?? "neutral",
      impactScore: a.impactScore ?? 50,
      confidence: articleText.length > 1200 ? (a.confidence ?? "high") : "medium",
      whatToWatch: (a.whatToWatch ?? []).slice(0, 3).map((w) => String(w).slice(0, 220)),
      model: llm.model,
      assessmentVersion: ASSESSMENT_VERSION,
      chainVersion: CHAIN_VERSION,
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
 * True when the stored analysis is a real assessment rather than the
 * deterministic fallback.
 *
 * Defined in `rights.ts` (the "what may we actually print" module) so the
 * story page and the scout report share one gate without importing the
 * analysis engine, which needs the archive. Re-exported here because callers
 * of the engine naturally look for it here.
 */
export { isRealAssessment };

/**
 * A fallback must never be cached as if it were a result. It is retried —
 * inside the newest window, and no more often than this, so a provider outage
 * costs a bounded number of attempts per story instead of one every tick.
 */
const FALLBACK_RETRY_MS = 6 * 3_600_000;

/**
 * Whether a stored *fallback* is worth another attempt.
 *
 * Time alone was the whole rule, and it is the wrong whole rule: "no provider
 * answered half an hour ago" is evidence about the chain, not about the story,
 * so a chain that has since been repaired was still locked out of its own
 * stubs for six hours. A fallback stamped by an older chain is therefore
 * retryable at once — the same reasoning as `assessmentVersion`, applied to
 * the half of the problem the schema version cannot see. The delay still
 * governs everything written by the current chain, so an outage costs a
 * bounded number of attempts per story rather than one every tick.
 */
export function fallbackRetryable(
  e: Pick<StoryEnrichment, "chainVersion" | "generatedAt">,
  now: number,
): boolean {
  if ((e.chainVersion ?? 1) < CHAIN_VERSION) return true;
  return now - (e.generatedAt ?? 0) > FALLBACK_RETRY_MS;
}

function needsAssessment(story: ReportEvent, now: number): boolean {
  const e = story.enrichment;
  if (!e || isStaleSchema(e)) return true;
  return !isRealAssessment(e) && fallbackRetryable(e, now);
}

/**
 * Split the candidates so retries of the fallback can never starve a story
 * that has no assessment at all: every tick first spends its budget on the
 * unassessed, then on the retryable. Both keep the caller's newest-first
 * order.
 */
function assessmentQueue(
  pool: readonly ReportEvent[],
  now: number,
): { unassessed: ReportEvent[]; retryable: ReportEvent[] } {
  const unassessed: ReportEvent[] = [];
  const retryable: ReportEvent[] = [];
  for (const story of pool) {
    const e = story.enrichment;
    if (!e || isStaleSchema(e)) unassessed.push(story);
    else if (!isRealAssessment(e) && fallbackRetryable(e, now)) {
      retryable.push(story);
    }
  }
  return { unassessed, retryable };
}

/**
 * Ensure a story has analysis: cached (and current schema) → return; else
 * analyze (LLM chain), persist into the archive, and return. Falls back to a
 * deterministic enrichment if every provider fails, so callers always get a
 * result.
 */
export async function ensureEnriched(
  story: ReportEvent,
  budgetMs?: number,
  pool?: readonly ReportEvent[],
): Promise<StoryEnrichment> {
  if (story.enrichment && !isStaleSchema(story.enrichment)) return story.enrichment;
  const enrichment = await analyzeStory(story, budgetMs, pool);
  // Never downgrade an existing real AI assessment to a deterministic stub
  // if providers are temporarily throttled during a re-analysis attempt.
  if (!isRealAssessment(enrichment) && isRealAssessment(story.enrichment)) {
    return story.enrichment!;
  }
  await updateStoryEnrichment(story.id, enrichment);
  return enrichment;
}

/**
 * One provider's answer to "can you assess a story right now?".
 *
 * This exists because that question was previously unanswerable from outside
 * the worker: the counters on /api/metrics are per-isolate, the chain logs
 * nothing, and a tick reports success whether it wrote assessments or stubs.
 * A probe makes the failure a single request instead of an afternoon.
 */
export interface ProviderProbe {
  name: string;
  /** Has a key, or accepts requests without one. */
  configured: boolean;
  /** At least one chat model answered 200 with usable JSON. */
  working: boolean;
  /** The HTTP status of the first attempt, when there was one. */
  status: number | null;
  /** Models tried before giving up (a throttled head must not condemn a pool). */
  tried: number;
  /** Short, key-free explanation. */
  detail: string;
  /** Where the attempt went — host only, never a token. */
  host: string;
}

/** Ask every provider for a trivial JSON answer; report what came back. */
export async function probeProviders(modelsToTry = 3): Promise<ProviderProbe[]> {
  const out: ProviderProbe[] = [];
  for (const provider of providers()) {
    const host = (() => {
      try {
        return new URL(provider.base).host;
      } catch {
        return "invalid";
      }
    })();
    if (!provider.key && !provider.keyOptional) {
      out.push({
        name: provider.name,
        configured: false,
        working: false,
        status: null,
        tried: 0,
        detail: "no API key configured",
        host,
      });
      continue;
    }

    const models = (await provider.models()).filter(isChatModel).slice(0, modelsToTry);
    if (models.length === 0) {
      out.push({
        name: provider.name,
        configured: true,
        working: false,
        status: null,
        tried: 0,
        detail: "catalog has no chat models (or the model list was unreachable)",
        host,
      });
      continue;
    }

    let firstStatus: number | null = null;
    let tried = 0;
    let working = false;
    let detail = "no model answered";
    for (const model of models) {
      tried += 1;
      try {
        const res = await fetch(provider.base, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(provider.key ? { Authorization: `Bearer ${provider.key}` } : {}),
            "HTTP-Referer": "https://insights.navigatorslab.com",
            "X-Title": "Navigators Insights",
          },
          body: JSON.stringify({
            model,
            temperature: 0,
            // Comfortably above the two-token answer: a cap tight enough to
            // truncate the content also truncates the envelope, and an
            // invalid envelope reads as "the provider is broken" when the
            // provider answered perfectly well.
            max_tokens: 64,
            messages: [
              { role: "system", content: 'Reply with ONLY this JSON: {"ok":true}' },
              { role: "user", content: "ping" },
            ],
          }),
          signal: AbortSignal.timeout(20_000),
        });
        if (firstStatus === null) firstStatus = res.status;
        if (!res.ok) {
          detail = `${model} → HTTP ${res.status}`;
          continue;
        }
        const body = await res.text();
        if (looksLikeHtml(body)) {
          // The whole endpoint is wrong, so the other models would report the
          // same thing: name the cause instead of blaming the model.
          detail = `${model} answered HTML, not an API — wrong base URL or key`;
          break;
        }
        let envelope: { choices?: { message?: { content?: string } }[] };
        try {
          envelope = JSON.parse(body) as typeof envelope;
        } catch {
          detail = `${model} answered unparseable JSON (${body.length} bytes)`;
          continue;
        }
        const content = envelope.choices?.[0]?.message?.content ?? "";
        if (content && extractJson<{ ok: boolean }>(content)) {
          working = true;
          detail = `${model} answered with JSON`;
          break;
        }
        detail = content
          ? `${model} answered without usable JSON`
          : `${model} answered with empty content`;
      } catch (error) {
        detail = `${model} → ${error instanceof Error ? error.name : "fetch error"}`;
      }
    }

    out.push({
      name: provider.name,
      configured: true,
      working,
      status: firstStatus,
      tried,
      detail,
      host,
    });
  }
  return out;
}

/**
 * Background pass: analyze the newest stories that lack enrichment, plus
 * bounded re-runs of assessments stamped with an older ASSESSMENT_VERSION
 * (re-run policy: only stories in the newest 80 are refreshed, so a version
 * bump converges over a few ticks instead of re-billing the whole archive).
 * Called by the autonomous scheduler after each ingest.
 *
 * It reports assessed and fell-back separately, because "enriched 6" used to
 * mean "wrote the stub six times": the pass counts writes, and every write
 * looks like success whether or not any model was reachable. When the two
 * numbers are reported apart, a silent chain failure is visible from the very
 * first tick instead of showing up weeks later as blank cards.
 */
export interface EnrichmentPass {
  attempted: number;
  /** Stories that now carry a real assessment. */
  assessed: number;
  /** Stories written with the deterministic stub because no model answered. */
  fellBack: number;
}

export async function enrichTopStories(
  limit = 6,
  opts: { budgetMs?: number } = {},
): Promise<EnrichmentPass> {
  const started = Date.now();
  const budget = opts.budgetMs ?? Number.POSITIVE_INFINITY;
  const now = Date.now();
  const archiveStories = await readArchiveStories();
  const corroborationPool = archiveStories.slice(0, 250);
  const pool = archiveStories.slice(0, 80).filter((s) => needsAssessment(s, now));
  const { unassessed, retryable } = assessmentQueue(pool, now);
  const stories = [...unassessed, ...retryable].slice(0, limit);
  let assessed = 0;
  let fellBack = 0;
  let ran = 0;
  for (const story of stories) {
    // The whole call must fit in the caller's remaining time — six stories at
    // up to 150s of chain each cannot run inside a request that also owes the
    // site its trends boards. One story always runs (a tick that assesses
    // nothing is a wasted cron); after that, only while budget remains, and
    // every chain is told what it can actually spend so the budget bites
    // INSIDE a story, not only between stories.
    const remaining = budget - (Date.now() - started);
    if (ran > 0 && remaining <= 0) break;
    ran += 1;
    try {
      const result = await ensureEnriched(
        story,
        ran === 1 && remaining <= 0 ? undefined : remaining,
        corroborationPool,
      );
      if (isRealAssessment(result)) assessed += 1;
      else fellBack += 1;
    } catch {
      // keep going — next tick retries
    }
  }
  return { attempted: ran, assessed, fellBack };
}
