import { SOURCES, type SourceId, type Topic } from "./types";
import { SOURCE_ASSESSMENTS } from "./sourceAssessments";
import type { IngestionRunRecord } from "./rawLog";

/**
 * Pure audit & architecture model powering the `/admin#process-flow`
 * Process Flow, Methodology, 20-Source Registry, and Improvement Plan.
 */

export type SourceAuditStatus = "healthy" | "degraded" | "failing" | "untried";

export interface SourceAuditRow {
  id: SourceId;
  label: string;
  accent: string;
  type: string;
  method: string;
  cadence: string;
  quality: string;
  coverage: Topic[];
  description: string;
  runsChecked: number;
  okRuns: number;
  failedRuns: number;
  notModifiedRuns: number;
  itemsFetched: number;
  successPct: number | null;
  status: SourceAuditStatus;
  lastError: string | null;
}

export interface SourceAuditSummary {
  totalConfigured: number;
  runsAnalyzed: number;
  healthyCount: number;
  degradedCount: number;
  failingCount: number;
  untriedCount: number;
  rows: SourceAuditRow[];
}

export interface PipelineStage {
  step: string;
  title: string;
  cadence: string;
  modules: string[];
  summary: string;
  rulesAndGates: string[];
  outputs: string[];
}

export interface WireCollectorInfo {
  id: string;
  label: string;
  scope: "Global" | "Regional (11 Geos)" | "Archive";
  access: string;
  role: string;
}

export interface SourceImprovementItem {
  priority: "P0" | "P1" | "P2" | "P3" | "P4";
  title: string;
  problem: string;
  fix: string;
  impact: string;
}

export const PIPELINE_STAGES: readonly PipelineStage[] = [
  {
    step: "01",
    title: "Multi-Source Intake & Rights Boundary",
    cadence: "Every 30 min (Cloudflare Cron)",
    modules: ["ingest.ts", "feedParse.ts", "sourceCursors.ts", "rights.ts"],
    summary:
      "Polls 20 configured Story Archive sources (RSS 2.0, Atom, Firebase JSON, GitHub Search REST) using conditional ETag / Last-Modified HTTP 304 cursors plus 1 automatic retry per source.",
    rulesAndGates: [
      "Zero stored article bodies — only headline, canonical URL, timestamp, engagement score, and a publisher feed teaser capped at 280 chars.",
      "Every story receives an explicit Content Basis label: Publisher Excerpt, Publisher Metadata, or Headline Only.",
      "Each run writes an immutable telemetry snapshot into STORE_KV (raw/ingestion-runs.json, last 48 runs).",
    ],
    outputs: ["RawEvent[]", "raw/ingestion-runs.json", "source-cursors.json"],
  },
  {
    step: "02",
    title: "Dedup, Content Safety & 18-Desk Classification",
    cadence: "Inline on every ingest",
    modules: ["storyArchive.ts", "dedup.ts", "contentSafety.ts", "categories.ts", "relevance.ts"],
    summary:
      "Normalizes URLs (stripping UTM/tracking params) into stable permalink IDs (source-xxxxxxx), folds cross-source duplicates into one card, enforces family-safety, and scores founder relevance.",
    rulesAndGates: [
      "7-day syndication clustering merges matching events into one canonical story listing other outlets under alsoOn.",
      "Headline rewrites by publishers are logged transparently under revisions[] rather than silently overwritten.",
      "Deterministic 18-desk taxonomy + founder-relevance weights prioritize AI, Security, Infra, Funding & Biotech over consumer deal fluff.",
    ],
    outputs: ["stories.json (append-only, cap 2,000)", "5W1H + Desk Labels", "Founder Relevance Score"],
  },
  {
    step: "03",
    title: "Multi-Provider AI Editorial Assessment (v4)",
    cadence: "30-min Cron + 4-Slot Rotation",
    modules: ["enrich.ts", "storyBrief.ts", "opsWatchdog.ts"],
    summary:
      "Fetches readable article context ephemerally (never stored) and runs our cascading free LLM router to author an original 25-second founder briefing under strict HOUSE_VOICE anti-slop rules.",
    rulesAndGates: [
      "Failover chain: FreeLLMAPI pool → OpenRouter → Groq → Kilo Code → honest deterministic fallback (never disguised as AI).",
      "HTTP 429 cools only that model; HTTP 5xx trips the provider breaker; guard/TTS/embedding models are filtered out via NON_CHAT regex.",
      "Outputs structured summary, 3–5 keyPoints, 90-day riskAngle, opportunityAngle, builderMove, impactScore (0–100), and verifiable whatToWatch milestones.",
    ],
    outputs: ["StoryEnrichment (v4)", "6D Causal Flow & 6F Paper Dossier", "ops-heartbeat.json"],
  },
  {
    step: "04",
    title: "Startup Idea Generation & Conviction Ranking",
    cadence: "Slot 0 of 4-Slot Rotation (every 2h) + on-demand",
    modules: ["ideaEngine.ts", "ideaQuality.ts", "ideaStore.ts"],
    summary:
      "Transforms freshly assessed stories (their riskAngle, opportunityAngle, entities, and optional audience socialPulse) into concrete, problem-first startup & micro-SaaS venture blueprints.",
    rulesAndGates: [
      "Every idea must specify a named paying Target Buyer (ICP), concrete 2-Week MVP Wedge, Why Now trigger, and a 7-Day Validation & Smoke Test.",
      "passesIdeaGate rejects generic filler and bans legacy 'Productize:' headline stubs.",
      "ideaConvictionScore (1–99) ranks genuine AI Venture Briefs ahead of deterministic structured blueprints so /ideas defaults to highest-conviction opportunities.",
    ],
    outputs: ["ideas.json (cap 2,000)", "/ideas Conviction Board", "Story-linked Venture Cards"],
  },
  {
    step: "05",
    title: "TrendPulse Wire (11 Geos), Themes, Perspectives & Art",
    cadence: "Every 4h per Geo Edition + Slots 1–3",
    modules: ["trendPulseCollect.ts", "trendPulse.ts", "themeSynthesis.ts", "perspectivePipeline.ts", "storyImages.ts"],
    summary:
      "Combines 8 keyless Wire collectors across Global + 10 countries (US, IN, GB, PK, AE, DE, NG, BR, CA, AU) with archive cross-links, cross-story themes, multilingual reactions, and sourced story artwork.",
    rulesAndGates: [
      "Multilingual TREND_BLOCKLIST filters adult/NSFW noise across EN, UR, AR, HI, JA, DE, PT, FR, ES before synthesis.",
      "Hallucination gate rejects synthesized trends unsupported by collector evidence; rank deltas and daysOn streaks come strictly from real history.",
      "Story art prioritizes publisher/Wikipedia/Openverse photography with honest attribution credits.",
    ],
    outputs: ["11 TrendPulse Boards (/trends)", "90-Day Executive Action Brief", "themes.json & perspectives"],
  },
  {
    step: "06",
    title: "Instant Indexing, 60s Reader Gate & Monetization (Next Steps)",
    cadence: "Continuous on publish + live user visits",
    modules: ["instantIndex.ts", "ReaderGate.tsx", "adsense.ts", "siteAnalytics.ts"],
    summary:
      "Pushes fresh story/launch URLs to search engines, captures high-intent readers into Cloudflare KV, monetizes public traffic cleanly via Google AdSense, and prepares for an optional Pro tier.",
    rulesAndGates: [
      "IndexNow (with 6h 429 cooldown) + Google WebSub hub accelerate Bing, ChatGPT Search, and Googlebot crawl discovery.",
      "Hardened 60-second registration pass unlocks /trends, /ideas & /tools while exempting SEO/AI/AdSense crawlers (Mediapartners-Google, AdsBot-Google).",
      "Next Steps: Complete AdSense site approval (pub-2056965961729778, Ads.txt Authorised), execute P0–P2 source upgrades, grow leads to 500–1,000, then launch optional $25/mo Pro (ad-free, trend alerts, CSV/API, deep playbooks).",
    ],
    outputs: ["indexnow-ledger.json", "subscribers.json", "site-analytics.json", "AdSense Auto Ads"],
  },
];

export const TREND_WIRE_COLLECTORS: readonly WireCollectorInfo[] = [
  {
    id: "hackernews",
    label: "Hacker News Algolia",
    scope: "Global",
    access: "Algolia HN Search API",
    role: "Real-time builder & startup front-page velocity.",
  },
  {
    id: "newsnow",
    label: "NewsNow Hot Lists",
    scope: "Global",
    access: "Product Hunt, GitHub Trending & Steam lists",
    role: "Product launches, open-source breakout repos, and gaming surges.",
  },
  {
    id: "google",
    label: "Google Trends RSS",
    scope: "Regional (11 Geos)",
    access: "Keyless regional Google Trends daily RSS",
    role: "Breakout search spikes with approximate traffic volume.",
  },
  {
    id: "wikipedia",
    label: "Wikipedia Top Pageviews",
    scope: "Regional (11 Geos)",
    access: "Wikimedia REST API (per wikiLang)",
    role: "Mainstream curiosity surges filtered for service/list noise.",
  },
  {
    id: "gnews",
    label: "Google News RSS",
    scope: "Regional (11 Geos)",
    access: "Localized Google News RSS feeds",
    role: "Regional breaking headlines across 10 country editions + Global.",
  },
  {
    id: "reddit",
    label: "Reddit Pulse",
    scope: "Global",
    access: "OpenCLI / JSON (best-effort; degrades on edge IPs)",
    role: "Community sentiment and comment tension when reachable.",
  },
  {
    id: "youtube",
    label: "YouTube Trends",
    scope: "Global",
    access: "OpenCLI / optional API (degrades on Workers without Atom/API)",
    role: "Creator & explainer momentum around major tech shifts.",
  },
  {
    id: "archive",
    label: "Internal Story Archive",
    scope: "Archive",
    access: "2,000-story STORE_KV recency-decayed index",
    role: "Grounds Wire trends with deep-read links back to /story/[id].",
  },
];

export const SOURCE_IMPROVEMENT_PLAN: readonly SourceImprovementItem[] = [
  {
    priority: "P0",
    title: "Repair 4 Edge-Dead Sources, Unthrottle ArXiv & Batch KV Cursors",
    problem:
      "In the latest 48 Cloudflare Worker runs, 4 sources returned 0% (instagram: child_process.spawn unsupported on Workers; youtube: opencli unavailable; reddit: datacenter IP block; fiercebiotech: 403 WAF), arxiv-ai/robotics hit 403 on concurrent export.arxiv.org fetches, and parallel cursor writes triggered a KV PUT 429 on verge.",
    fix:
      "Auto-disable opencli on Cloudflare Workers; replace YouTube CLI with keyless YouTube Channel Atom XML feeds (youtube.com/feeds/videos.xml?channel_id=...) for top AI/founder channels; swap datacenter-blocked Reddit JSON for OAuth2 client_credentials or Lobsters (lobste.rs/rss); switch ArXiv to staggered rss.arxiv.org/rss/cs.AI + cs.RO + cs.LG; replace fiercebiotech with FDA Press / BioSpace RSS; batch all source-cursors.json updates into 1 single KV write per ingest run.",
    impact: "Lifts effective source availability from 14/20 (70%) to 20/20 (100%) and eliminates KV 429 write races.",
  },
  {
    priority: "P1",
    title: "Add Primary Frontier AI Lab & Cloud Engineering Feeds",
    problem:
      "We currently wait for TechCrunch, The Verge, or HN to echo major model releases, SDK changes, and infrastructure postmortems hours after primary publication.",
    fix:
      "Add direct keyless RSS/Atom feeds from OpenAI News, Anthropic, Google DeepMind / Google AI Blog, Hugging Face Blog & Daily Papers, Cloudflare Blog, AWS What's New, GitHub Blog, and Simon Willison.",
    impact: "Cuts breaking-story latency by 2–6 hours and dramatically sharpens AI / Software & Dev briefs.",
  },
  {
    priority: "P2",
    title: "Add Primary Security Advisories & Regulatory Feeds (High-Conviction Idea Fuel)",
    problem:
      "Our highest-conviction (90+) startup ideas come from urgent compliance, governance, and exploit catalysts, yet we lack primary CVE, regulatory, and policy feeds.",
    fix:
      "Ingest CISA Known Exploited Vulnerabilities (KEV) JSON feed, Krebs on Security, BleepingComputer, Ars Technica Policy/Tech, MIT Technology Review, and FTC / SEC / Federal Register tech press RSS.",
    impact: "Feeds concrete regulatory deadlines and zero-day operational risks straight into /ideas and the /trends 90-Day Playbook.",
  },
  {
    priority: "P3",
    title: "Authenticate GitHub Search & Upgrade Worker-Native Audience Pulse",
    problem:
      "Unauthenticated GitHub Search is capped at 60 req/hr and only pulls cumulative high-star repos; socialPulse comment harvesting relies on local OpenCLI and sits idle on Cloudflare Workers.",
    fix:
      "Add an optional read-only GITHUB_TOKEN (5,000 req/hr) plus a breakout-repo query (created:>7d stars:>150); fetch top HN comment demand signals directly via the keyless Algolia HN Items API for socialPulse on Workers.",
    impact: "Catches fast-rising developer tools on day 1 and restores real audience tension quotes inside startup idea prompts.",
  },
  {
    priority: "P4",
    title: "Source ROI & Conviction Attribution Feedback Loop",
    problem:
      "All sources are polled on the same 30-minute cadence regardless of how many high-impact stories or high-conviction startup ideas they actually produce.",
    fix:
      "Surface per-source yield in /admin/manager (% of stories reaching Impact >= 80, AI Venture Briefs with Conviction >= 85, and reader reactions) so low-signal consumer feeds can be down-weighted and high-ROI primary sources prioritized.",
    impact: "Focuses free LLM quota and reader attention on the exact feeds that earn repeat visits and future $25/mo Pro conversions.",
  },
];

const STATUS_SORT_ORDER: Record<SourceAuditStatus, number> = {
  failing: 0,
  degraded: 1,
  healthy: 2,
  untried: 3,
};

/**
 * Aggregate live `raw/ingestion-runs.json` telemetry with static source
 * assessments across all configured Story Archive sources.
 */
export function summarizeSourceAudit(runs: readonly IngestionRunRecord[]): SourceAuditSummary {
  const assessmentById = new Map(SOURCE_ASSESSMENTS.map((a) => [a.id, a]));
  const stats = new Map<
    SourceId,
    { ok: number; fail: number; notMod: number; items: number; lastError: string | null }
  >();

  for (const run of runs) {
    for (const s of run.sources ?? []) {
      const cur = stats.get(s.id) ?? { ok: 0, fail: 0, notMod: 0, items: 0, lastError: null };
      if (s.ok) {
        cur.ok += 1;
      } else {
        cur.fail += 1;
        if (s.error) cur.lastError = s.error;
      }
      if (s.notModified) cur.notMod += 1;
      cur.items += Number(s.items) || 0;
      stats.set(s.id, cur);
    }
  }

  const allIds = Object.keys(SOURCES) as SourceId[];
  const rows: SourceAuditRow[] = allIds.map((id) => {
    const meta = SOURCES[id];
    const assessment = assessmentById.get(id);
    const st = stats.get(id);
    const okRuns = st?.ok ?? 0;
    const failedRuns = st?.fail ?? 0;
    const runsChecked = okRuns + failedRuns;
    const successPct = runsChecked > 0 ? Math.round((okRuns / runsChecked) * 100) : null;

    let status: SourceAuditStatus = "untried";
    if (successPct !== null) {
      if (successPct >= 90) status = "healthy";
      else if (successPct >= 25) status = "degraded";
      else status = "failing";
    }

    return {
      id,
      label: meta.label,
      accent: meta.accent,
      type: assessment?.reliability.type ?? "editorial",
      method: assessment?.access.method ?? "Public feed",
      cadence: assessment?.cadence ?? "daily",
      quality: assessment?.reliability.quality ?? "medium",
      coverage: assessment?.coverage ?? [],
      description: assessment?.description ?? meta.label,
      runsChecked,
      okRuns,
      failedRuns,
      notModifiedRuns: st?.notMod ?? 0,
      itemsFetched: st?.items ?? 0,
      successPct,
      status,
      lastError: st?.lastError ?? null,
    };
  });

  rows.sort((a, b) => {
    const statusDiff = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    if (b.itemsFetched !== a.itemsFetched) return b.itemsFetched - a.itemsFetched;
    return a.label.localeCompare(b.label);
  });

  return {
    totalConfigured: allIds.length,
    runsAnalyzed: runs.length,
    healthyCount: rows.filter((r) => r.status === "healthy").length,
    degradedCount: rows.filter((r) => r.status === "degraded").length,
    failingCount: rows.filter((r) => r.status === "failing").length,
    untriedCount: rows.filter((r) => r.status === "untried").length,
    rows,
  };
}
