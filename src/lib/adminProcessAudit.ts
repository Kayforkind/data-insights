import { SOURCES, type GeneratedIdea, type ReportEvent, type SourceId, type Topic } from "./types";
import { SOURCE_ASSESSMENTS } from "./sourceAssessments";
import { ideaConvictionScore } from "./ideaQuality";
import type { ReactionCounts } from "./reactions";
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
  archivedCount: number;
  successPct: number | null;
  status: SourceAuditStatus;
  lastError: string | null;
}

export interface SourceAuditSummary {
  totalConfigured: number;
  runsAnalyzed: number;
  windowSpanHours: number | null;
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
  scope: "Global" | "Regional (8 World Macro-Regions)" | "Archive";
  access: string;
  role: string;
}

export interface SourceImprovementItem {
  priority: "P0" | "P1" | "P2" | "P3" | "P4";
  status: "shipped" | "active";
  title: string;
  problem: string;
  fix: string;
  impact: string;
}

export interface SourceRoiRow {
  id: SourceId;
  label: string;
  accent: string;
  archivedStories: number;
  corroborations: number;
  highImpactStories: number;
  ideasSparked: number;
  highConvictionIdeas: number;
  readerReactions: number;
  roiScore: number;
}

export const PIPELINE_STAGES: readonly PipelineStage[] = [
  {
    step: "01",
    title: "Multi-Source Intake & Rights Boundary",
    cadence: "Every 30 min (Cloudflare Cron)",
    modules: ["ingest.ts", "feedParse.ts", "sourceCursors.ts", "rights.ts"],
    summary:
      "Polls multiple verified global, financial, government, central-bank, observatory, R&D, safety, and industry sources (Digg multi-source clusters, primary AI labs, CISA KEV, FTC/SEC/central-bank releases, global wires, security advisories, RSS 2.0, Atom, Algolia HN, GitHub Leaders + Day-1 Breakouts, keyless YouTube Atom) using batched ETag / Last-Modified HTTP 304 cursors.",
    rulesAndGates: [
      "Zero stored article bodies — only headline, canonical URL, timestamp, engagement score, and a publisher feed teaser capped at 280 chars.",
      "All per-URL conditional cursors flush in one single atomic KV write per run (eliminating KV PUT 429 races).",
      "Each run writes an immutable telemetry snapshot into STORE_KV (raw/ingestion-runs.json, last 48 runs).",
    ],
    outputs: ["RawEvent[]", "raw/ingestion-runs.json", "source-cursors.json"],
  },
  {
    step: "02",
    title: "Dedup, Content Safety & 29-Desk Classification",
    cadence: "Inline on every ingest",
    modules: ["storyArchive.ts", "dedup.ts", "contentSafety.ts", "categories.ts", "relevance.ts"],
    summary:
      "Normalizes URLs (stripping UTM/tracking params) into stable permalink IDs (source-xxxxxxx), folds cross-source duplicates into one card, enforces family-safety, and scores founder relevance.",
    rulesAndGates: [
      "7-day syndication clustering merges matching events into one canonical story listing other outlets under alsoOn.",
      "Headline rewrites by publishers are logged transparently under revisions[] rather than silently overwritten.",
      "Deterministic 29-desk taxonomy + founder-relevance weights prioritize high-signal shifts across AI, markets, money flows, policy, safety, insurance, science, cosmos, and world events over consumer deal fluff.",
      "Stories past the 2,000 hot window auto-spill into permanent 1,500-story KV cold shards (stories-vault-YYYY-MM-01.json) + quarterly search indexes before trimming — zero stories ever roll off.",
    ],
    outputs: ["stories.json (2,000 hot) + stories-vault-* (permanent, 0 roll-off)", "5W1H + Desk Labels", "Founder Relevance Score"],
  },
  {
    step: "03",
    title: "Multi-Provider AI Editorial Assessment (v6)",
    cadence: "30-min Cron + 4-Slot Rotation",
    modules: ["enrich.ts", "storyBrief.ts", "opsWatchdog.ts"],
    summary:
      "Fetches readable article context ephemerally (never stored) and runs our cascading free LLM router to author an evidence-backed founder dossier under strict HOUSE_VOICE anti-slop rules.",
    rulesAndGates: [
      "Failover chain: FreeLLMAPI pool → OpenRouter → Groq → Kilo Code → honest deterministic fallback (never disguised as AI).",
      "HTTP 429 cools only that model; HTTP 5xx trips the provider breaker; guard/TTS/embedding models are filtered out via NON_CHAT regex.",
      "Outputs structured 4–6 sentence summary, What We Looked At evidence list, 4–5 keyPoints, Why It Could Succeed / Move the Needle thesis, 90-day riskAngle, opportunityAngle, builderMove, 3-step actionChecklist, and verifiable whatToWatch milestones.",
    ],
    outputs: ["StoryEnrichment (v6)", "6D Causal Flow & 6F Paper Dossier", "ops-heartbeat.json"],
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
    outputs: ["ideas.json (2,000 hot) + ideas-vault-* (permanent, 0 roll-off)", "/ideas Conviction Board", "Story-linked Venture Cards"],
  },
  {
    step: "05",
    title: "TrendPulse Wire (8 World Macro-Regions), Themes, Perspectives & Art",
    cadence: "Every 4h per Macro-Region Edition + Slots 1–3",
    modules: ["trendPulseCollect.ts", "trendPulse.ts", "themeSynthesis.ts", "perspectivePipeline.ts", "storyImages.ts"],
    summary:
      "Combines 8 keyless Wire collectors across Global + 7 major world macro-regions (United States, Europe & UK, India & South Asia, East Asia & Pacific, Middle East & Gulf, Americas, Africa) with multi-country pooling, politics & policy coverage, archive cross-links, and convergence themes.",
    rulesAndGates: [
      "Multilingual TREND_BLOCKLIST filters adult/NSFW noise across EN, UR, AR, HI, JA, DE, PT, FR, ES before synthesis.",
      "Hallucination gate rejects synthesized trends unsupported by collector evidence; rank deltas and daysOn streaks come strictly from real history.",
      "Story art prioritizes publisher/Wikipedia/Openverse photography with honest attribution credits.",
    ],
    outputs: ["8 World Macro-Region Boards (/trends)", "Deep Signal Analysis & 90-Day Playbook", "themes.json & perspectives"],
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
    scope: "Regional (8 World Macro-Regions)",
    access: "Keyless multi-country Google Trends daily RSS pooled per macro-region",
    role: "Breakout search spikes with approximate traffic volume.",
  },
  {
    id: "wikipedia",
    label: "Wikipedia Top Pageviews",
    scope: "Regional (8 World Macro-Regions)",
    access: "Wikimedia REST API (per wikiLang)",
    role: "Mainstream curiosity surges filtered for service/list noise.",
  },
  {
    id: "gnews",
    label: "Google News RSS",
    scope: "Regional (8 World Macro-Regions)",
    access: "Localized multi-country Google News RSS feeds pooled per region",
    role: "Regional breaking tech, politics & macro headlines across 7 macro-regions + Global.",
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
    status: "shipped",
    title: "Repair 4 Edge-Dead Sources, Unthrottle ArXiv & Batch KV Cursors",
    problem:
      "In prior Cloudflare Worker runs, 4 sources failed (instagram/youtube child_process.spawn, reddit IP block, fiercebiotech 403 WAF), concurrent export.arxiv.org fetches hit 403, and parallel cursor writes triggered KV PUT 429.",
    fix:
      "Auto-disabled opencli on Cloudflare Workers; moved YouTube to 6 keyless Channel Atom XML feeds; added Reddit OAuth2 + clean edge skip; replaced WAF-blocked fiercebiotech with GEN Biotech; switched ArXiv to staggered rss.arxiv.org + Atom API fallback; switched HN to 1-request Algolia API; batched all source-cursors.json updates into 1 KV write per run.",
    impact: "Eliminates edge failures and KV 429 write contention across the entire ingest fleet.",
  },
  {
    priority: "P1",
    status: "shipped",
    title: "Add Primary Frontier AI Lab & Cloud Engineering Feeds",
    problem:
      "Secondary press outlets introduced 2–6 hours of lag on primary frontier model releases, open-weight launches, and infrastructure engineering postmortems.",
    fix:
      "Added direct keyless RSS/Atom feeds from OpenAI News, Google DeepMind, Hugging Face Blog, Simon Willison, Cloudflare Blog, GitHub Blog, and Lobsters.",
    impact: "Cuts breaking-story latency by 2–6 hours and sharpens AI & Software/Dev briefs.",
  },
  {
    priority: "P2",
    status: "shipped",
    title: "Add Primary Security Advisories & Regulatory Feeds (High-Conviction Idea Fuel)",
    problem:
      "Urgent CVE exploitation deadlines and regulatory enforcement actions spark our highest-conviction (90+) B2B SaaS ideas, yet we had no direct government or investigative security feeds.",
    fix:
      "Added official CISA Known Exploited Vulnerabilities (KEV) JSON catalog, Krebs on Security, BleepingComputer, Ars Technica, MIT Tech Review, and FTC Regulatory Press RSS.",
    impact: "Feeds concrete remediation deadlines and policy triggers straight into /ideas and the /trends 90-Day Playbook.",
  },
  {
    priority: "P3",
    status: "shipped",
    title: "GitHub Day-1 Breakouts & Worker-Native Algolia HN Social Pulse",
    problem:
      "GitHub search only tracked cumulative >500-star repos and OpenCLI socialPulse stayed idle on Cloudflare Workers.",
    fix:
      "Upgraded fetchGitHub with optional GITHUB_TOKEN auth + created:>7d stars:>80 Day-1 Breakout discovery, and added Worker-native Algolia HN comment extraction inside fetchSocialPulse().",
    impact: "Surfaces day-1 open-source breakouts and feeds real practitioner pain quotes into Startup Idea generation.",
  },
  {
    priority: "P4",
    status: "shipped",
    title: "Source ROI & Conviction Attribution Feedback Loop",
    problem:
      "Raw item volume masked which sources actually generated Impact 80+ stories and Conviction 85+ AI Venture Briefs.",
    fix:
      "Added computeSourceRoi() attribution in /admin/manager ranking every source by high-impact stories, high-conviction startup ideas, corroborations, and reader reactions.",
    impact: "Gives the Site Manager live ROI visibility to tune desk weightings toward repeat visits and future $25/mo Pro demand.",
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
export function summarizeSourceAudit(
  runs: readonly IngestionRunRecord[],
  archivedBySource?: Partial<Record<SourceId, number>>,
): SourceAuditSummary {
  const assessmentById = new Map(SOURCE_ASSESSMENTS.map((a) => [a.id, a]));
  const stats = new Map<
    SourceId,
    { ok: number; fail: number; notMod: number; items: number; lastError: string | null }
  >();

  let minAt = Number.POSITIVE_INFINITY;
  let maxAt = Number.NEGATIVE_INFINITY;
  for (const run of runs) {
    if (typeof run.at === "number" && Number.isFinite(run.at)) {
      if (run.at < minAt) minAt = run.at;
      if (run.at > maxAt) maxAt = run.at;
    }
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

  const windowSpanHours =
    runs.length >= 2 && Number.isFinite(minAt) && Number.isFinite(maxAt) && maxAt >= minAt
      ? Math.round(((maxAt - minAt) / 3_600_000) * 10) / 10
      : null;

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
      archivedCount: archivedBySource?.[id] ?? 0,
      successPct,
      status,
      lastError: st?.lastError ?? null,
    };
  });

  rows.sort((a, b) => {
    const statusDiff = STATUS_SORT_ORDER[a.status] - STATUS_SORT_ORDER[b.status];
    if (statusDiff !== 0) return statusDiff;
    if (b.archivedCount !== a.archivedCount) return b.archivedCount - a.archivedCount;
    if (b.itemsFetched !== a.itemsFetched) return b.itemsFetched - a.itemsFetched;
    return a.label.localeCompare(b.label);
  });

  return {
    totalConfigured: allIds.length,
    runsAnalyzed: runs.length,
    windowSpanHours,
    healthyCount: rows.filter((r) => r.status === "healthy").length,
    degradedCount: rows.filter((r) => r.status === "degraded").length,
    failingCount: rows.filter((r) => r.status === "failing").length,
    untriedCount: rows.filter((r) => r.status === "untried").length,
    rows,
  };
}

/**
 * Attribute downstream editorial impact, startup-idea conviction, and reader
 * engagement back to each source so the Site Manager sees true signal ROI.
 */
export function computeSourceRoi(
  stories: readonly ReportEvent[],
  ideas: readonly GeneratedIdea[],
  reactions: Record<string, ReactionCounts>,
  storyViews: Record<string, number> = {},
): SourceRoiRow[] {
  const storySource = new Map<string, SourceId>();
  const stats = new Map<
    SourceId,
    {
      archivedStories: number;
      corroborations: number;
      highImpactStories: number;
      ideasSparked: number;
      highConvictionIdeas: number;
      readerReactions: number;
    }
  >();

  const ensure = (id: SourceId) => {
    let cur = stats.get(id);
    if (!cur) {
      cur = {
        archivedStories: 0,
        corroborations: 0,
        highImpactStories: 0,
        ideasSparked: 0,
        highConvictionIdeas: 0,
        readerReactions: 0,
      };
      stats.set(id, cur);
    }
    return cur;
  };

  for (const s of stories) {
    if (!SOURCES[s.source]) continue;
    storySource.set(s.id, s.source);
    const cur = ensure(s.source);
    cur.archivedStories += 1;
    if ((s.enrichment?.impactScore ?? 0) >= 80) {
      cur.highImpactStories += 1;
    }
    const r = reactions[s.id];
    const views = storyViews[s.id] ?? 0;
    if (r) {
      cur.readerReactions += (r.like ?? 0) + (r.insight ?? 0) + (r.spark ?? 0);
    }
    if (views > 0) {
      // Weight views gently alongside explicit insight/spark reactions.
      cur.readerReactions += Math.min(25, Math.floor(views / 5));
    }
    for (const alt of s.alsoOn ?? []) {
      if (SOURCES[alt]) ensure(alt).corroborations += 1;
    }
  }

  for (const idea of ideas) {
    const src = storySource.get(idea.storyId);
    if (!src) continue;
    const cur = ensure(src);
    cur.ideasSparked += 1;
    if (ideaConvictionScore(idea) >= 85) {
      cur.highConvictionIdeas += 1;
    }
  }

  const rows: SourceRoiRow[] = (Object.keys(SOURCES) as SourceId[]).map((id) => {
    const meta = SOURCES[id];
    const st = ensure(id);
    const roiScore =
      st.highConvictionIdeas * 15 +
      st.highImpactStories * 5 +
      st.readerReactions * 8 +
      st.corroborations * 3 +
      Math.min(st.archivedStories, 40);
    return {
      id,
      label: meta.label,
      accent: meta.accent,
      ...st,
      roiScore,
    };
  });

  return rows.sort((a, b) => {
    if (b.roiScore !== a.roiScore) return b.roiScore - a.roiScore;
    if (b.archivedStories !== a.archivedStories) return b.archivedStories - a.archivedStories;
    return a.label.localeCompare(b.label);
  });
}
