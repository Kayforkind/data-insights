import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIdeaSlug, extractCanonicalIdeaId, ideaPath } from "./ideaSlug";
import { readAllIdeas, readIdeaById, readIdeaPage, upsertIdeas } from "./ideaStore";
import { portalCard } from "./rights";
import { scoreBestOfBestStory, selectDiverseBestStories } from "./layoutExamples";
import { memoryKvDocStore, setDocStore } from "./storage";
import { buildCreatorBriefs } from "./creatorStudio";
import { extractMoneyFlowSignals } from "./moneyFlows";
import {
  buildDomainAccelerationHeatmap,
  buildStorylineTrends,
  buildStoryScatterPoints,
  extractQuantitativeFacts,
} from "./storyTrendAnalytics";
import { synthesizeReport } from "./synthesize";
import { distillStoryBrief } from "./storyBrief";
import { buildDeterministicVentureIdea, ideaConvictionScore } from "./ideaQuality";
import { buildPageMetadata, DEFAULT_OG_IMAGE } from "./seoMeta";
import type { GeneratedIdea, ReportEvent } from "./types";
import type { TrendBoard } from "./trendPulseStore";

function sampleStory(overrides: Partial<ReportEvent> = {}): ReportEvent {
  return {
    id: "st-hub-1",
    source: "cnbc-finance",
    title: "Spot Bitcoin ETF records $1.4B weekly institutional inflow as Treasury yields ease",
    url: "https://cnbc.com/story/btc-etf",
    publishedAt: Date.now() - 2 * 3_600_000,
    score: 210,
    who: "Institutional funds",
    what: "ETF inflows hit $1.4B",
    when: "Dec 4, 2026",
    where: "Global",
    why: "Rate expectations shifted",
    how: "Spot ETF creations",
    summary: "Institutional inflows accelerated across spot Bitcoin ETFs.",
    excerpt: "Net spot inflows reached $1.4B while 10-year Treasury yields dropped 12 bps.",
    contentBasis: "rss-excerpt",
    impacts: ["Technology", "Innovation"],
    signals: ["etf inflow", "treasury yield"],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: ["Web3 & Crypto", "Money Flows & Capital"],
    categories: ["Web3 & Crypto", "Stocks & Markets"],
    alsoOn: ["coindesk", "marketwatch"],
    enrichment: {
      summary: "Institutional investors allocated $1.4B into spot Bitcoin ETFs as Treasury yields softened.",
      keyPoints: [
        "$1.4B net weekly inflow across US spot crypto ETFs",
        "10-year Treasury yield declined 12 bps after softer CPI data",
        "Corporate treasury desks expanded liquidity hedging",
      ],
      significance: "Confirms renewed institutional risk appetite across digital assets and macro liquidity.",
      entities: ["Bitcoin ETF", "US Treasury"],
      sentiment: "positive",
      impactScore: 88,
      confidence: "high",
      whatToWatch: ["Next FOMC dot plot"],
      model: "groq/llama",
      generatedAt: Date.now(),
    },
    ...overrides,
  };
}

function sampleIdea(overrides: Partial<GeneratedIdea> = {}): GeneratedIdea {
  return {
    id: "idea-flow-1",
    storyId: "st-hub-1",
    storyTitle: "Spot Bitcoin ETF records $1.4B weekly institutional inflow as Treasury yields ease",
    title: "Institutional ETF & Treasury Flow Radar",
    problem: "RIAs and CFOs lack a unified daily view of spot crypto ETF creations versus Treasury yield shifts.",
    inspiration: "$1.4B weekly spot ETF inflow coincided with a 12 bps Treasury yield move.",
    description: "Automated liquidity alert and client-ready brief mapping ETF inflows against bond yields.",
    audience: "Independent RIAs and corporate treasury analysts",
    approach: "2-week MVP aggregating daily ETF creation tables and US Treasury Fiscal Data.",
    whyNow: "Institutional crypto allocations and rate volatility are moving in lockstep.",
    categories: ["Stocks & Markets", "Web3 & Crypto"],
    topics: ["Money Flows & Capital", "Web3 & Crypto"],
    novelty: 84,
    feasibility: 90,
    marketSignal: 88,
    model: "groq/llama",
    generatedAt: Date.now() - 1800_000,
    ...overrides,
  };
}

test("ideaSlug builds canonical SEO paths and readIdeaById resolves both hot and cold-vaulted ideas", async () => {
  const idea = sampleIdea();
  const slug = buildIdeaSlug(idea);
  assert.match(slug, /^institutional-etf-treasury-flow-radar.*opportunity--idea-flow-1$/);
  assert.equal(ideaPath(idea), `/ideas/${slug}`);
  assert.equal(extractCanonicalIdeaId(slug), "idea-flow-1");
  assert.equal(extractCanonicalIdeaId("idea-flow-1"), "idea-flow-1");

  setDocStore(memoryKvDocStore());
  const olderIdea = sampleIdea({
    id: "idea-vaulted-99",
    storyId: "st-old",
    title: "SBA Set-Aside Bid Radar",
    generatedAt: Date.now() - 20 * 86_400_000,
  });
  // Force olderIdea into a cold vault shard via hotLimit: 1.
  await upsertIdeas([olderIdea, idea], { hotLimit: 1, maxPerShard: 10 });

  const hotFound = await readIdeaById(slug);
  assert.equal(hotFound?.id, "idea-flow-1");
  const vaultFound = await readIdeaById("sba-set-aside-bid-radar-opportunity--idea-vaulted-99");
  assert.equal(vaultFound?.id, "idea-vaulted-99");
});

test("buildCreatorBriefs scores trend, hook, value-add, and shelf-life with hooks and beat sheets", () => {
  const now = Date.now();
  const stories = [
    sampleStory({ id: "st-hub-1", publishedAt: now - 3600_000 }),
    sampleStory({
      id: "st-hub-2",
      source: "bls-latest",
      title: "US economy adds 245,000 jobs as AI infrastructure hiring surges 34%",
      categories: ["Jobs & Careers", "Data & Analytics"],
      topics: ["Jobs & Labor", "Data & Analytics"],
      alsoOn: ["cnbc-finance"],
      publishedAt: now - 5 * 3600_000,
    }),
  ];
  const board: TrendBoard = {
    generatedAt: now,
    nextRunAt: now + 3_600_000,
    durationMs: 120,
    model: "groq/llama",
    sources: ["google", "gnews"],
    degraded: false,
    boardNumber: 9,
    geo: "global",
    items: [
      {
        key: "bitcoin-etf",
        rank: 1,
        title: "Bitcoin ETF Inflows",
        category: "Web3 & Crypto",
        summary: "Institutional ETF inflows hit $1.4B.",
        momentum: "breaking",
        mentions: { google: 50_000 },
        storyIds: ["st-hub-1"],
      },
    ],
  };

  const briefs = buildCreatorBriefs({
    stories,
    board,
    ideas: [sampleIdea()],
    views: { "st-hub-1": { total: 420, human: 300, nonHuman: 120, updatedAt: now } },
    now,
  });

  assert.equal(briefs.length, 2);
  const top = briefs[0]!;
  assert.ok(top.creatorScore >= 70 && top.creatorScore <= 100);
  assert.ok(top.trendScore >= 70);
  assert.equal(top.hooks.length, 3);
  assert.equal(top.outlineBeats.length, 4);
  assert.equal(top.matchedTrendTitle, "Bitcoin ETF Inflows");
  assert.match(top.linkedIdeaHref ?? "", /^\/ideas\/.*--idea-flow-1$/);
});

test("storyTrendAnalytics builds concrete storylines, scatter points, heatmap, and clean hard-data facts", () => {
  const now = Date.now();
  const stories = [
    sampleStory({ id: "s1", publishedAt: now - 2 * 3600_000 }),
    sampleStory({
      id: "s2",
      source: "oilprice",
      title: "Brent crude oil jumps 6.4% as OPEC extends output cuts",
      categories: ["Commodities & Trade"],
      topics: ["Commodities & Macro"],
      alsoOn: ["investing-comm"],
      publishedAt: now - 4 * 3600_000,
      enrichment: {
        summary: "Oil markets repriced higher after OPEC+ extended curbs.",
        keyPoints: ["Brent crude rallied 6.4% in Asian trading"],
        significance: "Higher energy costs ripple into freight and inflation.",
        entities: ["OPEC", "Brent"],
        sentiment: "negative",
        impactScore: 84,
        confidence: "high",
        whatToWatch: ["EIA inventories"],
        model: "groq/llama",
        generatedAt: now,
      },
    }),
    sampleStory({
      id: "s3",
      source: "federal-register",
      title: "Treasury and Commerce announce $3.2B semiconductor manufacturing grant under 2026 rule",
      excerpt: "Federal Register rulemaking opens $3.2B domestic manufacturing grant applications.",
      categories: ["Politics", "Business Opportunities"],
      topics: ["Money Flows & Capital"],
      enrichment: undefined,
      publishedAt: now - 8 * 3600_000,
    }),
  ];

  const storylines = buildStorylineTrends(stories, null, [sampleIdea({ storyId: "s1" })], now, 5);
  assert.ok(storylines.length >= 2);
  assert.ok(storylines.every((l) => l.relevantStories.length >= 1));
  assert.ok(storylines.every((l) => l.dailyCounts.length === 7));

  const scatter = buildStoryScatterPoints(stories, [sampleIdea({ storyId: "s1" })], now, 10);
  assert.equal(scatter.length, 3);
  assert.ok(scatter.every((p) => p.impact >= 40 && p.impact <= 100 && p.velocity >= 10));

  const facts = extractQuantitativeFacts(stories, 10);
  assert.ok(facts.some((f) => f.figure === "$1.4B"));
  assert.ok(facts.some((f) => f.figure === "6.4%"));
  assert.ok(facts.every((f) => f.figure !== "2026"));

  const heatmap = buildDomainAccelerationHeatmap(stories, now);
  assert.ok(heatmap.length >= 2);
  assert.ok(heatmap.every((h) => h.count24h >= 1 && h.acceleration > 0));

  const flows = extractMoneyFlowSignals(stories, now, 10);
  assert.ok(flows.totalInflows >= 1);
  assert.ok(flows.sectors.some((s) => s.sector === "Crypto & On-Chain" && s.totalCount >= 1));
  assert.ok(flows.sectors.some((s) => s.sector === "Gold, Oil & Commodities" && s.totalCount >= 1));
  assert.ok(flows.sectors.some((s) => s.sector === "Gov Grants & Tariffs" && s.totalCount >= 1));
});

test("synthesizeReport executiveSummary uses multi-source phrasing without raw source counts", async () => {
  const report = await synthesizeReport(
    [
      {
        source: "federal-register",
        title: "Federal Register publishes AI procurement rule",
        url: "https://federalregister.gov/doc/1",
        publishedAt: Date.now(),
        contentBasis: "api-metadata",
      },
    ],
    ["federal-register", "cnbc-finance"],
    [],
  );
  assert.match(report.executiveSummary, /multiple live/i);
  assert.doesNotMatch(report.executiveSummary, /\d+\s+live source/i);
});

test("distillStoryBrief and buildDeterministicVentureIdea dissect religion, cosmos, fraud safety, and insurance authentically", () => {
  const fraudStory = sampleStory({
    id: "st-fraud-1",
    source: "ftc-scams",
    title: "FTC warns of AI voice-cloning grandparent scam draining $45M from families",
    excerpt: "Consumers reported surging deepfake impersonation calls targeting wire transfers.",
    categories: ["Fraud & User Safety"],
    topics: ["Cybercrime, Fraud & Safety"],
    enrichment: undefined,
  });
  const fraudBrief = distillStoryBrief(fraudStory);
  assert.equal(fraudBrief.dissection.lens, "Fraud & User Safety Shield");
  assert.match(fraudBrief.dissection.affectedGroup, /consumers|families/i);
  const fraudIdea = buildDeterministicVentureIdea(fraudStory);
  assert.match(fraudIdea.title, /Scam, Deepfake & Recall Protection Shield/i);

  const insuranceStory = sampleStory({
    id: "st-ins-1",
    source: "insurance-jrnl",
    title: "Property reinsurers raise catastrophe bond spreads 18% after severe storm losses",
    excerpt: "Specialty underwriters tightened wildfire and flood deductibles across coastal counties.",
    categories: ["Insurance & Industries"],
    topics: ["Insurance & Risk"],
    enrichment: undefined,
  });
  const insBrief = distillStoryBrief(insuranceStory);
  assert.equal(insBrief.dissection.lens, "Insurance & Risk Architecture");
  const insIdea = buildDeterministicVentureIdea(insuranceStory);
  assert.match(insIdea.title, /Specialty Underwriting & Claims Risk Radar/i);

  const religionStory = sampleStory({
    id: "st-rel-1",
    source: "religion-news",
    title: "Global Ramadan and Hajj pilgrimage agencies roll out digital crowd permits for 2M travelers",
    excerpt: "Congregation leaders coordinate multilingual travel and charity verification.",
    categories: ["Religion & Culture"],
    topics: ["Religion & Faith Events"],
    enrichment: undefined,
  });
  const relBrief = distillStoryBrief(religionStory);
  assert.equal(relBrief.dissection.lens, "Faith & Cultural Events");
  const relIdea = buildDeterministicVentureIdea(religionStory);
  assert.match(relIdea.title, /Pilgrimage, Faith Calendar & Community Ops Platform/i);

  const cosmosStory = sampleStory({
    id: "st-cos-1",
    source: "nasa-universe",
    title: "James Webb Telescope uncovers oxygen-rich exoplanet atmosphere around nearby red dwarf star",
    excerpt: "Astronomers released raw JWST spectral catalogs for independent verification.",
    categories: ["Cosmos & Discoveries"],
    topics: ["Stars, Galaxies & Cosmos"],
    enrichment: undefined,
  });
  const cosBrief = distillStoryBrief(cosmosStory);
  assert.equal(cosBrief.dissection.lens, "Cosmos & Scientific Discovery");
  const cosIdea = buildDeterministicVentureIdea(cosmosStory);
  assert.match(cosIdea.title, /Live Sky-Event & Cosmic Discovery Explorer/i);

  // Story-grounding & generic-wrapper penalty in ideaConvictionScore
  const now = Date.now();
  const grounded = sampleIdea({
    validation: {
      hypothesis: "RIAs will run daily ETF flow alerts",
      firstExperiment: "Send a 7-day daily ETF vs Treasury yield sheet to 25 independent RIAs.",
      successMetric: "10+ RIAs sign up for paid daily alerts",
      weekOne: ["Build feed", "Send to 25 RIAs", "Collect paid feedback"],
      costEstimate: "$25",
    },
    generatedAt: now,
  });
  const generic = sampleIdea({
    title: "All-in-one AI wrapper platform",
    problem: "People want better insights faster across markets.",
    inspiration: "General tech momentum.",
    description: "An AI-powered platform for everything that leverages AI to revolutionize workflows.",
    approach: "Build a dashboard.",
    whyNow: "AI is growing.",
    generatedAt: now,
  });
  assert.ok(
    ideaConvictionScore(grounded, now) > ideaConvictionScore(generic, now) + 8,
    "Grounded quantitative idea must decisively outrank generic AI wrapper",
  );
});

test("buildPageMetadata enforces SERP clamps, canonical path, default 1200x630 og:image, and Twitter card", () => {
  const meta = buildPageMetadata({
    title: "A Very Long Editorial Title That Exceeds Sixty-Eight Characters For Search Engine Optimization Testing",
    description:
      "A very detailed meta description that deliberately exceeds the 158 character SERP limit so we verify word-boundary clamping works cleanly without chopping words in half on live routes.",
    path: "/analytics",
  });
  assert.ok(typeof meta.title === "string" && meta.title.length <= 68);
  assert.ok(typeof meta.description === "string" && meta.description.length <= 158);
  assert.equal(meta.alternates?.canonical, "/analytics");
  const ogImages = meta.openGraph?.images;
  assert.ok(Array.isArray(ogImages) && ogImages.length === 1);
  assert.equal((ogImages[0] as { url: string; width: number; height: number }).url, DEFAULT_OG_IMAGE);
  assert.equal((ogImages[0] as { url: string; width: number; height: number }).width, 1200);
  assert.equal((meta.twitter as { card: string; images: string[] }).card, "summary_large_image");
  assert.deepEqual((meta.twitter as { card: string; images: string[] }).images, [DEFAULT_OG_IMAGE]);
});

test("readAllIdeas and readIdeaPage return all ideas across hot + cold vault shards with server-side sort, filter, and search", async () => {
  setDocStore(memoryKvDocStore());
  const now = Date.now();
  const fiveIdeas: GeneratedIdea[] = [
    sampleIdea({ id: "idea-v1", storyId: "sv1", title: "Quantum Vault Guard", categories: ["Cybersecurity"], novelty: 95, marketSignal: 80, generatedAt: now - 5 * 86_400_000 }),
    sampleIdea({ id: "idea-v2", storyId: "sv2", title: "Wildfire Cat-Bond Radar", categories: ["Insurance & Industries"], novelty: 70, marketSignal: 96, generatedAt: now - 4 * 86_400_000 }),
    sampleIdea({ id: "idea-v3", storyId: "sv3", title: "Pilgrimage Crowd Ops Hub", categories: ["Religion & Culture"], novelty: 82, marketSignal: 78, generatedAt: now - 3 * 86_400_000 }),
    sampleIdea({ id: "idea-h1", storyId: "sh1", title: "JWST Exoplanet Kit", categories: ["Cosmos & Discoveries"], novelty: 88, marketSignal: 84, generatedAt: now - 2 * 3_600_000 }),
    sampleIdea({ id: "idea-h2", storyId: "sh2", title: "Deepfake Invoice Shield", categories: ["Fraud & User Safety"], novelty: 76, marketSignal: 92, generatedAt: now - 1 * 3_600_000 }),
  ];

  // Force 3 ideas into cold vault shards and keep only 2 in hot ideas.json.
  await upsertIdeas(fiveIdeas, { hotLimit: 2, maxPerShard: 2 });

  const all = await readAllIdeas({ fresh: true });
  assert.equal(all.length, 5, "readAllIdeas must merge hot + cold shards without truncation");

  const newestPage = await readIdeaPage(2, 0, "newest");
  assert.equal(newestPage.total, 5);
  assert.equal(newestPage.vaultTotal, 5);
  assert.equal(newestPage.ideas[0]?.id, "idea-h2");

  const bySignal = await readIdeaPage(5, 0, "signal");
  assert.equal(bySignal.ideas[0]?.id, "idea-v2", "Vaulted high-signal idea must rank #1 when sorting by signal");

  const byNovelty = await readIdeaPage(5, 0, "novelty");
  assert.equal(byNovelty.ideas[0]?.id, "idea-v1", "Vaulted high-novelty idea must rank #1 when sorting by novelty");

  const catFiltered = await readIdeaPage(10, 0, "conviction", { category: "Religion & Culture" });
  assert.equal(catFiltered.total, 1);
  assert.equal(catFiltered.ideas[0]?.id, "idea-v3");

  const searched = await readIdeaPage(10, 0, "conviction", { query: "wildfire" });
  assert.equal(searched.total, 1);
  assert.equal(searched.ideas[0]?.id, "idea-v2");
});

test("scoreBestOfBestStory promotes high-impact assessed corroborated stories over brand-new unassessed chatter, and selectDiverseBestStories diversifies desks", () => {
  const now = Date.now();
  const flagship = portalCard(
    sampleStory({
      id: "flagship-1",
      title: "Major global AI export treaty signed across 28 nations",
      categories: ["Politics"],
      publishedAt: now - 6 * 3_600_000,
      alsoOn: ["bbc-world", "dw-world", "politico"],
      enrichment: {
        summary: "Twenty-eight nations signed a binding compute export framework.",
        keyPoints: ["Takes effect in 90 days"],
        significance: "Redraws global GPU supply chains.",
        entities: ["G7"],
        sentiment: "neutral",
        impactScore: 95,
        confidence: "high",
        whatToWatch: ["BIS rules"],
        model: "groq/llama",
        generatedAt: now - 5 * 3_600_000,
      },
    }),
  );

  const brandNewUnassessed = portalCard(
    sampleStory({
      id: "new-unassessed-1",
      source: "techcrunch",
      title: "Startup launches new AI developer API with $5M seed round",
      categories: ["AI"],
      publishedAt: now - 5 * 60_000,
      alsoOn: [],
      score: 12,
      enrichment: undefined,
    }),
  );

  const flagshipScore = scoreBestOfBestStory(flagship, 250, now);
  const newScore = scoreBestOfBestStory(brandNewUnassessed, 0, now);
  assert.ok(
    flagshipScore > newScore + 10,
    `Expected corroborated 95-impact assessed story (${flagshipScore.toFixed(1)}) to outrank fresh unassessed item (${newScore.toFixed(1)})`,
  );

  const pool = [
    portalCard(sampleStory({ id: "ai-1", categories: ["AI"] })),
    portalCard(sampleStory({ id: "ai-2", categories: ["AI"] })),
    portalCard(sampleStory({ id: "sec-1", categories: ["Cybersecurity"] })),
    portalCard(sampleStory({ id: "mkt-1", categories: ["Stocks & Markets"] })),
    portalCard(sampleStory({ id: "cos-1", categories: ["Cosmos & Discoveries"] })),
  ];
  const used = new Set<string>();
  const diverse = selectDiverseBestStories(pool, 4, used, 1);
  assert.equal(diverse.length, 4);
  assert.equal(
    new Set(diverse.map((c) => c.categories[0])).size,
    4,
    "Top cross-category picks should span 4 distinct desks",
  );
});
