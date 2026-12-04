import { test } from "node:test";
import assert from "node:assert/strict";
import { SOURCES, type GeneratedIdea, type ReportEvent } from "./types";
import { extractWho } from "./synthesize";
import { distillStoryBrief } from "./storyBrief";
import { isIdeaWorthyStory } from "./ideaEngine";
import { ideaConvictionScore, upgradeIdeaQuality } from "./ideaQuality";
import { geoById, TREND_GEOS } from "./trendGeos";
import { memoryKvDocStore, setDocStore } from "./storage";
import {
  readTrendBoard,
  readTrendBoardDirect,
  saveTrendBoard,
  trendPerspectiveId,
  trendPerspectiveIdParts,
  type TrendBoard,
} from "./trendPulseStore";
import { categoryForKeyword, validateLlmItem } from "./trendPulseSynth";
import type { TrendCandidate } from "./trendPulseCollect";
import { buildThemeClusters } from "./themeSynthesis";
import { buildDailyDigest } from "./dailyDigest";
import { classifyCategories } from "./categories";
import { hasDecisiveFounderSignal, isConsumerFluff } from "./relevance";
import { mapRssItem, rssChannelItems } from "./feedParse";

function makeStory(overrides: Partial<ReportEvent> = {}): ReportEvent {
  return {
    id: "st-test-1",
    source: "politico",
    title: "Senate advances bipartisan AI export control and tariff bill",
    url: "https://politico.com/story/ai-export",
    publishedAt: Date.now() - 2 * 3_600_000,
    score: 140,
    who: "Senate",
    what: "Senate advances bipartisan AI export control and tariff bill",
    when: "Dec 4, 2026",
    where: "US",
    why: "Filed under Technology · Politics.",
    how: "",
    summary: "Filed from Politico · Politics",
    excerpt: "Lawmakers approved new compute reporting thresholds and semiconductor tariff provisions.",
    contentBasis: "rss-excerpt",
    impacts: ["Technology"],
    signals: ["tariff", "export control"],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: ["Artificial Intelligence"],
    categories: ["Politics"],
    ...overrides,
  };
}

test("120 configured sources include gov, markets, crypto, commodities, religion, cosmos, fraud safety, insurance, regional global, EU R&D, and US state feeds with accurate desk mapping", () => {
  assert.equal(Object.keys(SOURCES).length, 120);
  for (const id of [
    "npr-politics",
    "thehill",
    "politico",
    "bbc-world",
    "digg",
    "rest-of-world",
    "sifted",
    "nikkei-asia",
    "dw-world",
    "france24",
    "aljazeera",
    "scmp",
    "cna-asia",
    "nature-news",
    "quanta",
    "phys-org",
    "fast-company",
    "federal-register",
    "sec-press",
    "fed-press",
    "uk-gov",
    "ecb-press",
    "eu-parliament",
    "worldbank-news",
    "cnbc-finance",
    "coindesk",
    "investing-comm",
    "oilprice",
    "eia-energy",
    "pew-research",
    "ourworldindata",
    "census-gov",
    "bls-latest",
    "fred-blog",
    "canada-ircc",
    "prb-pop",
    "hn-jobs",
    "sba-fedreg",
    "entrepreneur",
    "psyche-aeon",
    "religion-news",
    "pew-religion",
    "vatican-news",
    "conv-religion",
    "nasa-universe",
    "nasa-breaking",
    "universe-today",
    "earthsky",
    "sciencedaily-sp",
    "sciencedaily-top",
    "smithsonian-sci",
    "ftc-scams",
    "doj-press",
    "dark-reading",
    "malwarebytes",
    "cpsc-recalls",
    "insurance-jrnl",
    "artemis-ins",
    "supplychain-dive",
    "mfg-dive",
    "retail-dive",
    "healthcare-dive",
    "housingwire",
    "abc-au",
    "rba-au",
    "disrupt-africa",
    "african-biz",
    "latamlist",
    "mercopress",
    "thehindu-tech",
    "inc42",
    "rbi-press",
    "cern-courier",
    "eso-space",
    "ec-press",
    "statescoop",
    "routefifty",
  ] as const) {
    assert.ok(SOURCES[id], `Missing source ${id}`);
  }
  assert.equal(classifyCategories("Weekly briefing from Washington", "", "politico")[0], "Politics");
  assert.equal(classifyCategories("Regional ferry operations resume after storm", "", "bbc-world")[0], "International");
  assert.equal(classifyCategories("Diplomatic summit concludes", "", "bbc-world")[0], "Politics");
  assert.equal(classifyCategories("Room-temperature photonic quantum prototype demonstrated", "", "nature-news")[0], "Research");
  assert.equal(classifyCategories("Regional port corridor expands freight rail capacity", "", "nikkei-asia")[0], "Business & Finance");
  assert.equal(classifyCategories("Regional port corridor expands freight rail capacity", "", "dw-world")[0], "International");
  assert.equal(classifyCategories("Brent crude oil rallies on supply tightening", "", "oilprice")[0], "Commodities & Trade");
  assert.equal(classifyCategories("S&P 500 rallies after rate cut expectation", "", "cnbc-finance")[0], "Stocks & Markets");
  assert.equal(classifyCategories("Canada opens new skilled immigration visa pathway", "", "canada-ircc")[0], "Demographics & Migration");
  assert.equal(classifyCategories("Startup is hiring senior product engineers", "", "hn-jobs")[0], "Jobs & Careers");
  assert.equal(classifyCategories("Small business grant opportunity opens under SBA", "", "sba-fedreg")[0], "Business Opportunities");
  assert.equal(classifyCategories("Empirical survey finds productivity shift across cohorts", "", "pew-research")[0], "Data & Analytics");
  assert.equal(classifyCategories("High-agency mental model for founder resilience", "", "psyche-aeon")[0], "Motivation & Mindset");
  assert.equal(classifyCategories("Interfaith pilgrimage gathering opens for Ramadan and Easter", "", "religion-news")[0], "Religion & Culture");
  assert.equal(classifyCategories("James Webb telescope detects distant spiral galaxy and exoplanet", "", "nasa-universe")[0], "Cosmos & Discoveries");
  assert.equal(classifyCategories("FTC warns consumers about deepfake wire fraud scam campaign", "", "ftc-scams")[0], "Fraud & User Safety");
  assert.equal(classifyCategories("Reinsurers reprice wildfire catastrophe bonds ahead of renewal season", "", "insurance-jrnl")[0], "Insurance & Industries");
  assert.equal(classifyCategories("Port congestion slows manufacturing freight and retail inventory restocking", "", "supplychain-dive")[0], "Insurance & Industries");
  assert.equal(classifyCategories("State CIO office modernizes municipal cloud portal", "", "statescoop")[0], "State Domestic");
  assert.equal(classifyCategories("County transit agency upgrades regional bridges", "", "routefifty")[0], "State Domestic");
  assert.equal(
    hasDecisiveFounderSignal("Supreme Court weighs executive order on federal tariffs"),
    true,
  );
  assert.equal(
    hasDecisiveFounderSignal("Photonic quantum prototype breaks room-temperature barrier"),
    true,
  );
});

test("extractWho skips non-entity openers and finds real capitalized actors", () => {
  assert.equal(extractWho("Here's why everything changed overnight"), "Industry participant");
  assert.equal(extractWho("How to optimize local inference pipelines"), "Industry participant");
  assert.equal(extractWho("Intelligence report: OpenAI launches GPT-5"), "OpenAI");
  assert.equal(extractWho("Breaking: US Supreme Court rules on AI copyright"), "US Supreme Court");
  assert.equal(extractWho("Anthropic ships Claude 4.5 for enterprise agents"), "Anthropic");
});

test("distillStoryBrief generates beefy evidence, viability thesis, 3-step checklist, and distinct per-story branches", () => {
  const storyA = makeStory({
    id: "ai-a",
    source: "openai-news",
    title: "DeepSeek releases open-weight 70B reasoning model cutting inference cost 60%",
    excerpt: "Weights ship under MIT license with 128K context window.",
    topics: ["Artificial Intelligence"],
    categories: ["AI"],
    alsoOn: ["hackernews", "huggingface-blog"],
  });
  const storyB = makeStory({
    id: "ai-b",
    source: "deepmind-blog",
    title: "Google DeepMind unveils Gemini Robotics foundation model for warehouse arms",
    excerpt: "New multimodal policy model handles dexterous grasping on edge GPUs.",
    topics: ["Artificial Intelligence", "Robotics"],
    categories: ["AI"],
  });

  const briefA = distillStoryBrief(storyA);
  const briefB = distillStoryBrief(storyB);

  assert.ok(briefA.whatWeLookedAt.length >= 2);
  assert.ok(briefA.whatWeLookedAt.some((w) => /corroboration|60%|DeepSeek|OpenAI News/i.test(w)));
  assert.ok(briefA.whyItCouldSucceed.length >= 80);
  assert.equal(briefA.actionChecklist.length, 3);

  // Two stories in the exact same AI archetype must NOT emit identical canned risk/opp/move strings.
  assert.notEqual(briefA.riskSummary, briefB.riskSummary);
  assert.notEqual(briefA.opportunitySummary, briefB.opportunitySummary);
  assert.notEqual(briefA.builderMove, briefB.builderMove);

  // v5 AI enrichment fields pass through cleanly.
  const v5Story = makeStory({
    enrichment: {
      summary: "Lawmakers passed an updated export control bill requiring quarterly compute filings from AI cloud providers.",
      whatWeLookedAt: [
        "Full text of Senate Commerce Committee amendment S.4412",
        "Cross-checked reporting across Politico and The Hill",
      ],
      keyPoints: ["Thresholds start at 10^25 FLOP training runs.", "Penalties reach $5M per unreported cluster."],
      significance: "Cloud GPU brokers and AI labs face mandatory compliance audits within 90 days.",
      whyItCouldSucceedOrMatter:
        "Bipartisan national-security backing makes passage likely this quarter, forcing immediate compliance spend across GPU clouds.",
      riskAngle: "Mid-tier cloud resellers lack automated cluster telemetry for federal filings.",
      opportunityAngle: "Automated FLOP-audit and export-compliance tooling becomes a must-buy B2B category.",
      builderMove: "Audit your GPU cluster telemetry pipeline against S.4412 thresholds this week.",
      actionChecklist: [
        "Map current GPU provider compliance attestations today.",
        "Run a mock training-run ledger export this week.",
        "Update enterprise customer DPA language within 30 days.",
      ],
      entities: ["US Senate", "Commerce Department"],
      sentiment: "neutral",
      impactScore: 86,
      confidence: "high",
      whatToWatch: ["House floor vote schedule", "BIS interim final rule"],
      model: "freellmapi/llama-3.3-70b",
      assessmentVersion: 5,
      generatedAt: Date.now(),
    },
  });
  const v5Brief = distillStoryBrief(v5Story);
  assert.equal(v5Brief.hasAI, true);
  assert.deepEqual(v5Brief.whatWeLookedAt, v5Story.enrichment!.whatWeLookedAt);
  assert.equal(v5Brief.whyItCouldSucceed, v5Story.enrichment!.whyItCouldSucceedOrMatter);
  assert.deepEqual(v5Brief.actionChecklist, v5Story.enrichment!.actionChecklist);
});

test("isIdeaWorthyStory filters deal/discount fluff while keeping tech, security & policy stories", () => {
  const dealStory = makeStory({
    source: "engadget",
    title: "Save $50 off Bose earbuds in today's Cyber Monday best deals",
    excerpt: "Use this coupon code for 30% off headphones on sale now.",
    categories: ["Consumer Tech"],
    topics: ["Consumer Tech"],
  });
  const policyStory = makeStory();
  const cveStory = makeStory({
    source: "cisa-kev",
    title: "CISA adds actively exploited VPN zero-day CVE-2026-9001",
    excerpt: "Federal agencies must patch within 14 days.",
    categories: ["Cybersecurity"],
  });

  assert.equal(isIdeaWorthyStory(dealStory), false);
  assert.equal(isIdeaWorthyStory(policyStory), true);
  assert.equal(isIdeaWorthyStory(cveStory), true);
});

test("upgradeIdeaQuality backfills evidence, viability, and incumbentGap and grants depth conviction bonus", () => {
  const now = Date.now();
  const baseLlmIdea: GeneratedIdea = {
    id: "idea-base-1",
    storyId: "st-test-1",
    storyTitle: "Senate advances bipartisan AI export control and tariff bill",
    title: "Compute Compliance Ledger",
    problem: "GPU cloud operators struggle to compile auditable compute-threshold filings under shifting export rules.",
    inspiration: "Senate bill introduces mandatory quarterly compute-cluster reporting for AI clouds.",
    description: "Automated cluster-telemetry aggregator that tracks training FLOPs and generates export-control filings.",
    audience: "GPU cloud compliance leads and AI infrastructure directors",
    approach: "2-week MVP agent polling Kubernetes GPU utilization into signed PDF/JSON compliance reports.",
    whyNow: "Bipartisan Senate legislation creates mandatory quarterly filing deadlines.",
    categories: ["Politics", "AI"],
    topics: ["Artificial Intelligence"],
    novelty: 72,
    feasibility: 78,
    marketSignal: 80,
    model: "freellmapi/qwen3",
    generatedAt: now,
  };

  const beforeScore = ideaConvictionScore(baseLlmIdea, now);
  const upgraded = upgradeIdeaQuality(baseLlmIdea);
  const afterScore = ideaConvictionScore(upgraded, now);

  assert.equal(upgraded.title, baseLlmIdea.title);
  assert.ok((upgraded.whatWeLookedAt?.length ?? 0) > 25);
  assert.ok((upgraded.whyItCanSucceed?.length ?? 0) >= 40);
  assert.ok((upgraded.incumbentGap?.length ?? 0) >= 30);
  assert.equal(afterScore, Math.min(99, beforeScore + 3));
});

test("TREND_GEOS defines 8 valid World Macro-Regions with legacy aliases and safe fallback reads", async () => {
  assert.equal(TREND_GEOS.length, 8);
  assert.deepEqual(
    TREND_GEOS.map((g) => g.id),
    ["global", "US", "EU", "SASIA", "APAC", "MENA", "AMER", "AFRICA"],
  );

  for (const g of TREND_GEOS) {
    assert.match(g.id, /^[a-z]{2,7}$/i, `Geo id ${g.id} must pass knownGeos regex`);
    const pid = trendPerspectiveId("test-signal", g.id);
    const parts = trendPerspectiveIdParts(pid);
    assert.ok(parts && parts.geo.toLowerCase() === g.id.toLowerCase());
    assert.ok(g.regionSummary && g.regionSummary.length > 10);
  }

  // Legacy country aliases resolve to parent macro-regions
  assert.equal(geoById("gb")?.id, "EU");
  assert.equal(geoById("uk")?.id, "EU");
  assert.equal(geoById("de")?.id, "EU");
  assert.equal(geoById("fr")?.id, "EU");
  assert.equal(geoById("in")?.id, "SASIA");
  assert.equal(geoById("pk")?.id, "SASIA");
  assert.equal(geoById("au")?.id, "APAC");
  assert.equal(geoById("sg")?.id, "APAC");
  assert.equal(geoById("jp")?.id, "APAC");
  assert.equal(geoById("ae")?.id, "MENA");
  assert.equal(geoById("sa")?.id, "MENA");
  assert.equal(geoById("ca")?.id, "AMER");
  assert.equal(geoById("br")?.id, "AMER");
  assert.equal(geoById("ng")?.id, "AFRICA");

  // Direct vs reader fallback behavior
  setDocStore(memoryKvDocStore());
  const legacyGbBoard: TrendBoard = {
    generatedAt: Date.now() - 1000,
    nextRunAt: Date.now() + 3_600_000,
    durationMs: 100,
    model: "test",
    sources: ["gnews"],
    degraded: false,
    boardNumber: 5,
    geo: "GB",
    items: [],
  };
  await saveTrendBoard(legacyGbBoard);
  assert.equal(await readTrendBoardDirect("EU"), null, "scheduler must see EU as overdue until compiled");
  const fallback = await readTrendBoard("EU");
  assert.ok(fallback && fallback.geo === "GB", "reader lookup falls back cleanly to GB before first EU compile");
});

test("validateLlmItem preserves 2-sentence summary clamp while storing deep analysis & evidenceNotes, and Politics keyword works", () => {
  const cand: TrendCandidate = {
    key: "senate tariff vote",
    title: "Senate tariff vote",
    weight: 45_000,
    bySource: { google: 40_000, gnews: 5_000 },
    sources: ["google", "gnews"],
    firstSeen: Date.now(),
    hint: "Bipartisan semiconductor tariff package heads to floor",
  };
  const pool = new Map([[cand.key, cand]]);
  const item = validateLlmItem(
    {
      title: "Senate tariff vote",
      category: "Politics",
      summary: "Sentence one. Sentence two. Sentence three should be clamped.",
      analysis:
        "Lawmakers advanced the semiconductor tariff measure after weeks of committee deadlock. Hardware importers and cloud operators face immediate BOM repricing if passed. Regional supply-chain brokers stand to gain as enterprises diversify sourcing.",
      momentum: "breaking",
      whyNow: "Floor vote scheduled within 48 hours.",
    },
    pool,
  );

  assert.ok(item);
  assert.equal(item.category, "Politics");
  assert.equal(item.summary.split(/(?<=[.!?])\s+/).length, 2);
  assert.ok(item.analysis && item.analysis.includes("BOM repricing"));
  assert.ok(item.evidenceNotes && item.evidenceNotes.length >= 2);
  assert.equal(categoryForKeyword("Supreme Court rules on executive order tariffs"), "Politics");
});

test("buildThemeClusters prioritizes entity & mechanism convergence before broad desk fallback", () => {
  const now = Date.now();
  const stories: ReportEvent[] = [
    makeStory({
      id: "cf-1",
      source: "cloudflare-blog",
      title: "Cloudflare expands post-quantum TLS to 100% of edge origins",
      who: "Cloudflare",
      categories: ["Cybersecurity"],
      publishedAt: now - 3600_000,
      enrichment: {
        summary: "Cloudflare enabled post-quantum ML-KEM negotiation across origin connections.",
        keyPoints: ["ML-KEM active"],
        significance: "Origin crypto upgrades accelerate.",
        entities: ["Cloudflare"],
        sentiment: "positive",
        impactScore: 84,
        confidence: "high",
        whatToWatch: [],
        model: "test",
        generatedAt: now,
      },
    }),
    makeStory({
      id: "cf-2",
      source: "arstechnica",
      title: "Cloudflare blocks record 5 Tbps DDoS while rolling out edge firewall upgrades",
      who: "Cloudflare",
      categories: ["Software & Dev"],
      publishedAt: now - 7200_000,
      enrichment: {
        summary: "Cloudflare mitigated a record botnet flood with autonomous edge rules.",
        keyPoints: ["5 Tbps blocked"],
        significance: "Edge defense scales automatically.",
        entities: ["Cloudflare"],
        sentiment: "positive",
        impactScore: 80,
        confidence: "high",
        whatToWatch: [],
        model: "test",
        generatedAt: now,
      },
    }),
  ];

  const clusters = buildThemeClusters(stories, now);
  assert.ok(clusters.length >= 1);
  assert.equal(clusters[0].topic, "Cloudflare Convergence");
  assert.equal(clusters[0].stories.length, 2);
});

test("buildDailyDigest generates cross-desk Top 3 Signals, #1 Idea, #1 Trend, and ready-to-copy packs", () => {
  const now = Date.parse("2026-12-04T12:00:00Z");
  const stories = [
    makeStory({ id: "s1", categories: ["AI"], title: "Open-weight reasoning model hits parity", publishedAt: now - 3600_000 }),
    makeStory({ id: "s2", categories: ["Politics"], title: "Senate advances export control bill", publishedAt: now - 7200_000 }),
    makeStory({ id: "s3", categories: ["Cybersecurity"], title: "CISA mandates VPN zero-day patch", publishedAt: now - 10800_000 }),
  ];
  const ideas: GeneratedIdea[] = [
    {
      id: "i1",
      storyId: "s3",
      storyTitle: "CISA mandates VPN zero-day patch",
      title: "KEV Runtime Verifier",
      problem: "AppSec teams cannot prove runtime VPN configs block newly exploited CVEs.",
      inspiration: "CISA issued a 14-day federal directive.",
      description: "Automated runtime check proving exploit paths are closed before vendor patches.",
      audience: "AppSec leads and MSSPs",
      whyNow: "Active exploitation plus 14-day CISA KEV deadline.",
      categories: ["Cybersecurity"],
      topics: ["Cybersecurity"],
      novelty: 82,
      feasibility: 88,
      marketSignal: 92,
      model: "freellmapi/llama-3.3-70b",
      generatedAt: now - 1800_000,
    },
  ];
  const board: TrendBoard = {
    generatedAt: now - 1800_000,
    nextRunAt: now + 3 * 3600_000,
    durationMs: 250,
    model: "freellmapi/llama-3.3-70b",
    sources: ["google", "gnews", "hackernews"],
    degraded: false,
    boardNumber: 42,
    geo: "global",
    items: [
      {
        key: "global ai policy summit",
        rank: 1,
        title: "Global AI Policy Summit",
        category: "Politics",
        summary: "G7 and Indo-Pacific ministers agreed on baseline compute reporting rules. Cloud vendors have 90 days to publish compliance schemas.",
        analysis: "Coordinated multilateral compute reporting signals durable cross-border AI governance.",
        momentum: "breaking",
        mentions: { google: 100_000, gnews: 15 },
        storyIds: ["s2"],
      },
    ],
  };

  const digest = buildDailyDigest({ stories, ideas, globalBoard: board, now });
  assert.equal(digest.dateIso, "2026-12-04");
  assert.equal(digest.topSignals.length, 3);
  assert.equal(new Set(digest.topSignals.map((s) => s.desk)).size, 3);
  assert.equal(digest.topIdea?.title, "KEV Runtime Verifier");
  assert.equal(digest.topTrend?.title, "Global AI Policy Summit");
  assert.match(digest.emailMarkdown, /What We Looked At:/);
  assert.match(digest.emailMarkdown, /Why It Can Succeed:/);
  assert.match(digest.socialDraft, /3 shifts moving the needle/);
});

test("rssChannelItems and mapRssItem parse RDF/RSS 1.0 feeds with dc:date (Nature & Nikkei Asia)", () => {
  const rdfXml = `<?xml version="1.0" encoding="UTF-8"?>
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#" xmlns="http://purl.org/rss/1.0/" xmlns:dc="http://purl.org/dc/elements/1.1/">
    <item rdf:about="https://www.nature.com/articles/d41586-026-00001-x">
      <title>Photonic chip slashes AI inference energy by 80%</title>
      <link>https://www.nature.com/articles/d41586-026-00001-x</link>
      <description>Researchers demonstrate wafer-scale optical matrix multiplication.</description>
      <dc:date>2026-12-04T08:30:00Z</dc:date>
      <dc:creator>Nature News</dc:creator>
    </item>
  </rdf:RDF>`;
  const items = rssChannelItems(rdfXml);
  assert.equal(items.length, 1);
  const mapped = mapRssItem("nature-news", items[0]!, ["science", "innovation"]);
  assert.equal(mapped.source, "nature-news");
  assert.equal(mapped.title, "Photonic chip slashes AI inference energy by 80%");
  assert.equal(mapped.url, "https://www.nature.com/articles/d41586-026-00001-x");
  assert.equal(mapped.publishedAt, Date.parse("2026-12-04T08:30:00Z"));
  assert.equal(mapped.author, "Nature News");
});

test("sports box-scores from world feeds are flagged as fluff and blocked from founder ideas", () => {
  const sportsTitle = "Blazers rally from 18 down to beat Jazz in NBA";
  assert.equal(isConsumerFluff(sportsTitle), true);
  const sportsStory = makeStory({
    id: "sports-1",
    source: "dw-world",
    title: sportsTitle,
    excerpt: "Portland closed on a 24-6 run in the fourth quarter.",
    categories: ["International"],
    signals: [],
    topics: [],
  });
  assert.equal(isIdeaWorthyStory(sportsStory), false);
});
