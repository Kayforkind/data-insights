import type { NewsCategory, ReportEvent } from "./types";

/**
 * Context → visual concept (the "slightly relevant is fine" tier).
 *
 * A niche story (`Pharvaris`, `Copperhead`, `DaVinci Resolve`) has no
 * encyclopedia page of its own, so an entity-precise image search finds
 * nothing and the story ends up on a typographic plate. But the story's
 * *context* — its desk, its subject terms — is eminently searchable: a
 * biotech trial is a laboratory, a funding round is a trading floor.
 *
 * This module turns that context into picture ideas, deterministically:
 *
 *   terms   which story words select the concept (matched as substrings,
 *           so "biopharma" selects the biotech concept through "pharma");
 *   phrases the picture ideas to search for, most specific first. Each is a
 *           subject, not a loose keyword — that is what makes a search return
 *           a *photographable* article with a lead image;
 *   allow   tokens that keep a candidate on-topic. A hit passes when its
 *           title or description mentions one, which is what rejects the
 *           encyclopedia's pop-culture namesakes (searching "laboratory" also
 *           surfaces Dexter's Laboratory). Empty means "accept anything not
 *           caught by the blacklist" — the honest default for the catch-all.
 *
 * Pure and dependency-free: the studio, the resolver and the tests share it.
 */

export interface VisualConcept {
  /** Stable label for logs and tests. */
  id: string;
  /** Story terms that select this concept (lowercase substrings). */
  terms: string[];
  /** Picture ideas to search for, most specific first (Wikipedia subjects). */
  phrases: string[];
  /** Tokens that make a candidate on-topic. Empty = accept any. */
  allow: string[];
}

const BIOTECH: VisualConcept = {
  id: "biotech",
  terms: [
    "biotech", "pharma", "clinical", "vaccine", "drug", "patient", "gene",
    "cancer", "medical", "health", "obesity", "trial", " fda", "therapy",
    "sirna", "disease", "hospital", "medicine", "oncolog", "antibiotic",
    "diagnos", "surger", "nurse", "cdc", "nih ", "molecul", "protein",
  ],
  phrases: [
    "Pharmaceutical industry",
    "Clinical trial",
    "Drug development",
    "Laboratory",
    "Medication",
    "Biotechnology",
    "Medical research",
    "Vaccine",
    "Microscope",
    "Hospital",
    "Pharmacology",
  ],
  // Deliberately domain nouns only: "research" and "science" let a public
  // research university or an encyclopedia article about science-in-general
  // through, which is how a drug-pricing story ended up with a campus photo.
  allow: [
    "pharma", "clinic", "drug", "labor", "medic", "biotech", "health",
    "hospital", "microscop", "vaccin", "genom", "chemis", "biolog", "disease",
    "surgery", "anatomy", "molecul", "oncology", "patholog", "pharmacolog",
  ],
};

const AI: VisualConcept = {
  id: "ai",
  terms: [
    "artificial intelligence", " ai ", "ai-", "ai,", "llm", "gpt", "openai",
    "anthropic", "claude", "gemini", "neural", "machine learning", "chatbot",
    "copilot", "deep learning", "dataset", "benchmark", "model", "agent",
    "inference", "transformer",
  ],
  phrases: [
    "Artificial intelligence",
    "Machine learning",
    "Neural network",
    "Supercomputer",
    "Data center",
    "Computer cluster",
    "Algorithm",
    "Natural language processing",
    "Robot",
  ],
  allow: [
    "artificial intelligence", "machine learning", "neural", "algorithm",
    "supercomput", "data cent", "language model", "computer", "computing",
    "robot", "mathematic",
  ],
};

const SECURITY: VisualConcept = {
  id: "security",
  terms: [
    "breach", "vulnerab", "malware", "ransomware", "phishing", "exploit",
    "hacker", "cyber", "encryption", "password", "botnet", "spyware", "ddos",
    "zero-day", "0day", "security", "privacy", "firewall", "spam",
  ],
  phrases: [
    "Computer security",
    "Cyberattack",
    "Malware",
    "Encryption",
    "Server room",
    "Computer network",
    "Data breach",
    "Software bug",
    "Padlock",
    "Public key cryptography",
  ],
  allow: [
    "security", "comput", "cyber", "malware", "encrypt", "network", "hacker",
    "software", "internet", "server", "cryptograph", "data", "privacy",
    "lock", "surveillance",
  ],
};

const CRYPTO: VisualConcept = {
  id: "crypto",
  terms: [
    "crypto", "bitcoin", "blockchain", "ethereum", "defi", "stablecoin",
    " web3", "nft", "wallet", "solana", "on-chain", "token",
  ],
  phrases: [
    "Cryptocurrency",
    "Bitcoin",
    "Blockchain",
    "Ethereum",
    "Cryptocurrency exchange",
    "Digital currency",
    "Smart contract",
  ],
  allow: ["crypto", "bitcoin", "blockchain", "currency", "token", "financ", "digital", "money", "exchange"],
};

const SPACE: VisualConcept = {
  id: "space",
  terms: [
    "space", "rocket", "satellite", "orbit", "nasa", "spacex", "lunar",
    "mars", "starlink", "asteroid", "astronaut", "telescope", "spacecraft",
    "launch vehicle",
  ],
  phrases: [
    "Satellite",
    "Rocket launch",
    "Space exploration",
    "Spacecraft",
    "Orbital spaceflight",
    "Astronomy",
    "Space telescope",
    "Launch vehicle",
  ],
  allow: ["space", "rocket", "satellite", "orbit", "astronom", "nasa", "launch", "planet", "telescop", "aerospace", "moon", "mars"],
};

const CLIMATE: VisualConcept = {
  id: "climate",
  terms: [
    "climate", "carbon", "solar", "wind farm", "renewable", "emission",
    "battery", "nuclear", "geothermal", "energy grid", "energy", "wildfire",
    "power plant", "decarbon", "heat wave", "electricity",
  ],
  phrases: [
    "Solar panel",
    "Wind turbine",
    "Power station",
    "Electrical grid",
    "Battery (electricity)",
    "Renewable energy",
    "Nuclear power plant",
    "Solar power",
    "Wind farm",
    "Energy storage",
  ],
  allow: ["energy", "solar", "wind", "power", "battery", "electric", "renewable", "climate", "carbon", "nuclear", "environment", "grid", "turbine", "emission"],
};

const HARDWARE: VisualConcept = {
  id: "hardware",
  terms: [
    "chip", "semiconductor", " gpu", " gpu ", " cpu", "silicon", "wafer",
    "foundry", "processor", "hardware", "microcontroller", "transistor",
    "risc-v", "arm64", "memory", "storage",
  ],
  phrases: [
    "Central processing unit",
    "Graphics processing unit",
    "Integrated circuit",
    "Semiconductor device fabrication",
    "Printed circuit board",
    "Microcontroller",
    "Computer hardware",
    "Transistor",
  ],
  allow: ["process", "circuit", "semiconductor", "comput", "hardware", "microprocessor", "silicon", "chip", "electronic", "transistor", "memory", "engineer"],
};

const ROBOTICS: VisualConcept = {
  id: "robotics",
  terms: [
    "robot", "humanoid", "drone", "actuator", "autonomous", "lidar",
    "quadruped", "manipulator", "automation", "locomotion", "ros2",
  ],
  phrases: [
    "Industrial robot",
    "Robot arm",
    "Unmanned aerial vehicle",
    "Robotics",
    "Humanoid robot",
    "Automation",
    "Self-driving car",
    "Machine",
  ],
  allow: ["robot", "automation", "machine", "drone", "autonomous", "mechatronic", "manufactur", "engineering", "actuator", "vehicle"],
};

const SOFTWARE: VisualConcept = {
  id: "software",
  terms: [
    "open source", "github", "compiler", "programming", "developer",
    "codebase", "kernel", "linux", " api", "software", "framework",
    "database", "dns", " sdk", " devops", "server", "cdn", "typescript",
    " rust", "python", "git ", "codepen", "jellyfin", "davinci",
  ],
  phrases: [
    "Source code",
    "Computer programming",
    "Software development",
    "Operating system",
    "Version control",
    "Database",
    "Application programming interface",
    "Server (computing)",
    "Integrated development environment",
  ],
  allow: ["software", "program", "comput", "code", "develop", "database", "operating system", "server", "internet", "information technology", "linux", "engineering", "technology", "data"],
};

const CONSUMER: VisualConcept = {
  id: "consumer",
  terms: [
    "iphone", "android", "smartphone", "laptop", "headphone", "earbuds",
    "wearable", "smartwatch", "gadget", "tablet", "browser", "streaming",
    "netflix", "spotify", "tiktok", "youtube", "instagram", "social media",
    "camera", "monitor", "display", "printer", "router",
  ],
  phrases: [
    "Smartphone",
    "Laptop",
    "Headphones",
    "Consumer electronics",
    "Smartwatch",
    "Tablet computer",
    "Streaming media",
    "Social media",
    "Digital camera",
    "Computer monitor",
  ],
  allow: ["phone", "comput", "device", "electronic", "audio", "media", "television", "camera", "consumer", "laptop", "display", "technology", "printer"],
};

const GAMING: VisualConcept = {
  id: "gaming",
  terms: [
    "gaming", "game", "console", "playstation", "xbox", "nintendo", " steam",
    "esport", "speedrun", "emulator", "minecraft", "arcade",
  ],
  phrases: [
    "Video game",
    "Video game console",
    "Game controller",
    "Personal computer game",
    "Arcade game",
    "Esports",
    "Handheld game console",
    "Video game development",
  ],
  allow: ["game", "console", "gaming", "arcade", "esport", "gamepad", "controller", "comput", "software", "entertainment"],
};

const FINANCE: VisualConcept = {
  id: "finance",
  terms: [
    "funding", "raises", "raise", "valuation", " ipo", "revenue", "earnings",
    "acquisition", "merger", "layoff", "investor", "market", "stock", "bank",
    "fintech", "economy", "inflation", "payment", "startup", "venture",
    "pricing", "profit", "billion", "million",
  ],
  phrases: [
    "Stock market",
    "Financial market",
    "Bank",
    "Startup company",
    "Venture capital",
    "Office",
    "Economy",
    "Retail",
    "Corporate headquarters",
  ],
  allow: ["financ", "bank", "market", "business", "econom", "invest", "capital", "compan", "office", "trade", "currency", "commerce", "corporate", "industry", "money"],
};

const POLITICS: VisualConcept = {
  id: "politics",
  terms: [
    "election", "congress", "senate", "parliament", "president", "campaign",
    "ballot", "vote", "lawmaker", "legislation", "court", "judge", "lawsuit",
    "ruling", "antitrust", "regulation", "federal", "government", "policy",
    "tariff", "sanction", "minister", "mayor", "governor",
  ],
  phrases: [
    "Ballot box",
    "Voting",
    "Legislative assembly",
    "Courthouse",
    "Government",
    "Parliament",
    "Supreme court",
    "Public policy",
    "Regulatory agency",
  ],
  allow: ["politic", "government", "election", "vote", "ballot", "court", "law", "legal", "judge", "parliament", "senate", "congress", "regulat", "public", "civil", "judicial", "ministry", "diplomat", "state"],
};

const WORK: VisualConcept = {
  id: "work",
  terms: ["hiring", "layoff", "remote work", "workplace", "employee", "union", "salary", "manager", " hr ", "workforce", "resign", "promotion"],
  phrases: ["Office", "Employment", "Workplace", "Trade union", "Remote work", "Recruitment", "Business administration"],
  allow: ["employ", "work", "office", "labour", "labor", "union", "business", "career", "recruit", "management", "econom"],
};

const RESEARCH: VisualConcept = {
  id: "research",
  terms: [
    "paper", "preprint", "arxiv", "study", "researcher", "university",
    "journal", "peer-review", "benchmark", "scientist", "experiment",
    "dataset", "theorem", "physics", "quantum", "chemistry", "biology",
    "mathematic", "professor", "laborator",
  ],
  phrases: [
    "Research",
    "Scientific method",
    "University",
    "Academic publishing",
    "Laboratory",
    "Scientific journal",
    "Experiment",
    "Physics",
    "Chemistry",
    "Mathematics",
  ],
  allow: ["research", "scien", "university", "academ", "labor", "stud", "physics", "chemistr", "biolog", "mathemat", "journal", "experiment", "statistic"],
};

const MEDIA: VisualConcept = {
  id: "media",
  terms: [
    "creator", "newsroom", "journalism", "media", "press", "podcast",
    "influencer", "advertis", "broadcast", "film", "studio", "publish",
  ],
  phrases: ["Journalism", "Newsroom", "Mass media", "Video production", "Podcast", "Press", "Broadcasting"],
  allow: ["media", "journal", "news", "press", "video", "broadcast", "publish", "content", "television", "communication", "film"],
};

const TRANSPORT: VisualConcept = {
  id: "transport",
  terms: ["electric vehicle", "self-driving", " tesla", "car ", "train", "rail", "aviation", "flight", "airline", "shipping", "logistics", "traffic"],
  phrases: ["Automobile", "Electric vehicle", "Self-driving car", "Rail transport", "Airline", "Traffic", "Logistics"],
  allow: ["auto", "vehicle", "car", "transport", "rail", "train", "aviation", "airline", "traffic", "road", "motor", "logistic", "ship"],
};

const WORLD: VisualConcept = {
  id: "world",
  terms: [],
  phrases: ["World map", "Globe", "Capital city", "Diplomacy", "United Nations", "International relations"],
  allow: [],
};

/** The honest catch-all: no domain match, so accept anything photogenic. */
export const DEFAULT_CONCEPT: VisualConcept = {
  id: "generic",
  terms: [],
  phrases: [
    "Technology",
    "Newspaper",
    "Office",
    "City",
    "Research",
    "Information technology",
    "Business",
    "Data center",
  ],
  allow: [],
};

/** Specific concepts first: "chip" must beat "software" for a chip story. */
export const CONCEPTS: VisualConcept[] = [
  BIOTECH,
  AI,
  SECURITY,
  CRYPTO,
  SPACE,
  CLIMATE,
  HARDWARE,
  ROBOTICS,
  GAMING,
  CONSUMER,
  TRANSPORT,
  MEDIA,
  WORK,
  POLITICS,
  FINANCE,
  RESEARCH,
  SOFTWARE,
];

/** Every desk has a concept, so no story is ever left without a picture idea. */
export const CATEGORY_CONCEPTS: Record<NewsCategory, VisualConcept> = {
  "Top News": DEFAULT_CONCEPT,
  AI,
  "Software & Dev": SOFTWARE,
  "Robotics & Makers": ROBOTICS,
  Gaming: GAMING,
  Cybersecurity: SECURITY,
  "Web3 & Crypto": CRYPTO,
  "Business & Finance": FINANCE,
  "Stocks & Markets": FINANCE,
  "Commodities & Trade": CLIMATE,
  "Data & Analytics": RESEARCH,
  "Jobs & Careers": FINANCE,
  "Business Opportunities": FINANCE,
  "Demographics & Migration": WORLD,
  "Motivation & Mindset": DEFAULT_CONCEPT,
  "Religion & Culture": WORLD,
  "Cosmos & Discoveries": SPACE,
  "Fraud & User Safety": SECURITY,
  "Insurance & Industries": FINANCE,
  "Startups & Products": FINANCE,
  "Consumer Tech": CONSUMER,
  Politics: POLITICS,
  "US Domestic": POLITICS,
  "State Domestic": POLITICS,
  International: WORLD,
  "Biotech & Health": BIOTECH,
  "Climate & Energy": CLIMATE,
  Space: SPACE,
  Research: RESEARCH,
  Other: DEFAULT_CONCEPT,
};

const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "of", "in", "on", "for", "to", "with", "at",
  "by", "from", "is", "are", "was", "were", "be", "been", "new", "how", "why",
  "what", "its", "after", "before", "over", "into", "amid", "says", "said",
  "will", "can", "could", "should", "may", "might", "us", "you", "your",
  "this", "that", "more", "than", "when", "where", "who", "but", "not",
]);

/** The headline's most distinctive words, as one search phrase. */
export function titleKeywordPhrase(story: Pick<ReportEvent, "title">, limit = 6): string {
  const words = story.title
    .replace(/[|–—:,'"“”()]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w.toLowerCase()))
    .slice(0, limit);
  const phrase = words.join(" ");
  return phrase.length >= 6 ? phrase : "";
}

/**
 * The story text the concept is read from.
 *
 * Deliberately NOT `summary`: that field is our own take, and it names the
 * wire ("From Hacker News", "Our take: Developer Tools — ai"). Including it
 * made every Hacker News story match the security concept on the word
 * "hacker", so printers and animation libraries were illustrated with
 * malware. Only the story's own words count.
 */
function storyHaystack(story: ReportEvent): string {
  return [
    story.title,
    story.excerpt ?? "",
    (story.topics ?? []).join(" "),
    (story.categories ?? []).join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

/** The concept a story selects, falling back to its desk's concept. */
export function storyVisualConcept(story: ReportEvent): VisualConcept {
  const hay = storyHaystack(story);
  const matched = CONCEPTS.find((concept) => concept.terms.some((term) => hay.includes(term)));
  if (matched) return matched;
  const desk = story.categories?.[0];
  return (desk && CATEGORY_CONCEPTS[desk]) || DEFAULT_CONCEPT;
}

export interface VisualSearchPlan {
  /** Picture ideas to search, most promising first (concept, desk, headline). */
  phrases: string[];
  /** Tokens that keep a candidate on-topic; empty means accept any. */
  allow: string[];
  /** Which concept produced the plan — for logs and the admin panel. */
  concept: string;
}

/**
 * The full search plan for a story: the matched concept's ideas, then the
 * desk's (same concept usually, but the fallback matters when a story matched
 * on a subject that has no strong visual), then a headline phrase as the last
 * shot before giving up and painting.
 */
export function visualSearchPlan(story: ReportEvent, limit = 6): VisualSearchPlan {
  const concept = storyVisualConcept(story);
  const desk = story.categories?.[0] ? CATEGORY_CONCEPTS[story.categories[0]] : undefined;
  const phrases: string[] = [];
  const push = (phrase: string) => {
    const p = phrase.trim();
    if (p.length > 2 && !phrases.includes(p)) phrases.push(p);
  };
  for (const phrase of concept.phrases) push(phrase);
  for (const phrase of desk?.phrases ?? []) push(phrase);
  push(titleKeywordPhrase(story));
  return { phrases: phrases.slice(0, limit), allow: concept.allow, concept: concept.id };
}

/**
 * Encyclopedia article names that are pop-culture namesakes rather than the
 * subject we asked for — searching "laboratory" yields Dexter's Laboratory,
 * searching "chrome" yields a band. Their images are never what a news card
 * should show.
 */
const POP_CULTURE = [
  "animated", "television series", "tv series", "sitcom", "video game series",
  "video game developer", "fictional", "fictional character", "novel", "film",
  "movie", "album", "song", "band", "musical", "manga", "comic", "anime",
  "cartoon", "soap opera", "opera", "play", "poem", "disambiguation",
];

/**
 * Is a found candidate suitable for this concept? Rejects pop-culture
 * namesakes always, then requires the article's title or description to
 * mention one of the concept's tokens (when the concept declares any).
 */
export function candidateRelevant(
  candidate: { title?: string; description?: string },
  allow: readonly string[],
): boolean {
  const hay = `${candidate.title ?? ""} ${candidate.description ?? ""}`.toLowerCase();
  if (POP_CULTURE.some((token) => hay.includes(token))) return false;
  if (allow.length === 0) return true;
  return allow.some((token) => hay.includes(token));
}
