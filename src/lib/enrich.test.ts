import { test } from "node:test";
import assert from "node:assert/strict";
import {
  benchedModels,
  buildCorroborationContext,
  CHAIN_VERSION,
  classifyHttpFailure,
  fallbackRetryable,
  unusableReason,
  isChatModel,
  modelCooling,
  noteModelStrike,
  promoteModel,
  isPrivateAddress,
  isRealAssessment,
  freeKiloModels,
  looksLikeHtml,
  normalizeChatUrl,
  passesQualityGate,
  qualityGateReason,
  recentAttempts,
  resolveFreeLlmBase,
  retryAfterMs,
} from "./enrich";
import { isCloudRuntime } from "./freellm";
import { isBoilerplateAssessment } from "./rights";
import type { ReportEvent, StoryEnrichment } from "./types";

test("isChatModel: catalogs include models that cannot write a brief", () => {
  // Groq's own list leads with these, and its "llama" ids include two guard
  // classifiers — a chain that trusts catalog order posts journalism at a
  // text-to-speech model and can store a guard model's output as our work.
  for (const id of [
    "canopylabs/orpheus-arabic-saudi",
    "whisper-large-v3-turbo",
    "meta-llama/llama-prompt-guard-2-22m",
    "meta-llama/llama-prompt-guard-2-86m",
    "openai/gpt-oss-safeguard-20b",
    "text-embedding-3-large",
    "cohere/rerank-v3",
  ]) {
    assert.equal(isChatModel(id), false, id);
  }
  for (const id of [
    "openai/gpt-oss-120b",
    "qwen/qwen3.8-27b",
    "llama-3.3-70b-versatile",
    "google/gemma-4-26b-a4b-it:free",
    "anthropic/claude-sonnet-4.5",
  ]) {
    assert.equal(isChatModel(id), true, id);
  }
});

test("classifyHttpFailure: a busy pool is not a broken provider", () => {
  // The breaker is for provider outages. Counting 429s as outages put the
  // only healthy provider in a five-minute penalty box, after which every
  // story fell back to the deterministic stub.
  assert.equal(classifyHttpFailure(429), "model");
  assert.equal(classifyHttpFailure(404), "model");
  assert.equal(classifyHttpFailure(403), "model");
  assert.equal(classifyHttpFailure(400), "model");
  assert.equal(classifyHttpFailure(500), "provider");
  assert.equal(classifyHttpFailure(502), "provider");
  assert.equal(classifyHttpFailure(503), "provider");
});

test("isPrivateAddress: loopback and LAN hosts a cloud runtime cannot reach", () => {
  for (const url of [
    "http://127.0.0.1:3001/v1/chat/completions",
    "http://localhost:3001/v1/chat/completions",
    "http://192.168.1.9:3001/v1",
    "http://10.0.0.4:3001/v1",
    "http://172.16.5.5:3001/v1",
    "http://router.internal/v1",
  ]) {
    assert.equal(isPrivateAddress(url), true, url);
  }
  for (const url of [
    "https://freellmapi.trueleast.com/v1/chat/completions",
    "https://api.groq.com/openai/v1/chat/completions",
    "http://172.32.0.1/v1",
  ]) {
    assert.equal(isPrivateAddress(url), false, url);
  }
});

test("resolveFreeLlmBase: a loopback override cannot survive a cloud deploy", () => {
  const local = "http://127.0.0.1:3001/v1/chat/completions";
  const tunnel = "https://freellmapi.trueleast.com/v1/chat/completions";
  // On a laptop the local router is the right answer, override or not.
  assert.equal(resolveFreeLlmBase(undefined, false), local);
  assert.equal(resolveFreeLlmBase(local, false), local);
  // In a cloud runtime a loopback base is guaranteed-dead (Cloudflare refuses
  // to fetch it), so it is replaced rather than left to fail every call.
  assert.equal(resolveFreeLlmBase(undefined, true), tunnel);
  assert.equal(resolveFreeLlmBase(local, true), tunnel);
  // A real public override is still honoured in the cloud.
  assert.equal(resolveFreeLlmBase("https://router.example.com/v1", true), "https://router.example.com/v1");
});

test("normalizeChatUrl: every shape an operator might write reaches chat/completions", () => {
  const want = "https://freellmapi.trueleast.com/v1/chat/completions";
  // The failure this exists to prevent: the gateway's web UI answers 200 HTML
  // on `/` and `/v1`, so a value one segment short looked like a healthy
  // provider that speaks HTML and quietly removed the first link of the chain.
  for (const configured of [
    "https://freellmapi.trueleast.com",
    "https://freellmapi.trueleast.com/",
    "https://freellmapi.trueleast.com/v1",
    "https://freellmapi.trueleast.com/v1/",
    "  https://freellmapi.trueleast.com/v1/chat/completions  ",
  ]) {
    assert.equal(normalizeChatUrl(configured), want, configured);
  }
  // A self-hosted router mounted under a path keeps that path.
  assert.equal(
    normalizeChatUrl("http://127.0.0.1:3001/v1/chat/completions"),
    "http://127.0.0.1:3001/v1/chat/completions",
  );
  assert.equal(normalizeChatUrl("https://router.example.com/api/v1"), "https://router.example.com/api/v1/chat/completions");
  // Not a URL, no answer to give.
  assert.equal(normalizeChatUrl(undefined), undefined);
  assert.equal(normalizeChatUrl("   "), undefined);
  assert.equal(normalizeChatUrl("freellmapi.trueleast.com"), undefined);
});

test("isRealAssessment: the deterministic fallback is not a result", () => {
  // The fallback is stored with a current schema version, so every caller
  // that merely asks "is there an enrichment?" gets a yes. Anything that
  // prints analysis to a reader must ask this instead.
  assert.equal(isRealAssessment({ model: "deterministic" } as StoryEnrichment), false);
  assert.equal(isRealAssessment({ model: "groq/openai/gpt-oss-120b" } as StoryEnrichment), true);
  assert.equal(isRealAssessment({ model: "" } as StoryEnrichment), false);
  assert.equal(isRealAssessment(undefined), false);
  assert.equal(isRealAssessment(null), false);
});

const good = {
  summary:
    "Two to three sentences of real analysis that adds up to more than sixty characters in total length.",
  keyPoints: ["First concrete takeaway", "Second concrete takeaway"],
};

test("quality gate accepts substantive, well-formed assessments", () => {
  assert.equal(passesQualityGate(good as Partial<StoryEnrichment>), true);
});

test("quality gate rejects summaries under 60 characters", () => {
  assert.equal(
    passesQualityGate({ ...good, summary: "Too short." } as Partial<StoryEnrichment>),
    false,
  );
});

test("quality gate requires at least two key points", () => {
  assert.equal(
    passesQualityGate({ ...good, keyPoints: ["only one"] } as Partial<StoryEnrichment>),
    false,
  );
  assert.equal(
    passesQualityGate({ ...good, keyPoints: [] } as Partial<StoryEnrichment>),
    false,
  );
});

test("quality gate rejects wrong-typed fields", () => {
  assert.equal(
    passesQualityGate({ ...good, significance: 42 } as unknown as Partial<StoryEnrichment>),
    false,
  );
});

/**
 * The gate's *reason* is what makes a fallback diagnosable: from outside the
 * worker "no model answered" and "the model answered in 44 characters" are
 * the same missing assessment, and they need opposite fixes.
 */
test("quality gate reason names the clause that failed", () => {
  assert.equal(qualityGateReason(good as Partial<StoryEnrichment>), null);
  assert.match(
    qualityGateReason({ ...good, summary: "Too short." } as Partial<StoryEnrichment>) ?? "",
    /summary 10 chars \(<60\)/,
  );
  assert.equal(
    qualityGateReason({ ...good, summary: 7 } as unknown as Partial<StoryEnrichment>),
    "summary missing",
  );
  assert.equal(
    qualityGateReason({ ...good, keyPoints: ["one"] } as Partial<StoryEnrichment>),
    "keyPoints 1 (<2)",
  );
  assert.equal(
    qualityGateReason({ ...good, keyPoints: 3 } as unknown as Partial<StoryEnrichment>),
    "keyPoints missing",
  );
  assert.equal(
    qualityGateReason({ ...good, significance: 42 } as unknown as Partial<StoryEnrichment>),
    "significance not a string",
  );
  // The reason must never disagree with the verdict it explains.
  for (const candidate of [
    good as Partial<StoryEnrichment>,
    { ...good, summary: "Too short." } as Partial<StoryEnrichment>,
    { ...good, keyPoints: [] } as Partial<StoryEnrichment>,
    { ...good, significance: 42 } as unknown as Partial<StoryEnrichment>,
  ]) {
    assert.equal(passesQualityGate(candidate), qualityGateReason(candidate) === null);
  }
});

/**
 * A 429 that states when its quota resets is telling us not to retry into it.
 * Groq reports an exhausted daily token budget this way, and a flat 60s
 * cooldown against a 347s window is just a slower way to fail.
 */
test("retry-after is honored and capped", () => {
  const withHeader = (value?: string) =>
    retryAfterMs(new Response("", { headers: value === undefined ? {} : { "retry-after": value } }));

  assert.equal(withHeader(), null);
  assert.equal(withHeader("347"), 347_000);
  assert.equal(withHeader("0"), 0);
  assert.equal(withHeader("nonsense"), null);
  // A bad header must not bench a provider for hours.
  assert.equal(withHeader("999999"), 15 * 60_000);
  const at = new Date(Date.now() + 120_000).toUTCString();
  const parsed = withHeader(at);
  assert.ok(parsed !== null && parsed > 60_000 && parsed <= 120_000, `expected ~120s, got ${parsed}`);
});

/**
 * The distinction that cost the most: an endpoint serving a web page is not a
 * model that answered badly, and only one of the two is fixed by retrying.
 */
test("HTML bodies are recognised as a misconfigured endpoint", () => {
  assert.equal(looksLikeHtml("<!DOCTYPE html><html>"), true);
  assert.equal(looksLikeHtml("\n  <html lang=\"en\">"), true);
  assert.equal(looksLikeHtml('{"error":{"message":"Invalid API key"}}'), false);
  assert.equal(looksLikeHtml(""), false);
});

/**
 * Kilo's gateway serves both free and paid rows, and the paid ones answer 401
 * for a free key — so the catalog has to be filtered before anything is tried.
 */
test("kilo selection keeps free rows, best first, and drops paid ones", () => {
  const catalog = [
    "google/gemini-2.5-flash",
    "anthropic/claude-sonnet-4.5",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "nex-agi/nex-n2.5-pro:free",
    "kilo-auto/efficient",
    "kilo-auto/free",
    "some/whisper-large-v3:free",
  ];
  const picked = freeKiloModels(catalog);
  assert.equal(picked[0], "kilo-auto/free");
  assert.ok(picked.includes("nvidia/nemotron-3-ultra-550b-a55b:free"));
  assert.ok(!picked.includes("google/gemini-2.5-flash"));
  assert.ok(!picked.includes("anthropic/claude-sonnet-4.5"));
  // A free text-to-speech row is still not a model that writes a brief.
  assert.ok(!picked.includes("some/whisper-large-v3:free"));
  assert.equal(freeKiloModels([]).length, 0);
});

/**
 * Free pools lead with models that cannot follow the JSON contract, so the
 * chain re-discovered the working model on every story, in catalog order, and
 * one production story spent seven attempts doing it.
 */
test("promoteModel: the model that worked last time is tried first", () => {
  const catalog = ["prose-a:free", "times-out:free", "ling-3.0-flash-vl:free", "prose-b:free"];
  const promoted = promoteModel(catalog, "ling-3.0-flash-vl:free");
  assert.equal(promoted[0], "ling-3.0-flash-vl:free");
  // Order is the only thing promotion may change.
  assert.deepEqual([...promoted].sort(), [...catalog].sort());
  assert.equal(promoted.length, catalog.length);

  // Nothing remembered, or remembered and already first: catalog untouched.
  assert.deepEqual(promoteModel(catalog, undefined), catalog);
  assert.deepEqual(promoteModel(catalog, "prose-a:free"), catalog);
  // A model that has since left the catalog is not resurrected.
  assert.deepEqual(promoteModel(catalog, "gone:free"), catalog);
  assert.deepEqual(promoteModel([], "anything"), []);
});

/**
 * A slow or malformed model is re-attempted on every story unless it earns a
 * bench, and the bench must be visible: from outside the worker "the chain is
 * broken" and "our one usable free model is benched for taking 55 seconds"
 * look identical.
 */
test("a model that answers badly twice is benched, visibly", () => {
  const key = "groq/test-model-nobody-has";
  assert.equal(modelCooling(key), false);
  noteModelStrike(key, "too slow to answer");
  // One bad roll is not a verdict.
  assert.equal(modelCooling(key), false);
  assert.equal(benchedModels().some((b) => b.key === key), false);
  noteModelStrike(key, "too slow to answer");
  assert.equal(modelCooling(key), true);
  const benched = benchedModels().find((b) => b.key === key);
  assert.equal(benched?.reason, "too slow to answer");
  assert.ok((benched?.forMs ?? 0) > 9 * 60_000, `expected ~10 min, got ${benched?.forMs}`);
  // Forgetting the strikes is what makes the bench survive: the next strike
  // after an expiry must bench it again, not need two more.
  assert.equal(modelCooling(key, Date.now() + 11 * 60_000), false);
});

/**
 * "No assessment" is three different failures with three different fixes, and
 * the bench note is the only place that says which one happened.
 */
test("unusableReason names the failure that actually occurred", () => {
  assert.equal(unusableReason({ content: "", finish: "stop" }), "returns empty content");
  assert.equal(
    unusableReason({ content: "<think>reasoning…", finish: "length" }),
    "never reaches the JSON in its allowance",
  );
  assert.equal(
    unusableReason({ content: "Here is a summary of the article…", finish: "stop" }),
    "answers without usable JSON",
  );
});

/**
 * A stub records a chain that could not answer, not a story that cannot be
 * analyzed — so the six-hour settle time must not outlive the chain that
 * earned it. Without this, repairing the chain still left the visible board
 * saying "From the publisher" until the afternoon.
 */
test("a fallback from an older chain is retryable at once; one from this chain is not", () => {
  const now = Date.now();
  const halfHourAgo = now - 30 * 60_000;
  // Written by the current chain a moment ago: respect the settle time.
  assert.equal(fallbackRetryable({ chainVersion: CHAIN_VERSION, generatedAt: halfHourAgo }, now), false);
  assert.equal(fallbackRetryable({ chainVersion: CHAIN_VERSION, generatedAt: now - 7 * 3_600_000 }, now), true);
  // Written by an older chain: the reason it is a stub has been fixed.
  assert.equal(fallbackRetryable({ chainVersion: CHAIN_VERSION - 1, generatedAt: halfHourAgo }, now), true);
  // Nothing stamped at all is a stub from before we recorded the chain.
  assert.equal(fallbackRetryable({ generatedAt: halfHourAgo }, now), true);
});

test("the attempt black box starts empty and returns copies", () => {
  // Nothing has run in this process, and a caller must not be able to write
  // into the chain's history through the array it reads.
  const first = recentAttempts();
  first.push({ at: 0, message: "tampered" });
  assert.deepEqual(
    recentAttempts().filter((e) => e.message === "tampered"),
    [],
  );
});

test("boilerplate assessment gate rejects scraped HTML, cookie walls, and meta-refusals", () => {
  const cookieWall: StoryEnrichment = {
    summary:
      "The provided text contains only website code, navigation menus, and cookie consent scripts rather than a readable article.",
    keyPoints: ["Input consists of HTML/JavaScript boilerplate", "No article text was extracted"],
    significance: "Unable to assess due to missing source body.",
    entities: [],
    sentiment: "neutral",
    impactScore: 10,
    confidence: "low",
    whatToWatch: [],
    model: "groq/llama-3.3-70b-versatile",
    generatedAt: Date.now(),
  };
  const unavailable: StoryEnrichment = {
    ...cookieWall,
    summary: "The article text is unavailable for this publisher page due to a paywall or script gate.",
    keyPoints: ["Cannot summarize without text", "Reader must visit publisher directly"],
  };

  assert.equal(isBoilerplateAssessment(cookieWall), true);
  assert.equal(isBoilerplateAssessment(unavailable), true);
  assert.equal(isBoilerplateAssessment(good), false);

  assert.equal(isRealAssessment(cookieWall), false);
  assert.equal(isRealAssessment(unavailable), false);
  assert.equal(passesQualityGate(cookieWall), false);
  assert.equal(passesQualityGate(unavailable), false);
  assert.equal(qualityGateReason(cookieWall), "boilerplate or unavailable-text meta-refusal");
  assert.equal(qualityGateReason(unavailable), "boilerplate or unavailable-text meta-refusal");
});

test("isCloudRuntime detects Cloudflare Workers globals even when env flags are absent and respects FREELLMAPI_CLOUD=0", () => {
  const cfContextGlobal: Record<PropertyKey, unknown> = {
    [Symbol.for("__cloudflare-context__")]: { env: {} },
  };
  const wsPairGlobal: Record<PropertyKey, unknown> = {
    WebSocketPair: function WebSocketPair() {},
  };
  assert.equal(isCloudRuntime({}, {}), false);
  assert.equal(isCloudRuntime({}, cfContextGlobal), true);
  assert.equal(isCloudRuntime({}, wsPairGlobal), true);
  assert.equal(
    isCloudRuntime({ FREELLMAPI_CLOUD: "0" }, cfContextGlobal),
    false,
  );
});

test("buildCorroborationContext surfaces alsoOn outlets and matching recent cross-source stories", () => {
  const now = Date.parse("2026-12-03T18:00:00Z");
  const base: ReportEvent = {
    id: "techcrunch-1",
    source: "techcrunch",
    title: "Cloudflare ships post-quantum TLS across edge network",
    url: "https://techcrunch.com/pq-tls",
    publishedAt: now,
    who: "Cloudflare",
    what: "Post-quantum TLS",
    when: "Dec 3, 2026",
    where: "Global",
    why: "Edge cryptography upgrade",
    how: "Protocol rollout",
    summary: "Edge TLS upgrade.",
    contentBasis: "rss-excerpt",
    impacts: ["Information Security"],
    signals: ["tls", "quantum"],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: ["Cybersecurity"],
    alsoOn: ["arstechnica", "cloudflare-blog"],
  };
  const pool: ReportEvent[] = [
    base,
    {
      ...base,
      id: "techcrunch-2",
      source: "techcrunch",
      title: "Cloudflare ships post-quantum TLS update",
    },
    {
      ...base,
      id: "bleepingcomputer-1",
      source: "bleepingcomputer",
      title: "Post-quantum TLS rollout reaches global edge proxies",
      excerpt: "Security teams can audit ML-KEM negotiation today.",
      publishedAt: now - 3_600_000,
    },
    {
      ...base,
      id: "verge-old",
      source: "verge",
      title: "Post-quantum TLS retrospective",
      publishedAt: now - 10 * 24 * 3_600_000,
    },
    {
      ...base,
      id: "engadget-unrelated",
      source: "engadget",
      who: "Sony",
      title: "New mirrorless camera ships with stacked sensor",
      publishedAt: now - 1_800_000,
    },
  ];

  const ctx = buildCorroborationContext(base, pool);
  assert.ok(ctx);
  assert.match(ctx, /Corroborated across outlets: Ars Technica, Cloudflare Blog\./);
  assert.match(ctx, /\[BleepingComputer\] Post-quantum TLS rollout/);
  assert.doesNotMatch(ctx, /techcrunch-2|Post-quantum TLS update/);
  assert.doesNotMatch(ctx, /retrospective/);
  assert.doesNotMatch(ctx, /mirrorless camera/);
});
