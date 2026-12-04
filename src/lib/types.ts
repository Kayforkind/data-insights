// Core domain types for the Navigators Insights daily report.

export type ImpactDimension =
  | "Information Security"
  | "Technology"
  | "Innovation"
  | "Lifestyle & Hacks";

export const IMPACT_DIMENSIONS: ImpactDimension[] = [
  "Information Security",
  "Technology",
  "Innovation",
  "Lifestyle & Hacks",
];

// Focused topic tags — finer-grained than impact dimensions.
export type Topic =
  | "Artificial Intelligence"
  | "Robotics"
  | "Open Source"
  | "Developer Tools"
  | "Cybersecurity"
  | "Hardware & Chips"
  | "Startups & Funding"
  | "Research"
  | "Consumer Tech"
  | "Climate Tech"
  | "Biotech & Health"
  | "Web3 & Crypto"
  | "Space Tech"
  | "Quantum Computing"
  | "EdTech"
  | "Stocks & Equities"
  | "Commodities & Macro"
  | "Money Flows & Capital"
  | "Data & Analytics"
  | "Jobs & Labor"
  | "Demographics & Immigration"
  | "Motivation & Leadership"
  | "Religion & Faith Events"
  | "Stars, Galaxies & Cosmos"
  | "Cybercrime, Fraud & Safety"
  | "Insurance & Risk"
  | "Supply Chain & Industries";

export const TOPICS: Topic[] = [
  "Artificial Intelligence",
  "Robotics",
  "Open Source",
  "Developer Tools",
  "Cybersecurity",
  "Hardware & Chips",
  "Startups & Funding",
  "Research",
  "Consumer Tech",
  "Climate Tech",
  "Biotech & Health",
  "Web3 & Crypto",
  "Space Tech",
  "Quantum Computing",
  "EdTech",
  "Stocks & Equities",
  "Commodities & Macro",
  "Money Flows & Capital",
  "Data & Analytics",
  "Jobs & Labor",
  "Demographics & Immigration",
  "Motivation & Leadership",
  "Religion & Faith Events",
  "Stars, Galaxies & Cosmos",
  "Cybercrime, Fraud & Safety",
  "Insurance & Risk",
  "Supply Chain & Industries",
];

/**
 * Broad newspaper-style news sections. "Top News" is a computed view (the
 * highest-signal stories), never assigned by the classifier — see lib/categories.ts.
 */
export type NewsCategory =
  | "Top News"
  | "Gaming"
  | "Software & Dev"
  | "Robotics & Makers"
  | "Web3 & Crypto"
  | "Startups & Products"
  | "Cybersecurity"
  | "Biotech & Health"
  | "Climate & Energy"
  | "Space"
  | "Business & Finance"
  | "Stocks & Markets"
  | "Commodities & Trade"
  | "Data & Analytics"
  | "Jobs & Careers"
  | "Business Opportunities"
  | "Demographics & Migration"
  | "Motivation & Mindset"
  | "Religion & Culture"
  | "Cosmos & Discoveries"
  | "Fraud & User Safety"
  | "Insurance & Industries"
  | "Consumer Tech"
  | "Politics"
  | "US Domestic"
  | "State Domestic"
  | "International"
  | "AI"
  | "Research"
  | "Other";

export type SourceId =
  | "hackernews"
  | "producthunt"
  | "techcrunch"
  | "thehackernews"
  | "reddit"
  | "github"
  | "arxiv-ai"
  | "arxiv-robotics"
  | "ieee-spectrum"
  | "verge"
  | "engadget"
  | "canary-media"
  | "carbon-brief"
  | "endpoints"
  | "stat-news"
  | "defiant"
  | "spacenews"
  | "gen-biotech"
  | "youtube"
  | "instagram"
  | "openai-news"
  | "deepmind-blog"
  | "huggingface-blog"
  | "simon-willison"
  | "cloudflare-blog"
  | "github-blog"
  | "lobsters"
  | "cisa-kev"
  | "krebs-security"
  | "bleepingcomputer"
  | "arstechnica"
  | "mit-tech-review"
  | "ftc-press"
  | "npr-politics"
  | "thehill"
  | "politico"
  | "bbc-world"
  | "digg"
  | "rest-of-world"
  | "sifted"
  | "nikkei-asia"
  | "dw-world"
  | "france24"
  | "aljazeera"
  | "scmp"
  | "cna-asia"
  | "nature-news"
  | "quanta"
  | "phys-org"
  | "fast-company"
  | "federal-register"
  | "sec-press"
  | "fed-press"
  | "fda-press"
  | "nist-news"
  | "nsf-news"
  | "energy-gov"
  | "gao-reports"
  | "uk-gov"
  | "ecb-press"
  | "eu-parliament"
  | "un-news"
  | "worldbank-news"
  | "cnbc-finance"
  | "marketwatch"
  | "seeking-alpha"
  | "coindesk"
  | "cointelegraph"
  | "decrypt"
  | "investing-comm"
  | "oilprice"
  | "eia-energy"
  | "pew-research"
  | "ourworldindata"
  | "census-gov"
  | "bls-latest"
  | "fred-blog"
  | "canada-ircc"
  | "prb-pop"
  | "hn-jobs"
  | "sba-fedreg"
  | "entrepreneur"
  | "psyche-aeon"
  | "religion-news"
  | "pew-religion"
  | "vatican-news"
  | "conv-religion"
  | "nasa-universe"
  | "nasa-breaking"
  | "universe-today"
  | "earthsky"
  | "sciencedaily-sp"
  | "sciencedaily-top"
  | "smithsonian-sci"
  | "ftc-scams"
  | "doj-press"
  | "dark-reading"
  | "malwarebytes"
  | "cpsc-recalls"
  | "insurance-jrnl"
  | "artemis-ins"
  | "supplychain-dive"
  | "mfg-dive"
  | "retail-dive"
  | "healthcare-dive"
  | "housingwire"
  | "abc-au"
  | "rba-au"
  | "disrupt-africa"
  | "african-biz"
  | "latamlist"
  | "mercopress"
  | "thehindu-tech"
  | "inc42"
  | "rbi-press"
  | "cern-courier"
  | "eso-space"
  | "ec-press"
  | "statescoop"
  | "routefifty";

export interface SourceMeta {
  id: SourceId;
  label: string;
  accent: string; // tailwind-ish hex used in charts/badges
}

export const SOURCES: Record<SourceId, SourceMeta> = {
  hackernews: { id: "hackernews", label: "Hacker News", accent: "#ff6600" },
  producthunt: { id: "producthunt", label: "Product Hunt", accent: "#da552f" },
  techcrunch: { id: "techcrunch", label: "TechCrunch", accent: "#0a9648" },
  thehackernews: { id: "thehackernews", label: "The Hacker News", accent: "#b3122d" },
  reddit: { id: "reddit", label: "Reddit", accent: "#ff4500" },
  github: { id: "github", label: "GitHub Trending", accent: "#6e40c9" },
  "arxiv-ai": { id: "arxiv-ai", label: "ArXiv (AI)", accent: "#b31b1b" },
  "arxiv-robotics": { id: "arxiv-robotics", label: "ArXiv (Robotics)", accent: "#8c2f0d" },
  "ieee-spectrum": { id: "ieee-spectrum", label: "IEEE Spectrum", accent: "#00629b" },
  verge: { id: "verge", label: "The Verge", accent: "#5200ff" },
  engadget: { id: "engadget", label: "Engadget", accent: "#0e9ce0" },
  "canary-media": { id: "canary-media", label: "Canary Media", accent: "#0d7c66" },
  "carbon-brief": { id: "carbon-brief", label: "Carbon Brief", accent: "#1a7a4c" },
  endpoints: { id: "endpoints", label: "Endpoints News", accent: "#0052cc" },
  "stat-news": { id: "stat-news", label: "STAT News", accent: "#0080a0" },
  defiant: { id: "defiant", label: "The Defiant", accent: "#9b59b6" },
  spacenews: { id: "spacenews", label: "SpaceNews", accent: "#1a3a5c" },
  "gen-biotech": { id: "gen-biotech", label: "GEN Biotech", accent: "#005a7a" },
  youtube: { id: "youtube", label: "YouTube", accent: "#ff0000" },
  instagram: { id: "instagram", label: "Instagram", accent: "#e1306c" },
  "openai-news": { id: "openai-news", label: "OpenAI News", accent: "#10a37f" },
  "deepmind-blog": { id: "deepmind-blog", label: "Google DeepMind", accent: "#4285f4" },
  "huggingface-blog": { id: "huggingface-blog", label: "Hugging Face", accent: "#ffb000" },
  "simon-willison": { id: "simon-willison", label: "Simon Willison", accent: "#6366f1" },
  "cloudflare-blog": { id: "cloudflare-blog", label: "Cloudflare Blog", accent: "#f38020" },
  "github-blog": { id: "github-blog", label: "GitHub Blog", accent: "#8b5cf6" },
  lobsters: { id: "lobsters", label: "Lobsters", accent: "#ac130d" },
  "cisa-kev": { id: "cisa-kev", label: "CISA Advisories", accent: "#005ea2" },
  "krebs-security": { id: "krebs-security", label: "Krebs on Security", accent: "#991b1b" },
  bleepingcomputer: { id: "bleepingcomputer", label: "BleepingComputer", accent: "#1d4ed8" },
  arstechnica: { id: "arstechnica", label: "Ars Technica", accent: "#ff4e00" },
  "mit-tech-review": { id: "mit-tech-review", label: "MIT Tech Review", accent: "#d9232e" },
  "ftc-press": { id: "ftc-press", label: "FTC Regulatory", accent: "#1e3a8a" },
  "npr-politics": { id: "npr-politics", label: "NPR Politics", accent: "#2563eb" },
  thehill: { id: "thehill", label: "The Hill", accent: "#1d4ed8" },
  politico: { id: "politico", label: "Politico", accent: "#dc2626" },
  "bbc-world": { id: "bbc-world", label: "BBC World", accent: "#b91c1c" },
  digg: { id: "digg", label: "Digg", accent: "#1c66eb" },
  "rest-of-world": { id: "rest-of-world", label: "Rest of World", accent: "#0f766e" },
  sifted: { id: "sifted", label: "Sifted (Europe)", accent: "#be185d" },
  "nikkei-asia": { id: "nikkei-asia", label: "Nikkei Asia", accent: "#1e3a8a" },
  "dw-world": { id: "dw-world", label: "DW (Deutsche Welle)", accent: "#0369a1" },
  france24: { id: "france24", label: "France 24", accent: "#0284c7" },
  aljazeera: { id: "aljazeera", label: "Al Jazeera", accent: "#b45309" },
  scmp: { id: "scmp", label: "SCMP (Asia)", accent: "#1d4ed8" },
  "cna-asia": { id: "cna-asia", label: "CNA (Asia-Pacific)", accent: "#dc2626" },
  "nature-news": { id: "nature-news", label: "Nature", accent: "#7c2d12" },
  quanta: { id: "quanta", label: "Quanta Magazine", accent: "#c2410c" },
  "phys-org": { id: "phys-org", label: "Phys.org", accent: "#047857" },
  "fast-company": { id: "fast-company", label: "Fast Company", accent: "#334155" },
  "federal-register": { id: "federal-register", label: "US Federal Register", accent: "#1e3a8a" },
  "sec-press": { id: "sec-press", label: "US SEC Filings & Press", accent: "#1d4ed8" },
  "fed-press": { id: "fed-press", label: "Federal Reserve", accent: "#0f766e" },
  "fda-press": { id: "fda-press", label: "US FDA Announcements", accent: "#0369a1" },
  "nist-news": { id: "nist-news", label: "NIST (US Standards)", accent: "#2563eb" },
  "nsf-news": { id: "nsf-news", label: "US National Science Foundation", accent: "#4338ca" },
  "energy-gov": { id: "energy-gov", label: "US Dept. of Energy", accent: "#047857" },
  "gao-reports": { id: "gao-reports", label: "US GAO Audit Reports", accent: "#334155" },
  "uk-gov": { id: "uk-gov", label: "UK GOV.UK Official", accent: "#1d4ed8" },
  "ecb-press": { id: "ecb-press", label: "European Central Bank", accent: "#003399" },
  "eu-parliament": { id: "eu-parliament", label: "European Parliament", accent: "#1e40af" },
  "un-news": { id: "un-news", label: "United Nations News", accent: "#0284c7" },
  "worldbank-news": { id: "worldbank-news", label: "World Bank Data & News", accent: "#0369a1" },
  "cnbc-finance": { id: "cnbc-finance", label: "CNBC Markets & Finance", accent: "#005594" },
  marketwatch: { id: "marketwatch", label: "MarketWatch", accent: "#00873c" },
  "seeking-alpha": { id: "seeking-alpha", label: "Seeking Alpha Markets", accent: "#d97706" },
  coindesk: { id: "coindesk", label: "CoinDesk", accent: "#f59e0b" },
  cointelegraph: { id: "cointelegraph", label: "Cointelegraph", accent: "#ca8a04" },
  decrypt: { id: "decrypt", label: "Decrypt", accent: "#7c3aed" },
  "investing-comm": { id: "investing-comm", label: "Investing.com Commodities", accent: "#b45309" },
  oilprice: { id: "oilprice", label: "OilPrice Energy & Metals", accent: "#92400e" },
  "eia-energy": { id: "eia-energy", label: "US EIA Commodity Data", accent: "#0d9488" },
  "pew-research": { id: "pew-research", label: "Pew Research Center", accent: "#b45309" },
  ourworldindata: { id: "ourworldindata", label: "Our World in Data", accent: "#0284c7" },
  "census-gov": { id: "census-gov", label: "US Census Indicators", accent: "#0f766e" },
  "bls-latest": { id: "bls-latest", label: "US Bureau of Labor Statistics", accent: "#1e3a8a" },
  "fred-blog": { id: "fred-blog", label: "St. Louis Fed (FRED Data)", accent: "#047857" },
  "canada-ircc": { id: "canada-ircc", label: "Canada Immigration (IRCC)", accent: "#dc2626" },
  "prb-pop": { id: "prb-pop", label: "Population Reference Bureau", accent: "#9a3412" },
  "hn-jobs": { id: "hn-jobs", label: "YC & Tech Jobs (HN)", accent: "#059669" },
  "sba-fedreg": { id: "sba-fedreg", label: "US Small Business Admin (SBA)", accent: "#d97706" },
  entrepreneur: { id: "entrepreneur", label: "Entrepreneur", accent: "#b45309" },
  "psyche-aeon": { id: "psyche-aeon", label: "Psyche & Human Dynamics", accent: "#be185d" },
  "religion-news": { id: "religion-news", label: "Religion News Service", accent: "#7c3aed" },
  "pew-religion": { id: "pew-religion", label: "Pew Research (Religion)", accent: "#9333ea" },
  "vatican-news": { id: "vatican-news", label: "Vatican News (Global)", accent: "#b45309" },
  "conv-religion": { id: "conv-religion", label: "The Conversation (Religion)", accent: "#6d28d9" },
  "nasa-universe": { id: "nasa-universe", label: "NASA Universe (Stars & Galaxies)", accent: "#1d4ed8" },
  "nasa-breaking": { id: "nasa-breaking", label: "NASA Breaking Discoveries", accent: "#0284c7" },
  "universe-today": { id: "universe-today", label: "Universe Today", accent: "#4338ca" },
  earthsky: { id: "earthsky", label: "EarthSky (Cosmos & Sky)", accent: "#0369a1" },
  "sciencedaily-sp": { id: "sciencedaily-sp", label: "ScienceDaily (Space & Time)", accent: "#1e40af" },
  "sciencedaily-top": { id: "sciencedaily-top", label: "ScienceDaily (Discoveries)", accent: "#0f766e" },
  "smithsonian-sci": { id: "smithsonian-sci", label: "Smithsonian Science & Nature", accent: "#b45309" },
  "ftc-scams": { id: "ftc-scams", label: "FTC Scam & Fraud Alerts", accent: "#dc2626" },
  "doj-press": { id: "doj-press", label: "US DOJ (Cybercrime & Fraud)", accent: "#991b1b" },
  "dark-reading": { id: "dark-reading", label: "Dark Reading", accent: "#b91c1c" },
  malwarebytes: { id: "malwarebytes", label: "Malwarebytes Scam & Threat Labs", accent: "#2563eb" },
  "cpsc-recalls": { id: "cpsc-recalls", label: "US CPSC Product Safety Recalls", accent: "#ea580c" },
  "insurance-jrnl": { id: "insurance-jrnl", label: "Insurance Journal", accent: "#0f766e" },
  "artemis-ins": { id: "artemis-ins", label: "Artemis (Catastrophe & Risk)", accent: "#0d9488" },
  "supplychain-dive": { id: "supplychain-dive", label: "Supply Chain Dive", accent: "#0369a1" },
  "mfg-dive": { id: "mfg-dive", label: "Manufacturing Dive", accent: "#475569" },
  "retail-dive": { id: "retail-dive", label: "Retail Dive", accent: "#db2777" },
  "healthcare-dive": { id: "healthcare-dive", label: "Healthcare Dive", accent: "#0891b2" },
  housingwire: { id: "housingwire", label: "HousingWire (Real Estate)", accent: "#a16207" },
  "abc-au": { id: "abc-au", label: "ABC News Australia", accent: "#0058cc" },
  "rba-au": { id: "rba-au", label: "Reserve Bank of Australia", accent: "#1d428a" },
  "disrupt-africa": { id: "disrupt-africa", label: "Disrupt Africa", accent: "#d97706" },
  "african-biz": { id: "african-biz", label: "African Business", accent: "#b45309" },
  latamlist: { id: "latamlist", label: "LatamList", accent: "#0d9488" },
  mercopress: { id: "mercopress", label: "MercoPress LatAm", accent: "#1e40af" },
  "thehindu-tech": { id: "thehindu-tech", label: "The Hindu Tech", accent: "#1d3557" },
  inc42: { id: "inc42", label: "Inc42 India", accent: "#e11d48" },
  "rbi-press": { id: "rbi-press", label: "Reserve Bank of India", accent: "#1e3a8a" },
  "cern-courier": { id: "cern-courier", label: "CERN Courier", accent: "#0053a1" },
  "eso-space": { id: "eso-space", label: "European Southern Observatory", accent: "#0284c7" },
  "ec-press": { id: "ec-press", label: "European Commission Official", accent: "#003399" },
  statescoop: { id: "statescoop", label: "StateScoop", accent: "#2563eb" },
  routefifty: { id: "routefifty", label: "Route Fifty", accent: "#0f766e" },
};

export type ContentBasis = "title-only" | "rss-excerpt" | "api-metadata";

/**
 * A correction/revision observed at ingest time: the source materially changed
 * the story (new headline vs. what we archived). The previous headline is kept
 * so the story page can show a transparent correction log.
 */
export interface StoryRevision {
  /** The superseded headline (the one we previously archived). */
  previousTitle: string;
  /** The headline that replaced it. */
  newTitle: string;
  /** When we noticed the change. */
  notedAt: number;
}

/** Raw, source-native item normalized into a common shape. */
export interface RawEvent {
  source: SourceId;
  title: string;
  url: string;
  author?: string;
  publishedAt: number; // epoch ms
  score?: number; // upvotes / points
  /** Publisher feed teaser only; never article HTML. */
  excerpt?: string;
  /** Thumbnail from the feed or public API, not scraped article HTML. */
  imageUrl?: string;
  contentBasis: ContentBasis;
  tags?: string[];
  /** Audience pulse from the originating platform (top comments, not a second card). */
  socialPulse?: SocialPulse;
}

/** Synthesized event with 5W1H fields and impact classification. */
export interface ReportEvent {
  id: string;
  source: SourceId;
  title: string;
  url: string;
  publishedAt: number;
  score?: number;
  who: string;
  what: string;
  when: string;
  where: string;
  why: string;
  how: string;
  /** Our classification dek — not a republished article. */
  summary: string;
  /** Capped publisher feed teaser, if the feed supplied one. */
  excerpt?: string;
  imageUrl?: string;
  contentBasis: ContentBasis;
  impacts: ImpactDimension[];
  signals: string[]; // keywords driving classification
  ideasWorthExploring: string[];
  whatToWatch: string[];
  topics: Topic[];
  /** Broad news-section categories, primary first. Backfilled on read for
   * stories archived before this field existed. */
  categories?: NewsCategory[];
  /** Other sources running the same story (cross-source dedup, lib/dedup.ts).
   * The canonical story absorbs syndicated copies instead of the archive
   * growing duplicate cards. */
  alsoOn?: SourceId[];
  /** Previous headlines when a source corrected/rewrote its story
   * (lib/storyArchive.ts merge step). */
  revisions?: StoryRevision[];
  /** Last time ingest refreshed this story with a material change. */
  updatedAt?: number;
  /* * Cached editorial assessment; filled lazily by lib/enrich.ts. */
  enrichment?: StoryEnrichment;
  /** Art-direction "hard instructions" written by the story-image studio
   * (lib/storyImages.ts) — copied to the database so the illustration can be
   * regenerated from these exact instructions at any time. */
  storyImagePrompt?: string;
  /** Museum-label credit when the card image was FOUND (Wikipedia/Openverse)
   * rather than source-supplied or painted. Kept so the honesty labels stay
   * intact about where each image came from. */
  imageCredit?: string;
  /** Why this is winning on the source site — idea-engine context, not a comment dump. */
  socialPulse?: SocialPulse;
}

/** Compact audience signal copied from Reddit / YouTube / Instagram winners. */
export interface SocialPulse {
  platform: "reddit" | "youtube" | "instagram" | "hackernews" | "digg";
  score?: number;
  commentCount?: number;
  reactions: { author: string; text: string; score?: number }[];
}

export type Sentiment = "positive" | "neutral" | "negative";

/** Editorial assessment of the underlying article (our own words, never the
 * publisher's text). Produced by the free-model provider chain in lib/enrich.ts.
 */
export interface StoryEnrichment {
  /** 2–3 sentence plain-words summary of the full article. */
  summary: string;
  /** 3–5 concrete takeaways. */
  keyPoints: string[];
  /** Why it matters — significance for founders/operators. */
  significance: string;
  /** Optional 1-line concrete action a technical founder/engineer should consider. */
  builderMove?: string;
  /** Optional 1-sentence 90-day operational, security, dependency, or competitive risk. */
  riskAngle?: string;
  /** Optional 1-sentence product wedge, cost/speed gain, or architecture upside. */
  opportunityAngle?: string;
  /** Evidence and concrete signals examined to form this analysis. */
  whatWeLookedAt?: string[];
  /** Explicit thesis on why this initiative/shift could succeed, stall, or move the needle. */
  whyItCouldSucceedOrMatter?: string;
  /** Numbered 3-step tactical action checklist for founders and operators. */
  actionChecklist?: string[];
  /** Companies/people/orgs mentioned. */
  entities: string[];
  /** Tone of the event for operators. */
  sentiment: Sentiment;
  /** 0–100 — how strongly this should register on a founder's radar. */
  impactScore: number;
  /** How much the engine trusts this assessment (article text availability). */
  confidence: "high" | "medium" | "low";
  /** Concrete signals to monitor next. */
  whatToWatch: string[];
  /** Provider/model that produced the analysis ("deterministic" if fallback). */
  model: string;
  /** Schema/prompt version stamp — assessments older than the current
   * ASSESSMENT_VERSION (lib/enrich.ts) are re-run by the scheduler policy. */
  assessmentVersion?: number;
  /** Which capability of the provider chain produced this (lib/enrich.ts
   * CHAIN_VERSION). A *fallback* stamped by an older chain is retried
   * immediately: it records a chain that could not answer, not a story that
   * cannot be analyzed, so it must not wait out FALLBACK_RETRY_MS after a fix. */
  chainVersion?: number;
  generatedAt: number;
}

/**
 * A product/startup idea distilled from one story's assessment.
 * Problem-first and inspiration-linked: every idea names the concrete pain it
 * removes and the story detail that sparked it.
 */
export interface GeneratedIdea {
  /** Stable id: hash of the inspiration story + idea title (dedupe key). */
  id: string;
  /** The inspiration source — links the idea back to the story page. */
  storyId: string;
  storyTitle: string;
  storyUrl?: string;
  title: string;
  /** The specific problem this removes — always the lead field. */
  problem: string;
  /** Which detail of the story sparked the idea. */
  inspiration: string;
  /** High-level: what it is and how it works. */
  description: string;
  /** What an MVP looks like / first concrete step. */
  approach?: string;
  /** Who has this problem. */
  audience?: string;
  /** Why this is newly possible or urgent. */
  whyNow?: string;
  /** Specific signals, pain points, and market evidence examined. */
  whatWeLookedAt?: string;
  /** Explicit viability thesis explaining why this venture can win. */
  whyItCanSucceed?: string;
  /** Named incumbents or legacy workflows and the exact gap left open. */
  incumbentGap?: string;
  /** Product form selected because it best fits the problem. */
  format?: string;
  /** Sections of the inspiration story (primary first). */
  categories: NewsCategory[];
  topics: Topic[];
  /** 0–100 engine estimate: how original the angle is. */
  novelty: number;
  /** 0–100 engine estimate: buildability for a small team. */
  feasibility: number;
  /** Impact score of the inspiration story — the market signal. */
  marketSignal: number;
  /** Concrete validation plan: how a founder would test this idea cheaply
   * before committing to build it. */
  validation?: IdeaValidation;
  /** Engine that produced it ("deterministic" if fallback). */
  model: string;
  generatedAt: number;
}

/** A cheap, concrete way to test an idea before building it. */
export interface IdeaValidation {
  /** The falsifiable bet this idea rests on. */
  hypothesis: string;
  /** The first cheap experiment to run. */
  firstExperiment: string;
  /** The number/metric that proves or kills the hypothesis. */
  successMetric: string;
  /** 3 concrete steps for week one. */
  weekOne: string[];
  /** Rough cost/time of the first experiment. */
  costEstimate: string;
}

/**
 * A thesis synthesized ACROSS stories (not one story's assessment): several
 * live stories pointing at the same underlying shift, what it implies, and
 * the scenario to watch.
 */
export interface CrossStoryTheme {
  /** Stable key: topic + 3-day bucket, e.g. "Artificial Intelligence:2026-08-26T". */
  key: string;
  topic: string;
  storyIds: string[];
  /** 2–4 sentence thesis connecting the stories. */
  thesis: string;
  /** Concrete implications for founders/operators. */
  implications: string[];
  /** One scenario worth watching, with its trigger. */
  watchScenario: string;
  /** Engine that produced it ("deterministic" if fallback). */
  model: string;
  generatedAt: number;
}

export interface ImpactSection {
  dimension: ImpactDimension;
  events: ReportEvent[];
}

export interface SourceBreakdown {
  source: SourceId;
  count: number;
}

export interface TopicSection {
  topic: Topic;
  events: ReportEvent[];
}

export interface DailyReport {
  date: string; // ISO yyyy-mm-dd
  generatedAt: number;
  totalEvents: number;
  events: ReportEvent[];
  byImpact: ImpactSection[];
  byTopic: TopicSection[];
  bySource: SourceBreakdown[];
  topThemes: { theme: string; count: number }[];
  executiveSummary: string;
  keyQuestions: string[];
  sourcesUsed: SourceId[];
  sourcesFailed: SourceId[];
  /** Present on reports generated after the unlicensed portal contract. */
  rights?: {
    licensedFullText: false;
    storesArticleHtml: false;
    maxExcerptChars: number;
    notice: string;
  };
}
