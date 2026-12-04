import type { NewsCategory, SourceId } from "./types";
import { hasDecisiveFounderSignal, isConsumerFluff } from "./relevance";

/**
 * Broad news-section categories (newspaper-style), layered on top of the
 * finer-grained Topic taxonomy. "Top News" is never assigned by the lexicon —
 * it is a computed view of the highest-signal stories (see `topNews`).
 *
 * Priority order matters: the first lexicon that matches becomes the PRIMARY
 * category (categories[0]). Specific sections (Gaming, Cybersecurity, health,
 * climate, state politics) are checked before broad ones (Politics, US
 * Domestic, International) so stories land in the most precise section.
 */
export const NEWS_CATEGORIES: { id: NewsCategory; label: string; color: string }[] = [
  { id: "Top News", label: "Top News", color: "#b88b3d" },
  { id: "AI", label: "AI", color: "#7c3aed" },
  { id: "Software & Dev", label: "Software & Dev", color: "#4f46e5" },
  { id: "Robotics & Makers", label: "Robotics", color: "#ea580c" },
  { id: "Gaming", label: "Gaming", color: "#2563eb" },
  { id: "Cybersecurity", label: "Cybersecurity", color: "#dc2626" },
  { id: "Web3 & Crypto", label: "Web3 & Crypto", color: "#eab308" },
  { id: "Business & Finance", label: "Business", color: "#a16207" },
  { id: "Stocks & Markets", label: "Stocks & Markets", color: "#0f766e" },
  { id: "Commodities & Trade", label: "Commodities", color: "#92400e" },
  { id: "Data & Analytics", label: "Data & Analytics", color: "#0284c7" },
  { id: "Jobs & Careers", label: "Jobs & Careers", color: "#059669" },
  { id: "Business Opportunities", label: "Opportunities", color: "#d97706" },
  { id: "Demographics & Migration", label: "Demographics", color: "#9a3412" },
  { id: "Motivation & Mindset", label: "Motivation", color: "#be185d" },
  { id: "Religion & Culture", label: "Religion & Culture", color: "#7c3aed" },
  { id: "Cosmos & Discoveries", label: "Cosmos & Discoveries", color: "#1d4ed8" },
  { id: "Fraud & User Safety", label: "Fraud & Safety", color: "#dc2626" },
  { id: "Insurance & Industries", label: "Insurance & Industries", color: "#0f766e" },
  { id: "Startups & Products", label: "Startups", color: "#16a34a" },
  { id: "Consumer Tech", label: "Consumer Tech", color: "#f43f5e" },
  { id: "Politics", label: "Politics", color: "#9f1239" },
  { id: "US Domestic", label: "US Domestic", color: "#0d7c66" },
  { id: "State Domestic", label: "State Domestic", color: "#2e7d5b" },
  { id: "International", label: "International", color: "#394f7d" },
  { id: "Biotech & Health", label: "Biotech", color: "#db2777" },
  { id: "Climate & Energy", label: "Climate", color: "#0d9488" },
  { id: "Space", label: "Space", color: "#0891b2" },
  { id: "Research", label: "Research", color: "#64748b" },
  { id: "Other", label: "Other", color: "#758093" },
];

/**
 * Desks that consumer product content must never occupy. Named rather than
 * derived, because the audit was specific: how-tos in AI, Windows tips in
 * Software & Dev, and device advice in Climate & Energy.
 */
const CONSUMER_INTRUDES_ON: NewsCategory[] = ["AI", "Software & Dev", "Climate & Energy"];

const CATEGORY_COLOR: Record<NewsCategory, string> = Object.fromEntries(
  NEWS_CATEGORIES.map((c) => [c.id, c.color]),
) as Record<NewsCategory, string>;

export function categoryColor(id: NewsCategory): string {
  return CATEGORY_COLOR[id] ?? CATEGORY_COLOR.Other;
}

/**
 * Order defines primary-category priority (excluding the computed Top News):
 * specific sections first, broad geo sections later, AI before International
 * so AI stories stay in AI even with a geo angle.
 */
const LEX: { category: NewsCategory; keywords: string[] }[] = [
  {
    category: "Gaming",
    keywords: [
      "gaming", "gta ", "playstation", "xbox", "nintendo",
      "video game", "esport", "console", " steam ", "epic games",
      "switch 2", "speedrun", "blizzard", " rpg",
      " game ", "games ", "gamer",
    ],
  },
  {
    category: "Fraud & User Safety",
    keywords: [
      "cybercrime", "scam", "scammer", "fraud", "wire fraud", "identity theft",
      "impersonat", "voice clon", "elder fraud", "sextortion", "pig butchering",
      "product recall", "cpsc", "consumer safety", "user safety", "child safety",
      "online safety", "counterfeit", "ponzi", "romance scam",
    ],
  },
  {
    category: "Cosmos & Discoveries",
    keywords: [
      "galaxies", "spiral galaxy", "distant galaxy", "galaxy cluster", "early galaxy",
      "supernova", "exoplanet", "nebula", "black hole", "astronomy",
      "james webb", "jwst", "hubble", "astrophys", "cosmolog", "constellation",
      "meteor shower", "solar eclipse", "lunar eclipse", "dark matter",
      "dark energy", "quasar", "pulsar", "fossil", "archaeolog",
      "newly discovered", "star cluster", "milky way",
    ],
  },
  {
    category: "Religion & Culture",
    keywords: [
      "religion", "religious", "interfaith", "ramadan", "eid ", "hajj", "umrah",
      "easter", "lent ", "vatican", "pope ", "church", "mosque", "synagogue",
      "temple", "diwali", "hanukkah", "passover", "vesak", "pilgrimage",
      "clergy", "congregation", "faith-based", "spiritual",
    ],
  },
  {
    category: "Insurance & Industries",
    keywords: [
      "insurtech", "insurance", "reinsurance", "underwriting", "catastrophe bond",
      "actuar", "policyholder", "deductible", "supply chain", "freight forward",
      "warehous", "cold chain", "port congestion", "manufacturing plant", "factory",
      "retailer", "storefront", "mortgage rate", "housing inventory", "homebuilder",
      "hospital system", "prior authorization",
    ],
  },
  {
    category: "Cybersecurity",
    keywords: [
      "breach", "vulnerab", "exploit", "malware", "ransomware", "phishing",
      "zero-day", "0day", "cve", "backdoor", "botnet", "data leak",
      "encryption", "spyware", "ddos", "hacker", "cyber", "stealer",
      "security research", "password", "rce", "patch tuesday",
      "security patch", "openssh",
    ],
  },
  {
    category: "Biotech & Health",
    keywords: [
      " fda", "biotech", "clinical trial", "pharma", "genomics", "crispr",
      "vaccine", "cancer", "therapy", "patient", "disease", "medical",
      "diagnosis", "gene ", "obesity",
    ],
  },
  {
    category: "Climate & Energy",
    keywords: [
      "climate", "carbon", "solar", " wind ", "renewable", "energy grid",
      "emission", "clean energy", "nuclear", "battery", "geothermal",
      "decarbon", "heat wave", "wildfire", "power plant",
      "ppwr", "packaging waste",
    ],
  },
  {
    category: "Space",
    keywords: [
      " space ", "spacex", "nasa", "rocket", "satellite", "orbit",
      "lunar", " mars", "starlink", "asteroid", "astronaut", "telescope",
      "spacecraft",
    ],
  },
  {
    category: "Robotics & Makers",
    keywords: [
      "robot", "robotics", "ros2", "drone", "humanoid", "actuator",
      "locomotion", "manipulator", "self-driving", "autonomous vehicle",
      "slam", "lidar", "quadruped", "mechanical", "maker", "arduino",
      "raspberry", "3d print", "cnc ", "diy ", "movements",
    ],
  },
  {
    category: "Web3 & Crypto",
    keywords: [
      "crypto", "blockchain", "defi", "bitcoin", "ethereum", " web3",
      "nft", "stablecoin", "tokeniz", "wallet", "on-chain", "solana",
      "eurr", "eurc", "regulated issuer",
    ],
  },
  {
    category: "Commodities & Trade",
    keywords: [
      "crude oil", "brent ", "wti ", "gold price", "silver ", "copper ",
      "lithium", "natural gas", "lng ", "uranium", "wheat", "commodit",
      "opec", "bullion", "rare earth", "freight rate", "petroleum",
    ],
  },
  {
    category: "Stocks & Markets",
    keywords: [
      "s&p 500", "nasdaq", "dow jones", "wall street", "equities",
      "stock market", "earnings beat", "earnings miss", "dividend",
      "treasury yield", "bond yield", "rate cut", "rate hike",
      "etf inflow", "etf outflow", "short interest", "share buyback",
    ],
  },
  {
    category: "Demographics & Migration",
    keywords: [
      "immigra", "migration", "migrant", "visa ", "visas", "h-1b",
      "green card", "asylum", "citizenship", "ircc", "refugee",
      "population", "fertility", "birth rate", "aging population",
      "demographic", "census", "urbanization", "human dynamics",
    ],
  },
  {
    category: "Jobs & Careers",
    keywords: [
      " is hiring", "hiring ", "job opening", "job market", "labor market",
      "payroll", "unemployment", "employment situation", "jolts",
      "remote role", "workforce", "talent shortage", "wage growth",
      "recruiting", "careers ", "job opportunit",
    ],
  },
  {
    category: "Business Opportunities",
    keywords: [
      "small business", "sba ", "grant opportunity", "federal contract",
      "procurement", "rfp ", "franchise", "commercializ",
      "market opportunity", "business opportunity", "underserved market",
      "set-aside", "govcon",
    ],
  },
  {
    category: "Data & Analytics",
    keywords: [
      "our world in data", "pew research", "fred blog", "economic indicator",
      "statistical", "survey finds", "poll finds", "empirical", "data analytics",
      "gao report", "audit report", "year-over-year", "telemetry",
    ],
  },
  {
    category: "Motivation & Mindset",
    keywords: [
      "motivation", "resilience", "mindset", "mental model", "burnout",
      "self-discipline", "high-agency", "decision-making", "psychology of",
      "fulfillment", "founder mental", "leadership lesson",
    ],
  },
  {
    category: "Business & Finance",
    keywords: [
      "startup", "funding", "raises", "series a", "series b", "acquisition",
      "acqui", "ipo ", "venture", "valuation", "unicorn", "layoff",
      "earnings", "revenue", "merger", "seed round", "fintech", "bank",
      "payments", "stock ", "shares", "economy", "inflation",
      "investors",
    ],
  },
  {
    category: "Startups & Products",
    keywords: [
      "product hunt", "launch hn", "show hn", "launches", "launch",
      "introduces", "unveils", "announcing", " beta", "ships",
    ],
  },
  {
    category: "Software & Dev",
    keywords: [
      "open source", "github", "developer", "codebase", "coding",
      "programming", "software", "linux", "kernel", " api", "dns",
      "sdk", " cli", "library", "framework", "deploy", "devops",
      "database", " ros2", "compiler", "self-host",
      " rust", "rust ", "htmx", " key-value",
      "distro", "twelve-factor",
      // "windows", " gui" and " dram" used to live here, which is how the
      // Windows Media Creation Tool became a developer story.
    ],
  },
  {
    category: "Consumer Tech",
    keywords: [
      "iphone", "android", "smartphone", "gadget", "wearable", "smartwatch",
      "social media", "tiktok", "instagram", "youtube", "streaming",
      "app store", "bluesky", "browser", "laptop", "headphones", "earbuds",
      "netflix", "spotify", "creator",
      "apple tv", "carplay", "fire tv", "dolby",
    ],
  },
  {
    category: "State Domestic",
    keywords: [
      "state legislature", "statehouse", "state capitol", "state law",
      "state court", "state judge", "state agency", "statewide",
      "state assembly", "state senate", "state budget", "governor",
      "city council", "mayor", "county ",
    ],
  },
  {
    category: "Politics",
    keywords: [
      "election", "congress", "senate", "house of representatives",
      "president", "white house", "legislation", "lawmaker", "impeach",
      "campaign", "ballot", "supreme court", "trump", "biden", "harris",
      "pelosi", "schumer", "parliament", "prime minister", "chancellor",
      "political", "diplomat", "sanction", "tariff", "referendum",
      "executive order", "ceasefire", "geopolit", "bipartisan",
      "foreign policy", "trade war", "central bank", "interest rate",
    ],
  },
  {
    category: "US Domestic",
    keywords: [
      "ftc ", "justice department", "federal judge", "federal court",
      "federal agency", "homeland security", "fema", " cdc ", " epa ",
      "federal reserve", "us economy", "u.s. economy", "us city",
      "u.s. city", "us state", "u.s. state", "washington, d.c",
      "federal ban", "federal ruling",
      "circuit court", "9th circuit", "ninth circuit", "appeals court",
      "police", "license plate",
    ],
  },
  {
    category: "AI",
    keywords: [
      " ai ", "ai-", " ai,", " ai.", " ai's", "a.i.", "artificial intelligence",
      " llm", "llm ", "gpt", "openai", "anthropic", "claude", "gemini",
      "copilot", "machine learning", "deep learning", "neural network",
      "chatbot", "foundation model", "language model", "agentic",
      "open-weight", "open weight", "llm", "qwen",
      "glm", "llama", "grok",
      // The bare tokens " model" and "agent" are gone: they matched "Model S",
      // "business model" and "travel agent", and "Galaxy AI" was enough to file
      // a Samsung phone review under AI.
    ],
  },
  {
    category: "International",
    keywords: [
      "china", "chinese", "beijing", "india", "russia", "kremlin",
      "ukraine", "israel", "gaza", "iran", "north korea", "south korea",
      "japan", "tokyo", " uk ", "britain", "british", "london",
      "france", "french", "germany", "german", "berlin", "europe",
      "european union", " eu ", "nato", "united nations", "global",
      "worldwide", "singapore", "taiwan", "hong kong", "middle east",
      "africa", "latin america", "brazil", "mexico", "canada",
      "australia", "seoul", "geneva", "brussels",
    ],
  },
  {
    category: "Research",
    keywords: [
      "paper", "preprint", "arxiv", "study", "researchers", "university",
      "journal", "peer-review", "nobel", "dataset", "benchmark",
      "scientists", "conference", " ieee",
    ],
  },
];

/**
 * When the headline has no lexicon hit, file onto the desk that intake
 * actually covers — never dump a whole feed into Other.
 */
function defaultCategoryForSource(source: SourceId): NewsCategory {
  switch (source) {
    // Hacker News is general interest with a technical readership, not a
    // developer feed: "no lexicon match" there was being filed as Developer
    // Tools, which put unrelated stories on the wrong desk every hour.
    case "hackernews":
      return "Other";
    case "github":
    case "cloudflare-blog":
    case "github-blog":
    case "lobsters":
    case "arstechnica":
    case "thehindu-tech":
      return "Software & Dev";
    case "openai-news":
    case "deepmind-blog":
    case "huggingface-blog":
    case "simon-willison":
      return "AI";
    case "producthunt":
    case "rest-of-world":
    case "sifted":
    case "fast-company":
    case "disrupt-africa":
    case "latamlist":
    case "inc42":
      return "Startups & Products";
    case "youtube":
    case "instagram":
    case "verge":
    case "engadget":
      return "Consumer Tech";
    case "arxiv-ai":
    case "ieee-spectrum":
    case "mit-tech-review":
    case "nature-news":
    case "quanta":
    case "phys-org":
    case "nist-news":
    case "nsf-news":
    case "cern-courier":
      return "Research";
    case "arxiv-robotics":
      return "Robotics & Makers";
    case "thehackernews":
    case "cisa-kev":
    case "krebs-security":
    case "bleepingcomputer":
    case "dark-reading":
      return "Cybersecurity";
    case "ftc-scams":
    case "doj-press":
    case "malwarebytes":
    case "cpsc-recalls":
      return "Fraud & User Safety";
    case "religion-news":
    case "pew-religion":
    case "vatican-news":
    case "conv-religion":
      return "Religion & Culture";
    case "nasa-universe":
    case "nasa-breaking":
    case "universe-today":
    case "earthsky":
    case "sciencedaily-sp":
    case "sciencedaily-top":
    case "smithsonian-sci":
    case "eso-space":
      return "Cosmos & Discoveries";
    case "insurance-jrnl":
    case "artemis-ins":
    case "supplychain-dive":
    case "mfg-dive":
    case "retail-dive":
    case "housingwire":
      return "Insurance & Industries";
    case "ftc-press":
    case "npr-politics":
    case "thehill":
    case "politico":
    case "federal-register":
    case "uk-gov":
    case "eu-parliament":
    case "ec-press":
      return "Politics";
    case "statescoop":
    case "routefifty":
      return "State Domestic";
    case "bbc-world":
    case "dw-world":
    case "france24":
    case "aljazeera":
    case "scmp":
    case "cna-asia":
    case "un-news":
    case "abc-au":
    case "mercopress":
      return "International";
    case "techcrunch":
    case "nikkei-asia":
    case "african-biz":
      return "Business & Finance";
    case "cnbc-finance":
    case "marketwatch":
    case "seeking-alpha":
    case "sec-press":
    case "fed-press":
    case "ecb-press":
    case "rba-au":
    case "rbi-press":
      return "Stocks & Markets";
    case "investing-comm":
    case "oilprice":
    case "eia-energy":
      return "Commodities & Trade";
    case "pew-research":
    case "ourworldindata":
    case "census-gov":
    case "fred-blog":
    case "gao-reports":
      return "Data & Analytics";
    case "bls-latest":
    case "hn-jobs":
      return "Jobs & Careers";
    case "sba-fedreg":
    case "entrepreneur":
    case "worldbank-news":
      return "Business Opportunities";
    case "canada-ircc":
    case "prb-pop":
      return "Demographics & Migration";
    case "psyche-aeon":
      return "Motivation & Mindset";
    case "canary-media":
    case "carbon-brief":
    case "energy-gov":
      return "Climate & Energy";
    case "stat-news":
    case "gen-biotech":
    case "endpoints":
    case "fda-press":
    case "healthcare-dive":
      return "Biotech & Health";
    case "defiant":
    case "coindesk":
    case "cointelegraph":
    case "decrypt":
      return "Web3 & Crypto";
    case "spacenews":
      return "Space";
    case "digg":
      return "Software & Dev";
    case "reddit":
      return "Other";
    default: {
      const _exhaustive: never = source;
      throw new Error(`unhandled source: ${_exhaustive}`);
    }
  }
}

/**
 * Classify a story into news categories. Returns every matching category
 * (priority order, primary first). Falls back to source-based defaults
 * (Product Hunt → Startups, GitHub → Software) and finally ["Other"].
 */
export function classifyCategories(
  title: string,
  excerpt?: string,
  source?: SourceId,
): NewsCategory[] {
  const hay = ` ${(title + " " + (excerpt ?? "")).toLowerCase()} `;
  const out: NewsCategory[] = [];
  for (const { category, keywords } of LEX) {
    if (keywords.some((k) => hay.includes(k))) out.push(category);
  }
  if (out.length === 0) {
    out.push(source ? defaultCategoryForSource(source) : "Other");
  }

  // Desk gate. A phone review containing "Galaxy AI" was landing in the AI
  // rail, and a Windows tips post in Software & Dev, because one keyword beat
  // the whole story. Those three desks are the ones the audit named; a games
  // console review stays in Gaming, and a genuinely news-bearing headline —
  // "how to patch the OpenSSH RCE" — keeps its real desk.
  if (isConsumerFluff(title, excerpt) && !hasDecisiveFounderSignal(title, excerpt)) {
    const polluted = out.filter((c) => CONSUMER_INTRUDES_ON.includes(c));
    if (polluted.length > 0) {
      const honest = out.filter((c) => !CONSUMER_INTRUDES_ON.includes(c));
      return honest.length > 0 ? honest : ["Consumer Tech"];
    }
    // An unclassified consumer how-to should not default to a research or
    // unknown desk just because its source usually files elsewhere.
    if (out.length === 1 && out[0] === "Other") return ["Consumer Tech"];
  }
  return out;
}

/** The headline section a story belongs to (falls back to Other). */
export function primaryCategory(categories?: NewsCategory[]): NewsCategory {
  return categories?.[0] ?? "Other";
}

/**
 * "Top News" ranking: engagement that survives a recency decay, so a 300-point
 * story from 6 hours ago outranks a 40-point story from 10 minutes ago only
 * when the math says so. Scores are log-scaled because raw engagement units
 * are wildly incomparable across sources (GitHub stars vs HN points) — log
 * keeps 250k-star repos and 300-point threads in the same magnitude.
 * Deterministic and explainable.
 */
export function topNews<T extends { score?: number | null; publishedAt: number }>(
  stories: T[],
  n = 10,
): T[] {
  const now = Date.now();
  const rank = (s: T): number => {
    const hours = Math.max(0, (now - s.publishedAt) / 3_600_000);
    const score = typeof s.score === "number" ? s.score : 0;
    return Math.log10(score + 10) / Math.pow(hours + 2, 1.25);
  };
  return [...stories].sort((a, b) => rank(b) - rank(a)).slice(0, n);
}
