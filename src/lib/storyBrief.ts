import { primaryCategory } from "./categories";
import { decodeEntities, isRealAssessment } from "./rights";
import { SOURCES } from "./types";
import type { NewsCategory, ReportEvent } from "./types";

/**
 * Single source of truth for fast (~25-second) full-story comprehension +
 * high-leverage founder/engineer insights across /story/[id], /report,
 * /trends, /feed.xml, and story cards.
 *
 * Design guarantees:
 *  - Zero classifier stub leakage ("ai signal(s) detected...", "becomes a commodity...")
 *  - Zero summary-vs-excerpt duplication (publisher excerpt is omitted when
 *    substantially identical to the story summary)
 *  - Honest labeling (`hasAI`: AI editorial synthesis vs deterministic desk
 *    signal framework while full AI synthesis is queued)
 */

export interface DistilledStoryBrief {
  hasAI: boolean;
  scanTimeLabel: string;
  /** Clearest factual account of what happened. */
  storySummary: string;
  /** Included ONLY when it adds non-duplicate text beyond `storySummary`. */
  publisherExcerpt: string | null;
  /** 2-5 concise, non-redundant factual points. */
  keyFacts: string[];
  /** Sharp 90-day strategic takeaway for founders/engineers. */
  whyItMatters: string;
  /** Concrete 1-line action builders/operators can take now. */
  builderMove: string;
  /** 2-3 verifiable follow-up milestones or falsifiers. */
  watchSignals: string[];
  /** Named entities extracted by the engine (excluding placeholder "Industry participant"). */
  entities: string[];
  impactScore: number | null;
  sentiment: "positive" | "neutral" | "negative" | null;
  confidence: "high" | "medium" | "low" | null;
  generatedAt: number | null;
}

const STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "have", "has",
  "are", "was", "were", "will", "its", "their", "about", "after", "over",
  "more", "than", "new", "how", "why", "what", "when", "who", "you", "your",
]);

function significantTokens(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  return new Set(words);
}

/** Jaccard token similarity between two short passages (0..1). */
export function textOverlapRatio(a: string, b: string): number {
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (!cleanA || !cleanB) return 0;
  if (cleanA.includes(cleanB) || cleanB.includes(cleanA)) return 1;
  const setA = significantTokens(cleanA);
  const setB = significantTokens(cleanB);
  if (setA.size === 0 || setB.size === 0) return 0;
  let shared = 0;
  for (const tok of setA) {
    if (setB.has(tok)) shared += 1;
  }
  const union = setA.size + setB.size - shared;
  return union > 0 ? shared / union : 0;
}

interface ArchetypeInsight {
  pattern: RegExp;
  why: string;
  move: string;
  watch: string[];
}

const ARCHETYPES: ArchetypeInsight[] = [
  {
    pattern: /\b(cve-\d{4}-\d+|zero[- ]day|ransomware|breach|exploit|vulnerabilit|rce|backdoor|supply[- ]chain|malware|phishing|leaked|auth bypass|credential|patch)\b/i,
    why: "Active vulnerabilities and compromises change operational risk immediately: any shared dependency, identity provider, or exposed endpoint in your stack becomes a near-term attack surface.",
    move: "Audit lockfiles, cloud IAM roles, and vendor security advisories within 48 hours to confirm whether affected versions run in production.",
    watch: [
      "Vendor patch notes, CVE severity scoring, and confirmed in-the-wild exploitation indicators",
      "Downstream advisories from cloud providers, package registries, or CISA KEV additions",
    ],
  },
  {
    pattern: /\b(llm|model|weights|inference|reasoning|benchmark|tokens|context window|multimodal|gpt|claude|gemini|llama|qwen|deepseek|mistral|agent|fine[- ]tun|diffusion|video model)\b/i,
    why: "Frontier and open-weights releases reset the quality-per-dollar curve, quickly turning paid API workflows into commodity features or newly viable local/edge capabilities.",
    move: "Run a quick side-by-side eval on your real production prompts (latency, accuracy, and token cost) before locking into a single provider.",
    watch: [
      "Independent third-party benchmarks, real-world latency numbers, and API pricing tiers",
      "Model license terms and quantized open-weights support in vLLM, llama.cpp, or Ollama",
    ],
  },
  {
    pattern: /\b(open[- ]source|github|sdk|cli|framework|compiler|runtime|database|postgres|sqlite|kubernetes|docker|rust|typescript|python|library|release v?\d|self[- ]host)\b/i,
    why: "Developer infrastructure shifts compound fast: an ergonomic tool or faster runtime can erase weeks of glue code, while immature dependencies introduce long-term maintenance drag.",
    move: "Inspect the repository license, commit cadence, and migration path on a small non-critical slice before standardizing across the team.",
    watch: [
      "Changelog stability, issue triage responsiveness, and production adoption reports",
      "License or governance changes and native platform absorption by hyperscalers",
    ],
  },
  {
    pattern: /\b(raises|funding|series [a-e]|seed round|valuation|acquir|acquisition|merger|ipo|billion|million|launches|launched|startup|unicorn)\b/i,
    why: "Fresh capital and M&A show where enterprise buyers are actively signing checks—and where incumbents leave high-margin workflow wedges open for focused challengers.",
    move: "Map the buyer persona and pricing gap around this category to spot unbundled integrations or complementary tooling opportunities.",
    watch: [
      "Customer case studies, pricing pages, and hiring velocity across engineering and GTM",
      "Competitive responses or bundling moves from incumbent platforms in the same segment",
    ],
  },
  {
    pattern: /\b(sec|ftc|doj|antitrust|regulat|export control|tariff|lawsuit|court|ban|legislation|eu ai act|gdpr|compliance|fda|fcc|senate|congress|policy)\b/i,
    why: "Regulatory and enforcement shifts redraw distribution and compliance boundaries within 1–2 quarters, penalizing brittle business models while rewarding compliant-by-default tools.",
    move: "Check effective dates, jurisdictional thresholds, and data-residency or disclosure requirements that touch your customer base.",
    watch: [
      "Published statutory text, agency enforcement timelines, and formal appeal filings",
      "How major cloud and enterprise vendors update their standard terms or default controls",
    ],
  },
  {
    pattern: /\b(chip|gpu|npu|tpu|silicon|semiconductor|tsmc|nvidia|amd|intel|robot|humanoid|drone|battery|solar|nuclear|grid|data center|power|energy|satellite|rocket|orbit|launch vehicle)\b/i,
    why: "Hardware, compute, and energy constraints set the real physical ceiling on software margins—changes in unit cost, power envelope, or supply lead times cascade straight into cloud pricing.",
    move: "Factor compute capacity, BOM trends, and vendor supply concentration into your 12-month infrastructure and unit-economics plan.",
    watch: [
      "Volume shipment dates, independent power/performance measurements, and cloud availability",
      "Capex commitments, permitting milestones, or multi-year supply agreements",
    ],
  },
  {
    pattern: /\b(clinical trial|biotech|fda|drug|therap|gene|crispr|protein|paper|arxiv|study|researchers|breakthrough|quantum|qubit|fusion)\b/i,
    why: "Early scientific and clinical milestones rarely ship next week, but they signal which datasets, simulation pipelines, and specialized workflows will command budgets over the next 12–24 months.",
    move: "Separate reproducible methods and public datasets you can leverage today from speculative claims still awaiting peer review or clinical replication.",
    watch: [
      "Code/dataset release, independent replication, or regulatory milestone progression",
      "Spinout formation or commercial licensing partnerships moving the work out of the lab",
    ],
  },
  {
    pattern: /\b(outage|downtime|postmortem|incident|degraded|offline|failure|corrupt|memory leak|latency spike)\b/i,
    why: "Major production outages expose hidden single points of failure shared across modern cloud stacks—and create immediate urgency for failover and observability improvements.",
    move: "Review whether your critical path shares this upstream dependency and verify degraded-mode fallbacks and alerting thresholds.",
    watch: [
      "The formal engineering postmortem detailing root cause and blast radius",
      "Published SLA remedies and architectural isolation changes from the provider",
    ],
  },
  {
    pattern: /\b(pricing|price hike|quota|rate limit|api change|deprecat|sunset|paywall|subscription|monetiz|terms of service|app store)\b/i,
    why: "Upstream pricing and API policy shifts directly compress gross margins and can break core distribution loops overnight if you lack an abstraction layer.",
    move: "Stress-test your unit economics under the new terms and keep an exit path or multi-provider fallback for critical APIs.",
    watch: [
      "Effective billing cutover dates, grandfathering rules, and developer migration guides",
      "Open-source or competing vendor alternatives gaining traction from displaced users",
    ],
  },
  {
    pattern: /\b(layoff|cuts jobs|restructur|hiring|workforce|enterprise|earnings|revenue|guidance|margin)\b/i,
    why: "Headcount and earnings shifts signal where enterprise IT budgets are tightening or reallocating—affecting both sales cycle length and senior engineering hiring availability.",
    move: "Anchor product pitches on measurable cost reduction or fast ROI when selling into budget-constrained verticals.",
    watch: [
      "Quarterly guidance from peers in the same sector to distinguish isolated vs systemic shifts",
      "Follow-on leadership changes, product sunsets, or shifted R&D priorities",
    ],
  },
];

const DESK_FALLBACK_WATCH: Partial<Record<NewsCategory, string>> = {
  AI: "Independent benchmarks, pricing announcements, or open-weights releases confirming the claim",
  "Software & Dev": "Release notes, repository adoption, or breaking-change migration guides",
  "Robotics & Makers": "Hardware spec sheets, customer pilots, or commercial shipment dates",
  Cybersecurity: "CVE details, vendor patches, and active exploitation indicators",
  "Biotech & Health": "Clinical trial filings, peer-reviewed data, or regulator actions",
  "Climate & Energy": "Deployment capacity, permitting decisions, or project financing updates",
  Space: "Launch manifests, licensing updates, or commercial contract awards",
  "Startups & Products": "Pricing details, customer traction, or follow-on corroboration",
  "Business & Finance": "Official filings, earnings disclosures, or peer market reaction",
  "Web3 & Crypto": "On-chain usage metrics, security audits, or regulatory filings",
  Research: "Published paper artifacts, open benchmarks, or independent replication",
};

function extractConcreteSignals(story: ReportEvent, sourceLabel: string, primaryDesk: NewsCategory): string[] {
  const facts: string[] = [];
  const combined = `${story.title} ${story.excerpt ?? ""}`;

  // Extract concrete figures ($ amounts, percentages, CVEs, version numbers, scale units)
  const figures = combined.match(
    /(?:CVE-\d{4}-\d+|\$\d+(?:\.\d+)?\s?(?:[BMK]|billion|million|thousand)?|\b\d+(?:\.\d+)?%|\bv\d+\.\d+(?:\.\d+)?|\b\d+(?:\.\d+)?\s?(?:B|M|K|GB|TB|ms|fps|GW|MW)\b)/gi,
  );
  if (figures && figures.length > 0) {
    const uniq = [...new Set(figures.map((f) => f.trim()))].slice(0, 4);
    facts.push(`Key figures referenced in reporting: ${uniq.join(", ")}.`);
  }

  if (story.alsoOn && story.alsoOn.length > 0) {
    const outlets = story.alsoOn.map((id) => SOURCES[id]?.label ?? id);
    facts.push(`Corroborated across ${1 + outlets.length} desks: ${sourceLabel} plus ${outlets.join(", ")}.`);
  } else {
    facts.push(`Primary dispatch from ${sourceLabel} under the ${primaryDesk} desk.`);
  }

  if (story.score != null && story.score >= 25) {
    facts.push(`Strong early community signal: ▲ ${story.score.toLocaleString("en-US")} points on ${sourceLabel}.`);
  }

  if (story.topics.length > 0) {
    facts.push(`Impacted focus domains: ${story.topics.slice(0, 3).join(", ")}.`);
  }

  return facts.slice(0, 4);
}

function matchArchetype(story: ReportEvent): Omit<ArchetypeInsight, "pattern"> {
  const haystack = `${story.title} ${story.excerpt ?? ""} ${story.topics.join(" ")} ${(story.categories ?? []).join(" ")}`;
  for (const arch of ARCHETYPES) {
    if (arch.pattern.test(haystack)) return arch;
  }
  const desk = primaryCategory(story.categories);
  return {
    why: `Signals on the ${desk} desk often surface early shifts in tooling, distribution, or buyer behavior before they appear in lagging industry reports.`,
    move: "Read the primary source for concrete technical constraints, pricing, or timeline specifics before deciding whether to act.",
    watch: [
      DESK_FALLBACK_WATCH[desk] ?? "Follow-up reporting from a second independent outlet confirming concrete details",
      "Direct product documentation, filings, or measurable adoption data over the next 7 days",
    ],
  };
}

function cleanEntities(story: ReportEvent, hasAI: boolean): string[] {
  const raw = hasAI
    ? (story.enrichment?.entities ?? [])
    : story.who && story.who !== "Industry participant" && story.who.length <= 48
      ? [story.who]
      : [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const e of raw) {
    const cleaned = e.trim();
    if (!cleaned || /^industry participant$/i.test(cleaned)) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out.slice(0, 8);
}

function dedupeStrings(items: readonly string[], againstText?: string): string[] {
  const out: string[] = [];
  for (const raw of items) {
    const cleaned = raw.trim();
    if (!cleaned) continue;
    if (againstText && textOverlapRatio(cleaned, againstText) >= 0.8) continue;
    if (out.some((prev) => textOverlapRatio(prev, cleaned) >= 0.78)) continue;
    out.push(cleaned);
  }
  return out;
}

/**
 * Distill any archived story into a concise, conflict-free Story + Insights
 * brief suitable for 25-second scanning on `/story/[id]`, `/report`, `/trends`,
 * `/feed.xml`, and story cards.
 */
export function distillStoryBrief(story: ReportEvent): DistilledStoryBrief {
  const hasAI = isRealAssessment(story.enrichment);
  const e = hasAI ? story.enrichment! : null;
  const sourceLabel = SOURCES[story.source]?.label ?? story.source;
  const primaryDesk = primaryCategory(story.categories);
  const decodedExcerpt = story.excerpt ? decodeEntities(story.excerpt).trim() : null;
  const arch = matchArchetype(story);

  let storySummary: string;
  if (e && e.summary.trim().length > 0) {
    storySummary = e.summary.trim();
  } else if (decodedExcerpt) {
    storySummary = decodedExcerpt;
  } else {
    const alsoCount = story.alsoOn?.length ?? 0;
    const corroboration =
      alsoCount > 0
        ? ` (also covered by ${story.alsoOn!.map((id) => SOURCES[id]?.label ?? id).join(", ")})`
        : "";
    storySummary = `${sourceLabel} reports on ${story.title.replace(/\.$/, "")}${corroboration}. Open the original source for the full technical write-up while our AI assessment desk finishes its deeper read.`;
  }

  // Only surface the publisher excerpt separately when AI wrote its own summary
  // AND the publisher teaser adds genuinely non-duplicate context.
  const publisherExcerpt =
    hasAI && decodedExcerpt && textOverlapRatio(storySummary, decodedExcerpt) < 0.65
      ? decodedExcerpt
      : null;

  const keyFacts =
    e && e.keyPoints.length > 0
      ? dedupeStrings(e.keyPoints, storySummary).slice(0, 5)
      : extractConcreteSignals(story, sourceLabel, primaryDesk);

  const whyItMatters =
    e && e.significance.trim().length > 0 ? e.significance.trim() : arch.why;

  const builderMove =
    e && e.builderMove && e.builderMove.trim().length > 0
      ? e.builderMove.trim()
      : arch.move;

  const rawWatch =
    e && e.whatToWatch.length > 0 ? e.whatToWatch : arch.watch;
  const watchSignals = dedupeStrings(rawWatch).slice(0, 3);

  return {
    hasAI,
    scanTimeLabel: "~25 sec read",
    storySummary,
    publisherExcerpt,
    keyFacts,
    whyItMatters,
    builderMove,
    watchSignals,
    entities: cleanEntities(story, hasAI),
    impactScore: e ? e.impactScore : null,
    sentiment: e ? e.sentiment : null,
    confidence: e ? e.confidence : null,
    generatedAt: e ? e.generatedAt : null,
  };
}
