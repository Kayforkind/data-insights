import type {
  DailyReport,
  ImpactDimension,
  ImpactSection,
  RawEvent,
  ReportEvent,
  SourceBreakdown,
  SourceId,
  Topic,
  TopicSection,
} from "./types";
import { IMPACT_DIMENSIONS, SOURCES, TOPICS } from "./types";
import { UNLICENSED_SURFACE, assertNoFullText } from "./rights";
import { basisSupportsAssessment, signalDek } from "./metaCopy";
import { hydrateMissingImages } from "./feedImage";
import { stableStoryId } from "./storyArchive";
import { deskHintFromTags } from "./socialTrends";
import { classifyCategories } from "./categories";

// ---- keyword lexicons for impact classification ----
const LEX: Record<ImpactDimension, string[]> = {
  "Information Security": [
    "breach", "vulnerab", "exploit", "malware", "ransomware", "phishing",
    "zero-day", "0day", "cve", "patch", "backdoor", "leak", "ddos",
    "hack", "cyber", "security", "auth", "encryption", "password", "token",
    "mitm", "supply chain", "data leak", "exfiltrat", "botnet", "trojan",
    "worm", "spyware", "firewall", "ids", "siem", "soc", "threat",
    "incident", "compliance", "gdpr", "sox", "hipaa", "pci",
  ],
  Technology: [
    "ai", "ml", "llm", "gpt", "model", "gpu", "cloud", "aws", "azure",
    "gcp", "kubernetes", "docker", "serverless", "saas", "api", "framework",
    "rust", "python", "typescript", "javascript", "react", "database",
    "performance", "compiler", "runtime", "linux", "windows", "macos",
    "ios", "android", "chrome", "browser", "open source", "chip", "semiconductor",
    "nvidia", "amd", "intel", "arm", "risc-v", "quantum", "web3", "blockchain",
  ],
  Innovation: [
    "launch", "startup", "funding", "raises", "series a", "series b",
    "acqui", "ipo", "spac", "patent", "research", "breakthrough",
    "demo", "introduces", "announces", "unveil", "open source", "paper",
    "discovery", "prototype", "y combinator", "yig", "new product",
    "first ever", "world's first", "milestone", "stem cell", "fusion",
    "crispr", "biotech", "robot", "autonomous", "ev", "battery",
  ],
  "Lifestyle & Hacks": [
    "productivity", "workflow", "tip", "trick", "life hack", "productivity hack", "diy",
    "habit", "wellness", "mental health", "sleep", "fitness", "diet",
    "remote work", "freelance", "side project", "side hustle", "travel",
    "social media", "tiktok", "instagram", "youtube", "creator", "monetiz",
    "minimal", "frugal", "automation", "shortcut", "gadget",
  ],
};

// ---- keyword lexicons for focused topic tagging ----
const TOPIC_LEX: Record<Topic, string[]> = {
  "Artificial Intelligence": [
    "ai", " ml ", "machine learning", "llm", "gpt", "deep learning",
    "neural", "transformer", "diffusion", " agentic", "agent", "rag",
    "inference", "fine-tun", "embedding", "openai", "anthropic",
    "mistral", "llama", "gemini", "copilot", "chatbot", "foundation model",
  ],
  Robotics: [
    "robot", "actuator", "manipulator", "autonomous", "drone", "uav",
    "slam", "lidar", "locomotion", "humanoid", "bipedal", "cobot",
    "rover", "embodiment", "reinforcement", "sim-to-real", "moravec",
  ],
  "Open Source": [
    "open source", "github", "fork", "mit license", "apache license",
    "gpl", "repo", "maintainer", "contributor", " oss ", " oss,",
    "copilot", "self-host", "permissive license",
  ],
  "Developer Tools": [
    "ide", "linter", "compiler", "debugger", "ci/cd", "pipeline",
    "framework", "sdk", "cli", "terminal", "shell", "editor", "vite",
    "webpack", "esbuild", "turbopack", "language server", "lsp", "devex",
  ],
  Cybersecurity: [
    "breach", "vulnerab", "exploit", "cve", "malware", "ransomware",
    "phishing", "zero-day", "pen test", "red team", "blue team",
    "siem", "soc", "threat", "incident", "backdoor", "botnet",
  ],
  "Hardware & Chips": [
    "chip", "semiconductor", "nvidia", "amd", "intel", "arm", "risc-v",
    "gpu", "tpu", "silicon", "fab", "tsmc", "asml", "motherboard",
    "embedded", "fpga", "asic", "pcb", "iou",
  ],
  "Startups & Funding": [
    "startup", "funding", "raises", "series a", "series b", "series c",
    "acqui", "ipo", "spac", " y combinator", "yc ", "seed round",
    "valuation", "venture", "unicorn", "launch hn",
  ],
  Research: [
    "research", "paper", "arxiv", "study", "breakthrough", "discovery",
    "experiment", "nature ", "science", "physics", "biology", "neuroscience",
    "peer-review", "preprint", " doi ",
  ],
  "Consumer Tech": [
    "iphone", "android", "gadget", "wearable", "smartwatch", "earbuds",
    "ev", "electric vehicle", "tesla", "gaming", "console", "streaming",
    "social media", "tiktok", "instagram", "youtube", "creator", "app store",
  ],
  "Climate Tech": [
    "carbon", "climate", "solar", "wind", "renewable", "battery storage",
    "grid", "ev battery", "net zero", "decarbon", "geothermal", "hydrogen",
    "mrv", "carbon capture", "esg", "green tech",
  ],
  "Biotech & Health": [
    "biotech", "genomics", "crispr", "drug discovery", "fda",
    "clinical trial", "pharma", "digital health", "wearable health",
    "diagnostic", "imaging", "sequencing", "mrna", "protein",
    "bioinformatic",
  ],
  "Web3 & Crypto": [
    "blockchain", "crypto", "web3", "defi", "nft", "ethereum", "bitcoin",
    "solana", "stablecoin", "dao", "smart contract", "crypto token", "tokenomics",
    "layer 2", "layer 1", "wallet", "on-chain", "staking",
  ],
  "Space Tech": [
    "spacex", "starlink", "rocket", "satellite", "orbit", "nasa",
    "space launch", "reusable", "mars", "moon", "lunar", "constellation",
    "earth observation", "space station", "isru",
  ],
  "Quantum Computing": [
    "quantum", "qubit", "quantum computing", "quantum supremacy",
    "quantum error correction", "post-quantum", "qiskit", "entangle",
    "superposition", "quantum anneal", "photonics",
  ],
  EdTech: [
    "edtech", "learning platform", "tutor", "course", "mooc",
    "k-12", "curriculum", "upskill", "credential", "assessment",
    "classroom", "coursera", "udemy", "duolingo", "proctor",
  ],
  "Stocks & Equities": [
    "s&p 500", "nasdaq", "dow jones", "wall street", "equities", "stock market",
    "earnings", "dividend", "treasury yield", "bond yield", "sec ", "etf",
    "share buyback", "nasdaq", "nyse", "ipo", "market cap",
  ],
  "Commodities & Macro": [
    "crude oil", "brent", "wti", "gold price", "bullion", "silver", "copper",
    "lithium", "natural gas", "lng", "uranium", "wheat", "commodit", "opec",
    "eia ", "inflation", "central bank", "federal reserve", "ecb ", "interest rate",
  ],
  "Money Flows & Capital": [
    "inflow", "outflow", "money flow", "capital flow", "liquidity", "tvl",
    "fundraising", "valuation", "acqui", "merger", "grant", "subsidy",
    "tariff", "capex", "venture capital", "private equity", "sovereign wealth",
  ],
  "Data & Analytics": [
    "pew research", "our world in data", "fred ", "census", "empirical",
    "statistical", "survey finds", "dataset", "benchmark", "data analytics",
    "gao report", "economic indicator", "year-over-year", "percentile",
  ],
  "Jobs & Labor": [
    "is hiring", "hiring", "job opening", "labor market", "payroll",
    "unemployment", "jolts", "workforce", "wage growth", "remote job",
    "talent shortage", "bls ", "career", "recruiting",
  ],
  "Demographics & Immigration": [
    "immigra", "migration", "migrant", "visa", "h-1b", "green card",
    "citizenship", "ircc", "refugee", "population", "fertility",
    "birth rate", "aging", "demographic", "urbanization",
  ],
  "Motivation & Leadership": [
    "motivation", "resilience", "mindset", "mental model", "burnout",
    "high-agency", "decision-making", "leadership", "purpose", "psychology",
    "habit", "discipline", "fulfillment",
  ],
  "Religion & Faith Events": [
    "religion", "religious", "interfaith", "ramadan", "eid ", "hajj",
    "easter", "vatican", "pope", "church", "mosque", "synagogue", "temple",
    "diwali", "hanukkah", "passover", "pilgrimage", "congregation", "faith",
  ],
  "Stars, Galaxies & Cosmos": [
    "galaxy", "galaxies", "star ", "stars", "supernova", "exoplanet",
    "nebula", "black hole", "james webb", "jwst", "hubble", "astrophys",
    "cosmolog", "constellation", "meteor", "eclipse", "dark matter", "fossil",
    "archaeolog", "discovery",
  ],
  "Cybercrime, Fraud & Safety": [
    "cybercrime", "scam", "scammer", "fraud", "wire fraud", "identity theft",
    "impersonat", "voice clon", "elder fraud", "sextortion", "product recall",
    "cpsc", "consumer safety", "user safety", "child safety", "ponzi",
  ],
  "Insurance & Risk": [
    "insurance", "reinsurance", "insurtech", "underwriting", "catastrophe bond",
    "actuar", "policyholder", "deductible", "claims", "premium", "liability",
  ],
  "Supply Chain & Industries": [
    "supply chain", "freight", "warehous", "cold chain", "factory",
    "manufacturing", "retailer", "storefront", "hospital system", "mortgage",
    "housing", "homebuilder", "logistics", "port",
  ],
};

const STOP = new Set([
  "the", "a", "an", "and", "or", "but", "for", "to", "of", "in", "on",
  "at", "by", "with", "is", "are", "was", "were", "be", "been", "being",
  "this", "that", "these", "those", "it", "its", "as", "from", "your",
  "you", "we", "they", "he", "she", "i", "not", "no", "so", "if", "than",
  "then", "will", "can", "could", "should", "would", "may", "might",
  "has", "have", "had", "do", "does", "did", "new", "how", "what", "why",
  "who", "where", "when", "which", "via", "after", "before", "into",
  "over", "up", "down", "out", "about", "more", "most", "some", "any",
  "says", "said", "say", "million", "billion", "raises", "raised",
  "collects", "scores", "makes", "made", "shows", "takes", "wants",
  "gets", "uses", "used", "year", "years", "week", "today", "first",
  "just", "still", "even", "amid", "back", "next", "here", "last",
  "like", "only", "also", "very", "much", "many", "every", "other",
  "their", "there", "while", "under", "between", "against", "through",
  "around", "within", "without", "report", "reports", "update", "updates",
  "plans", "plan", "needs", "need", "helps", "help", "calls", "wins",
]);

const BOUNDARY_CACHE = new Map<string, RegExp>();

/**
 * Short tokens (<= 4 chars like "ai", "ev", "arm", "soc", "ids", "cli") must
 * match on word boundaries so "reversal" never triggers "ev" and "said" never
 * triggers "ai". Longer stem prefixes ("vulnerab", "acqui", "exfiltrat") keep
 * substring matching.
 */
function matchesKeyword(haystack: string, rawKw: string): boolean {
  const kw = rawKw.trim().toLowerCase();
  if (!kw) return false;
  if (kw.length <= 4) {
    let re = BOUNDARY_CACHE.get(kw);
    if (!re) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      re = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`);
      BOUNDARY_CACHE.set(kw, re);
    }
    return re.test(haystack);
  }
  return haystack.includes(kw);
}

function classify(title: string, excerpt?: string): { impacts: ImpactDimension[]; signals: string[] } {
  const t = `${title} ${excerpt ?? ""}`.toLowerCase();
  const impacts: ImpactDimension[] = [];
  const signals: string[] = [];
  for (const dim of IMPACT_DIMENSIONS) {
    for (const kw of LEX[dim]) {
      if (matchesKeyword(t, kw)) {
        if (!impacts.includes(dim)) impacts.push(dim);
        if (!signals.includes(kw)) signals.push(kw);
      }
    }
  }
  // Source-driven defaults so events still get categorized.
  if (impacts.length === 0) {
    impacts.push("Technology");
    signals.push("technology");
  }
  return { impacts, signals };
}

function classifyTopics(
  title: string,
  source: SourceId,
  tags?: string[]
): Topic[] {
  const t = ` ${title.toLowerCase()} `;
  const topics: Topic[] = [];
  for (const topic of TOPICS) {
    for (const kw of TOPIC_LEX[topic]) {
      if (matchesKeyword(t, kw)) {
        if (!topics.includes(topic)) topics.push(topic);
        break; // one match per topic is enough
      }
    }
  }
  // Source-driven topic inference.
  if (source === "github" && !topics.includes("Open Source"))
    topics.push("Open Source");
  if (
    (source === "cloudflare-blog" || source === "github-blog" || source === "lobsters") &&
    !topics.includes("Developer Tools")
  )
    topics.push("Developer Tools");
  if (
    (source === "arxiv-ai" ||
      source === "openai-news" ||
      source === "deepmind-blog" ||
      source === "huggingface-blog" ||
      source === "simon-willison") &&
    !topics.includes("Artificial Intelligence")
  )
    topics.push("Artificial Intelligence");
  if (
    source === "arxiv-robotics" &&
    !topics.includes("Robotics") &&
    !topics.includes("Research")
  )
    topics.push("Robotics");
  if ((source.startsWith("arxiv") || source === "mit-tech-review") && !topics.includes("Research"))
    topics.push("Research");
  if (
    (source === "thehackernews" ||
      source === "cisa-kev" ||
      source === "krebs-security" ||
      source === "bleepingcomputer") &&
    !topics.includes("Cybersecurity")
  )
    topics.push("Cybersecurity");
  if (
    (source === "stat-news" || source === "endpoints" || source === "gen-biotech") &&
    !topics.includes("Biotech & Health")
  )
    topics.push("Biotech & Health");
  if (
    (source === "canary-media" || source === "carbon-brief") &&
    !topics.includes("Climate Tech")
  )
    topics.push("Climate Tech");
  if (source === "defiant" && !topics.includes("Web3 & Crypto"))
    topics.push("Web3 & Crypto");
  if (source === "spacenews" && !topics.includes("Space Tech"))
    topics.push("Space Tech");
  if (source === "ieee-spectrum" && !topics.includes("Hardware & Chips"))
    topics.push("Hardware & Chips");
  if (
    (source === "verge" || source === "engadget" || source === "youtube" || source === "instagram") &&
    !topics.includes("Consumer Tech")
  )
    topics.push("Consumer Tech");
  // Tag-driven inference.
  if (tags) {
    const joined = tags.join(" ").toLowerCase();
    if (
      matchesKeyword(joined, "ai") &&
      !topics.includes("Artificial Intelligence")
    )
      topics.push("Artificial Intelligence");
    if (
      matchesKeyword(joined, "robotics") &&
      !topics.includes("Robotics")
    )
      topics.push("Robotics");
  }
  if (topics.length === 0) topics.push("Developer Tools");
  return topics;
}

function topThemes(events: { title: string }[]): { theme: string; count: number }[] {
  const freq = new Map<string, number>();
  for (const e of events) {
    const words = e.title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 3 && !STOP.has(w));
    const seen = new Set<string>();
    for (const w of words) {
      if (seen.has(w)) continue;
      seen.add(w);
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
  }
  return [...freq.entries()]
    .map(([theme, count]) => ({ theme, count }))
    .filter((t) => t.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 8);
}

const NON_ENTITY_OPENERS = new Set([
  "here", "heres", "how", "why", "what", "when", "where", "who", "which",
  "this", "these", "that", "those", "there", "inside", "watch", "breaking",
  "exclusive", "opinion", "report", "reports", "review", "analysis",
  "intelligence", "new", "top", "best", "first", "meet", "can", "will",
  "does", "should", "could", "would", "is", "are", "was", "were", "the",
  "a", "an", "in", "on", "at", "for", "from", "with", "after", "amid",
  "over", "under", "live", "update", "updates", "today", "now", "more",
  "most", "all", "some", "many", "yes", "no", "get", "make", "see",
  "look", "just", "still", "even", "big", "major", "global", "local",
  "study", "survey", "guide", "tips", "tricks", "things", "ways", "reasons",
]);

function normalizeEntityWord(word: string): string {
  return word.toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Extract a likely "who" from the title: real capitalized proper noun, skipping
// headline openers like "Here's", "How", "Watch", "Breaking", "Intelligence".
export function extractWho(title: string): string {
  const matches = title.matchAll(/\b([A-Z][a-zA-Z0-9&'.-]*(?:\s+[A-Z][a-zA-Z0-9&'.-]*){0,3})\b/g);
  for (const match of matches) {
    const rawWords = match[1].trim().split(/\s+/);
    let start = 0;
    while (start < rawWords.length && NON_ENTITY_OPENERS.has(normalizeEntityWord(rawWords[start]))) {
      start += 1;
    }
    let end = rawWords.length;
    while (end > start && NON_ENTITY_OPENERS.has(normalizeEntityWord(rawWords[end - 1]))) {
      end -= 1;
    }
    if (start >= end) continue;
    const candidate = rawWords
      .slice(start, end)
      .join(" ")
      .replace(/['’]s$/i, "")
      .replace(/[.,;:!?]+$/, "")
      .trim();
    if (candidate.length >= 2 && !NON_ENTITY_OPENERS.has(normalizeEntityWord(candidate))) {
      return candidate;
    }
  }
  return "Industry participant";
}

function extractWhere(title: string, source: SourceId): string {
  const places = [
    "US", "USA", "UK", "EU", "China", "India", "Japan", "Europe",
    "California", "Texas", "New York", "Berlin", "London", "Paris",
    "Israel", "Singapore", "Canada", "Brazil",
  ];
  for (const p of places) {
    const re = new RegExp(`\\b${p}\\b`);
    if (re.test(title)) return p;
  }
  return SOURCES[source].label + " (digital surface)";
}

/**
 * The subject of a headline, safe to drop into a question.
 *
 * The templates interpolate the opening words of the title, so a headline that
 * already begins with an auxiliary produced the audit's "Does Is the Samsung…"
 * — the question mark was in the template, the question was in the headline.
 */
export function storyLead(title: string): string {
  const withoutQuestion = title
    .replace(/\s*[?!.]+\s*$/u, "")
    .replace(
      /^(is|are|was|were|does|do|did|can|could|will|would|should|has|have|had|how|why|what|when|where|who)\b\s+/i,
      "",
    )
    // "Is the Samsung…" leaves a dangling article once the auxiliary is gone.
    .replace(/^(the|a|an)\s+/i, "");
  return withoutQuestion.split(/\s+/).slice(0, 5).join(" ").replace(/[,;:]$/, "");
}

// ---- Title- and topic-aware idea brainstormer ----
// Generates richer, more varied prompts by combining topic context with
// title fragments and the impact dimension. Each call produces 3 ideas.
function brainstormIdeas(
  title: string,
  topics: Topic[],
  dim: ImpactDimension
): string[] {
  const first4 = storyLead(title);
  const primaryTopic = topics[0];
  const out: string[] = [];

  const TOPIC_IDEAS: Record<Topic, (lead: string) => string[]> = {
    "Artificial Intelligence": (lead) => [
      `If ${lead}... becomes a commodity, what proprietary data or workflow moat could you build on top of it?`,
      "Could you build a vertical-specific wrapper (legal, healthcare, finance) around this capability before incumbents do?",
      "What inference-cost or latency advantage would make this viable for real-time product features?",
    ],
    Robotics: (lead) => [
      `If ${lead}... proves out in simulation, what's the fastest path to a real-world pilot in a constrained environment?`,
      "Which dull, dirty, or dangerous task in your operations could this kind of autonomy take over first?",
      "What sensor or data-pipeline investment would you need to make this reliable enough to ship?",
    ],
    "Open Source": (lead) => [
      `Could you fork or extend ${lead}... as the foundation of an internal platform, and what would you contribute back?`,
      "Is there a commercial services or hosted-offering angle (support, security patches, managed deploy) worth pursuing?",
      "What's the governance and bus-factor risk of depending on this project long-term?",
    ],
    "Developer Tools": (lead) => [
      `Would adopting ${lead}... measurably shorten your team's build-test-ship cycle, and how would you measure that?`,
      "Could this tool's paradigm (linting, LSP, bundling) inform a tool you build for your own users?",
      "What's the migration cost vs. the productivity payoff, and is there a hybrid adoption path?",
    ],
    Cybersecurity: (lead) => [
      `Does ${lead}... expose a gap in your current controls, and what's the cheapest compensating measure you could deploy this week?`,
      "Could the technique behind this signal be repurposed as a defensive detection or red-team exercise?",
      "What's the blast radius if this were exploited against your most valuable asset?",
    ],
    "Hardware & Chips": (lead) => [
      `If ${lead}... shifts price/performance, which of your workloads become newly viable (on-device, edge, training)?`,
      "Could a hardware-software co-design approach give you a cost or latency moat competitors can't easily copy?",
      "What supply-chain or geopolitical dependency does this introduce or resolve?",
    ],
    "Startups & Funding": (lead) => [
      `Does ${lead}... signal a market opening where a fast-follower or counter-positioned entrant could win?`,
      "What talent or capability would you need to acquire or hire to compete in this space within 6 months?",
      "Is there a service-layer or picks-and-shovels opportunity around this funded category?",
    ],
    Research: (lead) => [
      `Could the method behind ${lead}... be productized before the research community moves on to the next thing?`,
      "What's the simplest experiment that would tell you if this result generalizes to your domain?",
      "Are there open datasets or benchmarks here you could use to build a defensible evaluation moat?",
    ],
    "Consumer Tech": (lead) => [
      `Does ${lead}... hint at a behavior shift your existing users are about to expect from your product?`,
      "Could this format, form-factor, or interaction pattern inspire a feature your competitors haven't considered?",
      "What's the platform-policy or App-Store risk of building on top of this trend?",
    ],
    "Climate Tech": (lead) => [
      `Could ${lead}... unlock a compliance or reporting capability your customers will soon be required to have?`,
      "Is there a measurement/MRV (monitoring, reporting, verification) angle where your data could add defensible value?",
      "What incentive or subsidy landscape would make this economically viable before the tech is fully mature?",
    ],
    "Biotech & Health": (lead) => [
      `Could the technique behind ${lead}... be repurposed for a non-therapeutic (wellness, performance, ag) application with faster time-to-market?`,
      "What regulatory pathway (FDA, CE, etc.) would you need to navigate, and is there a 510(k)-class shortcut?",
      "Is there a data-advantage (proprietary dataset, patient cohort) you could build that competitors can't easily replicate?",
    ],
    "Web3 & Crypto": (lead) => [
      `Does ${lead}... solve a real coordination, trust, or settlement problem you have, or is it a solution looking for one?`,
      "Could the token-incentive or governance model here be repurposed for a non-crypto community or marketplace?",
      "What's the regulatory exposure (SEC, MiCA) of building on or around this, and is it worth the complexity?",
    ],
    "Space Tech": (lead) => [
      `Could the data or capability from ${lead}... (earth observation, comms, positioning) be productized for a terrestrial use case?`,
      "Is there a downstream analytics or services layer (processing, visualization, alerting) worth building on top of this raw capability?",
      "What's the launch-cost or licensing dependency, and does it make unit economics viable at your scale?",
    ],
    "Quantum Computing": (lead) => [
      `If ${lead}... advances the timeline to quantum advantage, which of your cryptographic or optimization workloads are first to be affected?`,
      "Could you start building quantum-readiness (post-quantum crypto migration, hybrid algorithms) as a service for your customers now?",
      "Is there a simulation or algorithm-design angle where near-term NISQ devices could give you an edge over classical methods?",
    ],
    EdTech: (lead) => [
      `Could ${lead}... inform how you train, onboard, or certify users on your own product or platform?`,
      "Is there a credentialing or skills-verification layer you could build that employers would pay for?",
      "What's the distribution advantage (institutional partnerships, B2B2C) that would make this defensible against consumer-only entrants?",
    ],
    "Stocks & Equities": (lead) => [
      `How does ${lead}... change capital costs, valuation multiples, or customer budgets in your sector?`,
      "Could real-time earnings, yield, or SEC-filing monitoring be turned into a focused decision workflow?",
      "Which adjacent suppliers or competitors face margin pressure from this repricing?",
    ],
    "Commodities & Macro": (lead) => [
      `Does ${lead}... create a physical input-cost shock or supply-chain hedge opportunity?`,
      "Which logistics, procurement, or energy-efficiency product becomes urgent if these prices hold?",
      "What regional producers or trade corridors gain leverage from this commodity shift?",
    ],
    "Money Flows & Capital": (lead) => [
      `If capital follows ${lead}..., which underserved workflow or tooling vendor captures the second-order spend?`,
      "Could you align a product, grant proposal, or service offering directly with this new funding pool?",
      "Which incumbents are stranded on the wrong side of this liquidity shift?",
    ],
    "Data & Analytics": (lead) => [
      `What counter-intuitive fact in ${lead}... could anchor a high-trust benchmark, calculator, or product wedge?`,
      "Could automating ingestion and visualization of this public dataset serve an underserved B2B niche?",
      "Which operational decision changes immediately once teams see these empirical numbers?",
    ],
    "Jobs & Labor": (lead) => [
      `Does ${lead}... point to an acute hiring or upskilling bottleneck you can productize or train for?`,
      "Which roles and skills are gaining pricing power as companies reallocate headcount?",
      "Could an automated screening, workflow, or talent-matching tool remove friction here?",
    ],
    "Demographics & Immigration": (lead) => [
      `How does ${lead}... reshape cross-border talent mobility, compliance tooling, or regional demand?`,
      "Which housing, healthcare, fintech, or relocation workflow is underserved by this demographic tide?",
      "What multi-year consumer or workforce trend is baked in regardless of short-term headlines?",
    ],
    "Motivation & Leadership": (lead) => [
      `Which concrete habit or decision framework from ${lead}... can your team operationalize this week?`,
      "How could coaching, accountability, or team-ritual tools turn this insight into measurable output?",
      "What recurring founder or creator bottleneck does this behavioral principle unlock?",
    ],
    "Religion & Faith Events": (lead) => [
      `What coordination, travel, scheduling, or community-care friction around ${lead}... lacks a respectful, modern tool?`,
      "How do recurring religious holidays, pilgrimages, or interfaith events shift local commerce, philanthropy, and diaspora needs?",
      "Could a dedicated calendar, compliance, or stewardship workflow serve congregations and families better than generic software?",
    ],
    "Stars, Galaxies & Cosmos": (lead) => [
      `Could the open telescope data, sky-event window, or discovery in ${lead}... power an interactive visualizer, alert app, or STEM kit?`,
      "Which sensor, optical, or telemetry technique from this breakthrough has a terrestrial industrial application?",
      "What awe-driven explainer or interactive map turns this complex discovery into something millions can explore?",
    ],
    "Cybercrime, Fraud & Safety": (lead) => [
      `How can families, consumers, or SMBs verify and block the exact attack pattern in ${lead}... before money or accounts are lost?`,
      "Could a lightweight scam-check, recall alert, or caller/payment verification layer plug the trust gap exposed here?",
      "Which banks, insurers, or platforms will pay for automated detection of this emerging fraud vector?",
    ],
    "Insurance & Risk": (lead) => [
      `Where does ${lead}... reveal mispriced risk, underwriting blind spots, or claims friction that a specialist data tool can solve?`,
      "Could parametric triggers, automated claims documentation, or risk-mitigation diagnostics lower premiums for policyholders?",
      "Which underserved SMB or homeowner segment is being dropped by legacy carriers right now?",
    ],
    "Supply Chain & Industries": (lead) => [
      `What manual scheduling, customs, compliance, or inventory bottleneck inside ${lead}... costs operators hours every day?`,
      "Could a vertical workflow or exception-alert tool integrate directly into existing ERPs, hospitals, or warehouses?",
      "Which mid-market operators are forced to adapt to this physical-economy shift without Fortune 500 IT budgets?",
    ],
  };

  // Topic-driven ideas (primary topic first, then secondary if room).
  if (primaryTopic) {
    out.push(...TOPIC_IDEAS[primaryTopic](first4).slice(0, 2));
  }
  // Dimension-driven fallback so every event gets a third, varied idea.
  const DIM_IDEA: Record<ImpactDimension, string> = {
    "Information Security":
      "If you assumed this would be exploited within 30 days, what would you do differently today?",
    Technology:
      "What would it take to run a one-week spike to validate or de-risk this for your stack?",
    Innovation:
      "Is there a counter-position or adjacent product idea this capability unlocks that incumbents would avoid?",
    "Lifestyle & Hacks":
      "Could this behavior shift open a new customer segment or use case for what you already build?",
  };
  out.push(DIM_IDEA[dim]);

  return out.slice(0, 3);
}

function watchForTopics(topics: Topic[]): string[] {
  const TOPIC_WATCH: Record<Topic, string[]> = {
    "Artificial Intelligence": [
      "Track model-release velocity and benchmark scores as a commoditization signal.",
      "Watch for inference-cost drops that unlock new real-time product features.",
    ],
    Robotics: [
      "Follow sim-to-real transfer benchmarks and hardware cost curves.",
      "Watch for regulatory frameworks around autonomous systems in public spaces.",
    ],
    "Open Source": [
      "Monitor star/fork velocity and maintainer health as adoption and bus-factor signals.",
      "Watch for license changes or commercialization moves by the project's sponsor.",
    ],
    "Developer Tools": [
      "Track ecosystem/plugin adoption as evidence of stickiness.",
      "Watch for the tool being absorbed into a platform's native offering.",
    ],
    Cybersecurity: [
      "Watch for follow-on patches, CVE assignments, and proof-of-concept exploit code.",
      "Monitor threat-intel feeds for active exploitation in the wild.",
    ],
    "Hardware & Chips": [
      "Track price/performance benchmarks and availability lead times.",
      "Watch for export-control or geopolitical supply-chain shifts.",
    ],
    "Startups & Funding": [
      "Follow subsequent funding rounds and hiring velocity as a leading indicator.",
      "Watch for incumbent response (copy, acquire, or compete).",
    ],
    Research: [
      "Monitor citation count and follow-up papers as a reproducibility and impact signal.",
      "Watch for the technique being adopted by a product team or startup.",
    ],
    "Consumer Tech": [
      "Track engagement and usage trends as evidence of consumer stickiness.",
      "Watch for platform-policy or regulatory reaction to the trend.",
    ],
    "Climate Tech": [
      "Track policy and subsidy changes (IRA, EU Green Deal) as market-creation signals.",
      "Watch for MRV standards consolidating around a common methodology.",
    ],
    "Biotech & Health": [
      "Follow clinical-trial milestones and FDA/EMA regulatory decisions.",
      "Watch for reimbursement-code and payer-coverage signals as adoption proof.",
    ],
    "Web3 & Crypto": [
      "Monitor on-chain metrics (TVL, active addresses) as organic-adoption proof.",
      "Watch for regulatory enforcement actions (SEC, MiCA) as market-structure signals.",
    ],
    "Space Tech": [
      "Track launch cadence and cost-per-kg as the leading infrastructure signal.",
      "Watch for regulatory spectrum and orbital-slot allocation decisions.",
    ],
    "Quantum Computing": [
      "Monitor qubit-count and error-correction milestones as the progress benchmark.",
      "Watch for NIST post-quantum cryptography standardization and migration deadlines.",
    ],
    EdTech: [
      "Track institutional adoption and district/state procurement as scale signals.",
      "Watch for accreditation and credit-transfer recognition as validity signals.",
    ],
    "Stocks & Equities": [
      "Monitor Treasury yields, earnings revisions, and institutional ETF flows for confirmation.",
      "Watch central bank commentary and SEC guidance for market-structure shifts.",
    ],
    "Commodities & Macro": [
      "Track EIA inventory reports, OPEC output decisions, and physical spot-futures spreads.",
      "Watch freight rates and critical-mineral bottlenecks feeding into industrial margins.",
    ],
    "Money Flows & Capital": [
      "Follow net sector inflows, grant disbursements, and M&A volume for durable rotation.",
      "Watch tariff enforcement timelines and sovereign capex commitments.",
    ],
    "Data & Analytics": [
      "Monitor monthly Census, BLS, and FRED revisions against consensus forecasts.",
      "Watch for secondary empirical studies replicating or revising the headline metric.",
    ],
    "Jobs & Labor": [
      "Track JOLTS job openings, wage growth, and YC/startup role mixes week over week.",
      "Watch for hiring freezes or surges across AI infrastructure, security, and operations.",
    ],
    "Demographics & Immigration": [
      "Follow IRCC, USCIS, and UK/EU visa quota announcements and processing wait times.",
      "Watch long-horizon cohort shifts in fertility, aging, and metro-area migration.",
    ],
    "Motivation & Leadership": [
      "Track retention, burnout, and team execution velocity as practical validation signals.",
      "Watch which creator and leadership frameworks sustain real habit adherence.",
    ],
    "Religion & Faith Events": [
      "Watch major seasonal religious calendar peaks, pilgrimage logistics, and interfaith civic initiatives.",
      "Track Pew and institutional demographic trends shaping faith-community institutions.",
    ],
    "Stars, Galaxies & Cosmos": [
      "Follow JWST, NASA, and observatory data releases alongside peer-reviewed confirmations.",
      "Watch upcoming sky-event windows (eclipses, meteor peaks, solar storms) driving public engagement.",
    ],
    "Cybercrime, Fraud & Safety": [
      "Monitor FTC scam advisories, DOJ takedowns, and CPSC recall expansions for active consumer risk.",
      "Watch banks, telecoms, and platforms rolling out verification standards to counter impersonation.",
    ],
    "Insurance & Risk": [
      "Track carrier rate filings, regional underwriting withdrawals, and catastrophe-bond spreads.",
      "Watch InsurTech claims automation and climate/cyber risk-scoring adoption.",
    ],
    "Supply Chain & Industries": [
      "Monitor freight indices, factory reshoring capex, hospital payer denials, and housing starts.",
      "Watch vertical ERP and automation rollouts solving labor and margin bottlenecks.",
    ],
  };
  const out: string[] = [];
  for (const t of topics.slice(0, 2)) {
    out.push(...TOPIC_WATCH[t].slice(0, 1));
  }
  return out.slice(0, 2);
}

const MAX_IMAGE_HYDRATE = 48;

function rawEventToReportEvent(e: RawEvent): ReportEvent {
  const { impacts, signals } = classify(e.title, e.excerpt);
  const topics = classifyTopics(e.title, e.source, e.tags);
  const when = new Date(e.publishedAt || Date.now());
  const who = extractWho(e.title);
  const where = extractWhere(e.title, e.source);
  const primary = impacts[0];
  const contentBasis = e.contentBasis;
  const classified = classifyCategories(e.title, e.excerpt, e.source);
  const desk = deskHintFromTags(e.tags);
  const categories = desk
    ? [desk, ...classified.filter((c) => c !== desk)]
    : classified;
  return {
    id: stableStoryId(e.source, e.url),
    source: e.source,
    title: e.title,
    url: e.url,
    publishedAt: e.publishedAt || Date.now(),
    score: e.score,
    who,
    what: e.title,
    when: when.toLocaleString("en-US", {
      month: "short", day: "numeric", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    }),
    where,
    // "Why it matters" is an editorial judgment, and at merge time we have
    // only the headline and whatever teaser the feed allowed: there is nothing
    // to judge from. What we do own is the classification, so that is what the
    // field says. The old value — "ai, ev signal(s) detected from Engadget." —
    // was tag soup dressed as analysis, and it survived forever because
    // nothing ever overwrote it.
    why: impacts[0] ? `Filed under ${impacts[0]}${topics[0] ? ` · ${topics[0]}` : ""}.` : "",
    // "How" was `Outbound link only. No licensed full text. Basis: rss-excerpt.`
    // — a rights notice wearing a 5W1H label. The rights notice already sits at
    // the top of every story page, in the place a reader expects it.
    how: "",
    summary: signalDek({
      sourceLabel: SOURCES[e.source].label,
      topics,
      signals,
    }),
    excerpt: e.excerpt,
    imageUrl: e.imageUrl,
    contentBasis,
    impacts,
    signals,
    topics,
    categories,
    // Founder prompts are questions about a story, and a question about a
    // headline we never read is noise: the audit found "Would adopting {Galaxy
    // S24 review headline} shorten your build-test-ship cycle?". They are kept
    // only where we hold the publisher's teaser to condition them on.
    ideasWorthExploring: basisSupportsAssessment(contentBasis)
      ? brainstormIdeas(e.title, topics, primary)
      : [],
    whatToWatch: basisSupportsAssessment(contentBasis) ? watchForTopics(topics) : [],
    socialPulse: e.socialPulse,
  };
}

/** Classify new/changed feed items for the archive. Caps image hydration. */
export async function synthesizeIncoming(raw: RawEvent[]): Promise<ReportEvent[]> {
  const needImage = raw.filter((event) => !event.imageUrl).slice(0, MAX_IMAGE_HYDRATE);
  await hydrateMissingImages(needImage);
  return raw.map(rawEventToReportEvent);
}

export function assembleDailyReport(
  events: ReportEvent[],
  sourcesUsed: SourceId[],
  sourcesFailed: SourceId[],
  options?: { generatedAt?: number; themeTitles?: { title: string }[] },
): DailyReport {
  const byImpact: ImpactSection[] = IMPACT_DIMENSIONS.map((dimension) => ({
    dimension,
    events: events.filter((e) => e.impacts.includes(dimension)),
  })).filter((s) => s.events.length > 0);

  const byTopic: TopicSection[] = TOPICS.map((topic) => ({
    topic,
    events: events.filter((e) => e.topics.includes(topic)),
  })).filter((s) => s.events.length > 0);

  const bySource: SourceBreakdown[] = sourcesUsed
    .map((s) => ({ source: s, count: events.filter((e) => e.source === s).length }))
    .filter((s) => s.count > 0)
    .sort((a, b) => b.count - a.count);

  const themes = topThemes(options?.themeTitles ?? events);

  const leadThemes = themes.slice(0, 3).map((t) => t.theme).join(", ");
  const topicNames = byTopic.map((t) => t.topic).join(", ");
  const executiveSummary =
    `Today's briefing synthesizes ${events.length} high-signal developments across multiple live global, financial, government, data, and research sources. ` +
    `Dominant themes: ${leadThemes || "broad-spectrum technology, markets, policy, and research activity"}. ` +
    `Focus topics in scope: ${topicNames || "general technology and macro"}. ` +
    `Information Security, Technology, Innovation, and Lifestyle vectors are each represented below ` +
    `with a 5W1H breakdown, topic tagging, and forward-looking questions. ` +
    (sourcesFailed.length
      ? "Some upstream feeds were temporarily unreachable during this cycle and will retry automatically."
      : "Live source intake completed cleanly.");

  const keyQuestions = [
    "Which of today's signals could become a material risk or opportunity within 90 days?",
    "Are there clusters (same theme across multiple sources) that warrant deeper investigation?",
    "What baseline metric would let us detect the impact of these signals on our roadmap?",
    "Which signals map to our existing threat model or competitive landscape?",
    "Which AI or robotics signal here, if productized first, would create a defensible moat?",
    "What open-source project trending today should we evaluate, contribute to, or build a service layer around?",
    "If we had to pick one signal to run a one-week spike on, which would have the highest information value?",
    "Which signals indicate a behavior or infra shift our customers will expect from us within 6 months?",
  ];

  const report: DailyReport = {
    date: new Date().toISOString().slice(0, 10),
    generatedAt: options?.generatedAt ?? Date.now(),
    totalEvents: events.length,
    events,
    byImpact,
    byTopic,
    bySource,
    topThemes: themes,
    executiveSummary,
    keyQuestions,
    sourcesUsed,
    sourcesFailed,
    rights: {
      licensedFullText: false,
      storesArticleHtml: false,
      maxExcerptChars: UNLICENSED_SURFACE.maxExcerptChars,
      notice: UNLICENSED_SURFACE.notice,
    },
  };
  assertNoFullText(report);
  return report;
}

export async function synthesizeReport(
  raw: RawEvent[],
  sourcesUsed: SourceId[],
  sourcesFailed: SourceId[]
): Promise<DailyReport> {
  // Dedupe by normalized title across sources (keep highest-score).
  const byTitle = new Map<string, RawEvent>();
  for (const e of raw) {
    const key = e.title.toLowerCase().replace(/[^a-z0-9]/g, "");
    const prev = byTitle.get(key);
    if (!prev || (e.score ?? 0) > (prev.score ?? 0)) {
      byTitle.set(key, e);
    }
  }
  const deduped = [...byTitle.values()];

  const eventsBySource = new Map<SourceId, RawEvent[]>();
  for (const event of deduped) {
    const list = eventsBySource.get(event.source) ?? [];
    list.push(event);
    eventsBySource.set(event.source, list);
  }
  for (const list of eventsBySource.values()) {
    list.sort((a, b) => {
      const sa = a.score ?? 0;
      const sb = b.score ?? 0;
      if (sb !== sa) return sb - sa;
      return (b.publishedAt ?? 0) - (a.publishedAt ?? 0);
    });
  }
  const top: RawEvent[] = [];
  const queues = [...eventsBySource.values()];
  while (top.length < 30) {
    let added = false;
    for (const queue of queues) {
      const next = queue.shift();
      if (!next) continue;
      top.push(next);
      added = true;
      if (top.length >= 30) break;
    }
    if (!added) break;
  }

  await hydrateMissingImages(top);
  return assembleDailyReport(
    top.map(rawEventToReportEvent),
    sourcesUsed,
    sourcesFailed,
    { themeTitles: raw },
  );
}
