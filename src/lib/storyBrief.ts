import { primaryCategory } from "./categories";
import { decodeEntities, isRealAssessment } from "./rights";
import { SOURCES } from "./types";
import type { NewsCategory, ReportEvent } from "./types";

/**
 * Single source of truth for fast (~25-second) full-story comprehension +
 * high-leverage founder/engineer insights across /story/[id] (6D Causal Flow &
 * 6F Paper Dossier), /report, /trends, /feed.xml, and story cards.
 *
 * Design guarantees:
 *  - Zero classifier stub leakage ("ai signal(s) detected...", "becomes a commodity...")
 *  - Zero summary-vs-excerpt duplication
 *  - Non-duplicating causal Risk (02A) vs Builder Opportunity (02B) branches
 *  - Honest labeling (`hasAI`: AI editorial synthesis vs deterministic desk framework)
 */

export interface StoryMetricCallout {
  value: string;
  label: string;
}

export interface StoryDissection {
  lens: string;
  frictionPoint: string;
  affectedGroup: string;
  riskOrSafetyVector: string;
  bestIdeaWedge: string;
}

export interface DistilledStoryBrief {
  hasAI: boolean;
  scanTimeLabel: string;
  /** Clearest factual account of what happened. */
  storySummary: string;
  /** Included ONLY when it adds non-duplicate text beyond `storySummary`. */
  publisherExcerpt: string | null;
  /** 2-5 concise, non-redundant factual points. */
  keyFacts: string[];
  /** Explicit list of sources, figures, corroborations & signals examined. */
  whatWeLookedAt: string[];
  /** Dedicated thesis on why this shift could succeed, stall, or move the needle. */
  whyItCouldSucceed: string;
  /** 3 crisp top-level telemetry callouts for 6D Node 01. */
  headlineMetrics: StoryMetricCallout[];
  /** Sharp 90-day strategic takeaway for founders/engineers. */
  whyItMatters: string;
  /** 6D Node 02A — 90-day risk & exposure branch (never duplicates opportunitySummary). */
  riskHeadline: string;
  riskSummary: string;
  riskLevel: "HIGH" | "ELEVATED" | "WATCH";
  /** 6D Node 02B — Builder upside & opportunity branch (never duplicates riskSummary). */
  opportunityHeadline: string;
  opportunitySummary: string;
  opportunityTag: "BUILD WEDGE" | "COST / SPEED" | "HARDEN STACK" | "EARLY SIGNAL";
  /** Concrete 1-line action builders/operators can take now. */
  builderMove: string;
  /** Numbered 3-step tactical execution checklist for Node 03. */
  actionChecklist: string[];
  /** 2-3 verifiable follow-up milestones or falsifiers. */
  watchSignals: string[];
  /** Named entities extracted by the engine (excluding placeholder "Industry participant"). */
  entities: string[];
  /** Explicit 4-part story-to-opportunity dissection anatomy. */
  dissection: StoryDissection;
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
  lens: string;
  affectedGroup: string;
  friction: string;
  why: string;
  riskHeadline: string;
  risk: string;
  opportunityHeadline: string;
  opportunity: string;
  opportunityTag: DistilledStoryBrief["opportunityTag"];
  move: string;
  watch: string[];
}

const ARCHETYPES: ArchetypeInsight[] = [
  {
    pattern: /\b(scam|fraud|deepfake|impersonat|identity theft|pig butchering|romance scam|elder fraud|extortion|sextortion|consumer safety|product recall|recall|choking hazard|cybercrime|data broker|stalkerware|wire fraud|smishing|vishing|account takeover|sim swap)\b/i,
    lens: "Fraud & User Safety Shield",
    affectedGroup: "Everyday consumers, families, SMB finance teams, trust-and-safety teams, and vulnerable households",
    friction: "Scammers, impersonators, and defective-product hazards move faster than manual consumer alerts, leaving households and SMBs exposed before warnings reach them.",
    why: "Active fraud campaigns, AI impersonation tactics, and consumer safety recalls cause immediate financial or physical harm—creating high-urgency demand for automated verification and early-warning protection.",
    riskHeadline: "Consumer Fraud, Impersonation & Safety Exposure",
    risk: "Unverified calls, spoofed invoices, hijacked accounts, or unflagged product recalls can drain funds or endanger users before official advisories circulate broadly.",
    opportunityHeadline: "Consumer Safety & Anti-Fraud Shield Wedge",
    opportunity: "Simple verification tools—call/invoice authenticity checks, family scam alerts, and automated product-recall monitors—solve acute everyday pain with clear subscription willingness to pay.",
    opportunityTag: "HARDEN STACK",
    move: "Audit customer-facing trust surfaces, out-of-band payment verification, and automated recall or impersonation alert workflows this week.",
    watch: [
      "FTC/DOJ consumer advisories, CPSC recall lot numbers, and takedown enforcement notices",
      "Banks, telecom carriers, and platforms shipping updated anti-spoofing or refund protections",
    ],
  },
  {
    pattern: /\b(cve-\d{4}-\d+|zero[- ]day|ransomware|breach|exploit|vulnerabilit|rce|backdoor|supply[- ]chain|malware|phishing|leaked|auth bypass|credential|patch)\b/i,
    lens: "Cyber & Infrastructure Defense",
    affectedGroup: "AppSec engineers, CISOs, IT/OT security teams, and enterprise SaaS operators",
    friction: "The gap between public exploit disclosure and verified production mitigation leaves shared dependencies and identity gateways exposed.",
    why: "Active vulnerabilities and compromises change operational risk immediately: any shared dependency, identity provider, or exposed endpoint in your stack becomes a near-term attack surface.",
    riskHeadline: "Security & Blast-Radius Exposure",
    risk: "Unpatched transitive dependencies, leaked tokens, or exposed edge gateways can turn a disclosed flaw into active exploitation within 24–72 hours.",
    opportunityHeadline: "Defensive Automation & Trust Wedge",
    opportunity: "Teams that ship automated SBOM auditing, secret rotation, and zero-trust posture checks win immediate urgency with security-conscious enterprise buyers.",
    opportunityTag: "HARDEN STACK",
    move: "Audit lockfiles, cloud IAM roles, and vendor security advisories within 48 hours to confirm whether affected versions run in production.",
    watch: [
      "Vendor patch notes, CVE severity scoring, and confirmed in-the-wild exploitation indicators",
      "Downstream advisories from cloud providers, package registries, or CISA KEV additions",
    ],
  },
  {
    pattern: /\b(insur|reinsur|underwrit|actuar|catastrophe bond|cat bond|loss ratio|claim denial|deductible|premium hike|wildfire risk|flood insurance|parametric insurance|cyber insurance|health plan|malpractice|liability coverage)\b/i,
    lens: "Insurance & Risk Architecture",
    affectedGroup: "Specialty underwriters, MGAs, insurance brokers, commercial risk managers, and property/business policyholders",
    friction: "Legacy actuarial models and opaque policy exclusions lag behind fast-shifting weather, cyber, and liability loss patterns, triggering abrupt renewals and surprise claim denials.",
    why: "Insurance and reinsurance repricing is the real-world price tag of risk: when carriers tighten underwriting or pull out of a geography or coverage line, every downstream business and homeowner feels it at renewal.",
    riskHeadline: "Underwriting Tightening & Coverage Gap Risk",
    risk: "Sudden premium spikes, higher deductibles, or carrier exits can break project financing, stall real estate closings, or leave cyber and catastrophe losses uninsured.",
    opportunityHeadline: "Risk Telemetry, Claims & Parametric Wedge",
    opportunity: "Parcel-level hazard scoring, policy-exclusion parsers, and automated claims-evidence tools directly cut loss ratios for MGAs while saving brokers and policyholders thousands at renewal.",
    opportunityTag: "BUILD WEDGE",
    move: "Map which coverage exclusions, loss-ratio drivers, or parametric triggers shift in this announcement and benchmark your current policy or risk-scoring pipeline.",
    watch: [
      "State insurance commissioner rate filings, reinsurance treaty renewals, and cat-bond spreads",
      "Major carrier underwriting pullbacks, revised cyber-insurance security questionnaires, or MGA launches",
    ],
  },
  {
    pattern: /\b(religion|religious|interfaith|pilgrimage|hajj|ramadan|eid|vatican|pope|church|mosque|synagogue|temple|diwali|passover|easter|lent|christmas|congregation|clergy|faith community|sacred|denominat|theolog|worship|diocese)\b/i,
    lens: "Faith & Cultural Events",
    affectedGroup: "Faith communities, congregation administrators, religious nonprofits, pilgrimage travelers, and cultural event organizers",
    friction: "Major religious gatherings, seasonal observances, and community charities still rely on fragmented WhatsApp groups, outdated spreadsheets, and unverified travel/donation channels.",
    why: "Religious events, demographic shifts, and institutional faith milestones mobilize hundreds of millions of people worldwide—shaping travel surges, charitable giving, community governance, and cultural calendars.",
    riskHeadline: "Event Logistics, Trust & Misinformation Risk",
    risk: "Peak pilgrimage and holiday windows amplify crowd-coordination breakdowns, fraudulent travel or charity solicitations, and communication gaps across multilingual congregations.",
    opportunityHeadline: "Faith Community & Event Enablement Wedge",
    opportunity: "Respectful, verified software for congregation logistics, multilingual holiday/pilgrimage guides, transparent charitable giving, and interfaith civic coordination serves massive underserved communities.",
    opportunityTag: "BUILD WEDGE",
    move: "Identify the seasonal calendar, travel/logistics bottleneck, or community communication need revealed here and validate it directly with local organizers.",
    watch: [
      "Official institutional decrees, pilgrimage quota announcements, and global holiday attendance figures",
      "Demographic survey updates from Pew Research and regional civic/charitable coordination bodies",
    ],
  },
  {
    pattern: /\b((?:spiral|distant|early|dwarf|elliptical)\s+galaxy|galaxy cluster|galaxies|exoplanet|black hole|supernova|nebula|jwst|james webb|hubble|pulsar|quasar|dark matter|dark energy|asteroid|comet|solar flare|eclipse|meteor|cosmos|astronomy|astrophysic|telescope|mars rover|lunar|interstellar|fossil|archaeolog|species discovered)\b/i,
    lens: "Cosmos & Scientific Discovery",
    affectedGroup: "Amateur astronomers, STEM educators, planetariums, science creators, aerospace engineers, and open-data researchers",
    friction: "Breakthrough telescope datasets, sky-event windows, and discovery papers stay locked inside dense observatory archives and FITS tables instead of accessible interactive tools.",
    why: "Major astronomical and scientific discoveries spark massive global public curiosity while opening fresh public datasets, imaging techniques, and educational/creator storytelling waves.",
    riskHeadline: "Data Complexity & Hype-vs-Evidence Gap",
    risk: "Sensationalized headlines often blur preliminary observatory detections with peer-reviewed confirmation, while raw telescope datasets remain inaccessible to non-specialists.",
    opportunityHeadline: "Discovery Explorer, Sky-Event & Creator Wedge",
    opportunity: "Interactive sky-event trackers, open-catalog visualizers (JWST/NASA/ESA feeds), classroom explainers, and data-backed creator kits convert awe into durable education and media products.",
    opportunityTag: "EARLY SIGNAL",
    move: "Pull the primary observatory dataset, sky-visibility window, or paper abstract to build a visual explainer, interactive tracker, or educator kit while curiosity peaks.",
    watch: [
      "Follow-up peer-reviewed confirmation papers, raw archive data releases (MAST/NASA), and sky-event dates",
      "Downstream educational programs, planetarium visuals, and sensor/imaging hardware spinouts",
    ],
  },
  {
    pattern: /\b(llm|model|weights|inference|reasoning|benchmark|tokens|context window|multimodal|gpt|claude|gemini|llama|qwen|deepseek|mistral|agent|fine[- ]tun|diffusion|video model)\b/i,
    lens: "AI Economics & Tooling",
    affectedGroup: "VP Engineering, AI platform teams, FinOps leads, and vertical software founders",
    friction: "Rapid model drops reprice unit economics every quarter, stranding teams locked into expensive APIs or unmeasured prompt pipelines.",
    why: "Frontier and open-weights releases reset the quality-per-dollar curve, quickly turning paid API workflows into commodity features or newly viable local/edge capabilities.",
    riskHeadline: "Wrapper Commoditization & API Lock-In",
    risk: "Thin prompt wrappers and single-vendor inference pipelines risk rapid margin erosion as newer open-weights or cheaper frontier tiers absorb standalone features.",
    opportunityHeadline: "Cost/Latency Unlock & Vertical Agents",
    opportunity: "Lower inference cost and stronger tool-use open newly profitable local-first, high-volume, and domain-grounded workflows that were too expensive last quarter.",
    opportunityTag: "COST / SPEED",
    move: "Run a quick side-by-side eval on your real production prompts (latency, accuracy, and token cost) before locking into a single provider.",
    watch: [
      "Independent third-party benchmarks, real-world latency numbers, and API pricing tiers",
      "Model license terms and quantized open-weights support in vLLM, llama.cpp, or Ollama",
    ],
  },
  {
    pattern: /\b(open[- ]source|github|sdk|cli|framework|compiler|runtime|database|postgres|sqlite|kubernetes|docker|rust|typescript|python|library|release v?\d|self[- ]host)\b/i,
    lens: "Developer Infrastructure",
    affectedGroup: "Software engineers, DevOps/platform teams, and technical founders",
    friction: "Teams spend weeks maintaining brittle internal glue code or evaluating immature OSS dependencies with unclear upgrade paths.",
    why: "Developer infrastructure shifts compound fast: an ergonomic tool or faster runtime can erase weeks of glue code, while immature dependencies introduce long-term maintenance drag.",
    riskHeadline: "Dependency Churn & Maintenance Drag",
    risk: "Adopting fast-moving OSS tooling before API stability or clear license governance risks breaking upgrades and mid-sprint migration overhead.",
    opportunityHeadline: "Shipping Velocity & Infra Consolidation",
    opportunity: "Replacing brittle homegrown glue with proven developer primitives cuts CI latency, shrinks bundle complexity, and frees engineering cycles for core differentiation.",
    opportunityTag: "COST / SPEED",
    move: "Inspect the repository license, commit cadence, and migration path on a small non-critical slice before standardizing across the team.",
    watch: [
      "Changelog stability, issue triage responsiveness, and production adoption reports",
      "License or governance changes and native platform absorption by hyperscalers",
    ],
  },
  {
    pattern: /\b(raises|funding|series [a-e]|seed round|valuation|acquir|acquisition|merger|ipo|billion|million|launches|launched|startup|unicorn)\b/i,
    lens: "Capital & Market Wedge",
    affectedGroup: "Founders, product leaders, enterprise buyers, and category challengers",
    friction: "Heavily funded incumbents push upmarket into complex enterprise deals, leaving mid-market buyers underserved and overpaying.",
    why: "Fresh capital and M&A show where enterprise buyers are actively signing checks—and where incumbents leave high-margin workflow wedges open for focused challengers.",
    riskHeadline: "Competitive Crowding & Pricing Pressure",
    risk: "Well-capitalized entrants and incumbent roll-ups quickly raise customer acquisition costs and bundle adjacent point solutions into existing contracts.",
    opportunityHeadline: "Validated Budget & Unbundled Wedge",
    opportunity: "Confirmed enterprise spend in this segment opens immediate room for lighter, faster self-serve alternatives or picks-and-shovels integrations incumbents neglect.",
    opportunityTag: "BUILD WEDGE",
    move: "Map the buyer persona and pricing gap around this category to spot unbundled integrations or complementary tooling opportunities.",
    watch: [
      "Customer case studies, pricing pages, and hiring velocity across engineering and GTM",
      "Competitive responses or bundling moves from incumbent platforms in the same segment",
    ],
  },
  {
    pattern: /\b(sec|ftc|doj|antitrust|regulat|export control|tariff|lawsuit|court|ban|legislation|eu ai act|gdpr|compliance|fda|fcc|senate|congress|policy|pricing|mfn|election|white house|executive order|parliament|sanctions?|ceasefire|geopolit|central bank|interest rate|diplomat|trade war|treaty)\b/i,
    lens: "Policy & Regulatory Shift",
    affectedGroup: "Compliance leads, supply-chain directors, general counsel, and regulated B2B operators",
    friction: "Fast-changing rules, tariffs, and enforcement orders arrive as dense legal prose without clear SKU-level or workflow-level operational checklists.",
    why: "Policy, geopolitical, and enforcement shifts redraw distribution, trade, and compliance boundaries within 1–2 quarters, penalizing brittle assumptions while rewarding compliant-by-default operators.",
    riskHeadline: "Policy, Trade & Compliance Exposure",
    risk: "New rules, tariffs, sanctions, or enforcement mandates can invalidate legacy pricing clauses, cross-border supply chains, or distribution agreements faster than legal and ops teams adapt.",
    opportunityHeadline: "Compliant-By-Default Product Wedge",
    opportunity: "Every regulatory or macro policy shift creates urgent demand for transparent auditing, regionalized infrastructure, and compliant workflow automation buyers will pay a premium for.",
    opportunityTag: "BUILD WEDGE",
    move: "Check effective dates, jurisdictional thresholds, and contract or data-residency requirements that touch your customer base.",
    watch: [
      "Published statutory text, executive timelines, agency guidance, and formal appeal filings",
      "How major cloud, payments, and enterprise vendors update their standard terms or default controls",
    ],
  },
  {
    pattern: /\b(chip|gpu|npu|tpu|silicon|semiconductor|tsmc|nvidia|amd|intel|robot|humanoid|drone|battery|solar|nuclear|grid|data center|power|energy|satellite|rocket|orbit|launch vehicle)\b/i,
    lens: "Hardware, Energy & Compute",
    affectedGroup: "Infrastructure developers, hardware ops leads, and energy/compute site-selection teams",
    friction: "Physical bottlenecks in silicon supply, grid interconnection queues, and power envelopes cap growth well before software hits limits.",
    why: "Hardware, compute, and energy constraints set the real physical ceiling on software margins—changes in unit cost, power envelope, or supply lead times cascade straight into cloud pricing.",
    riskHeadline: "Supply-Chain & Compute Cost Bottlenecks",
    risk: "Concentrated silicon supply, power-grid queues, and long hardware lead times can trigger sudden cloud capacity limits or steep unit-cost jumps.",
    opportunityHeadline: "Efficiency Software & Edge Enablement",
    opportunity: "Hardware efficiency gains and localized capacity open profitable niches in workload optimization, telemetry, and edge-native software that bypasses peak cloud bills.",
    opportunityTag: "COST / SPEED",
    move: "Factor compute capacity, BOM trends, and vendor supply concentration into your 12-month infrastructure and unit-economics plan.",
    watch: [
      "Volume shipment dates, independent power/performance measurements, and cloud availability",
      "Capex commitments, permitting milestones, or multi-year supply agreements",
    ],
  },
  {
    pattern: /\b(supply chain|freight|port congestion|shipping lane|warehouse|logistics|manufactur|factory|reshoring|retail|store closure|shrinkage|inventory|hospital|health system|ehr|clinic|mortgage|housing|real estate|homebuilder|foreclosure|commercial property|construction)\b/i,
    lens: "Physical Industry Ops",
    affectedGroup: "Supply-chain directors, plant & retail ops managers, hospital/clinic administrators, and housing/property operators",
    friction: "Physical-world operations across freight, factories, retail stores, clinics, and real estate still bleed margin to spreadsheet handoffs, stale lead times, and manual compliance.",
    why: "Real-world industry bottlenecks in freight, manufacturing, retail, healthcare delivery, and housing affect multi-trillion-dollar budgets where even a 2% efficiency gain pays back software immediately.",
    riskHeadline: "Margin Compression & Physical Bottleneck Risk",
    risk: "Port disruptions, factory downtime, retail shrinkage, staffing shortages, or mortgage rate swings squeeze thin operating margins far faster than quarterly ERP cycles adapt.",
    opportunityHeadline: "Vertical Industry Workflow Automation Wedge",
    opportunity: "Focused vertical software—automated supplier/freight exception alerts, clinic intake triage, inventory shrinkage tracking, or property underwriting copilots—wins sticky, low-churn B2B contracts.",
    opportunityTag: "BUILD WEDGE",
    move: "Pinpoint the exact manual spreadsheet or handoff bottleneck exposed in this industry report and interview 5 frontline operators about its weekly dollar cost.",
    watch: [
      "Freight rate indices, ISM manufacturing/inventory readings, hospital staffing metrics, and housing starts",
      "ERP and incumbent vendor pricing or consolidation moves across this physical vertical",
    ],
  },
  {
    pattern: /\b(clinical trial|biotech|fda|drug|therap|gene|crispr|protein|paper|arxiv|study|researchers|breakthrough|quantum|qubit|fusion|pharma|licensing)\b/i,
    lens: "Frontier Science & Clinical",
    affectedGroup: "Biotech BD leads, R&D teams, clinical ops managers, and applied-science founders",
    friction: "Translating dense preprints, clinical protocol revisions, and lab breakthroughs into commercial workflows takes quarters of manual literature and docket tracking.",
    why: "Early scientific and clinical milestones rarely ship next week, but they signal which datasets, simulation pipelines, and specialized workflows will command budgets over the next 12–24 months.",
    riskHeadline: "Replication & Commercialization Lag",
    risk: "Over-indexing on unverified preprints or shifting clinical/licensing terms can stall roadmaps when regulatory review or real-world replication falls short.",
    opportunityHeadline: "Data Pipelines & Applied Tooling",
    opportunity: "Translating newly published datasets, evaluation methods, or contract-analysis workflows into vertical software builds defensible moats ahead of mainstream adoption.",
    opportunityTag: "EARLY SIGNAL",
    move: "Separate reproducible methods and public datasets you can leverage today from speculative claims still awaiting peer review or regulatory sign-off.",
    watch: [
      "Code/dataset release, independent replication, or regulatory milestone progression",
      "Spinout formation or commercial licensing partnerships moving the work out of the lab",
    ],
  },
  {
    pattern: /\b(outage|downtime|postmortem|incident|degraded|offline|failure|corrupt|memory leak|latency spike)\b/i,
    lens: "Reliability & Resilience",
    affectedGroup: "SREs, platform engineers, CTOs, and uptime-sensitive SaaS teams",
    friction: "Hidden upstream DNS, auth, or control-plane single points of failure knock out downstream products simultaneously when failover paths go untested.",
    why: "Major production outages expose hidden single points of failure shared across modern cloud stacks—and create immediate urgency for failover and observability improvements.",
    riskHeadline: "Single-Point-Of-Failure Blast Radius",
    risk: "Shared upstream DNS, auth, or control-plane dependencies can take down customer-facing apps simultaneously if graceful degradation is untested.",
    opportunityHeadline: "Resilience & Multi-Region Architecture",
    opportunity: "Hardening failover paths, local caching, and clear status transparency turns industry outages into trust-building moments and enterprise retention wins.",
    opportunityTag: "HARDEN STACK",
    move: "Review whether your critical path shares this upstream dependency and verify degraded-mode fallbacks and alerting thresholds.",
    watch: [
      "The formal engineering postmortem detailing root cause and blast radius",
      "Published SLA remedies and architectural isolation changes from the provider",
    ],
  },
  {
    pattern: /\b(price hike|quota|rate limit|api change|deprecat|sunset|paywall|subscription|monetiz|terms of service|app store)\b/i,
    lens: "Platform Economics & Portability",
    affectedGroup: "App builders, SaaS founders, creators, and platform-dependent SMBs",
    friction: "Unilateral API rate-limit cuts, fee hikes, or terms changes trap dependent teams who lack an abstraction layer or migration path.",
    why: "Upstream pricing and API policy shifts directly compress gross margins and can break core distribution loops overnight if you lack an abstraction layer.",
    riskHeadline: "Platform Dependency & Margin Squeeze",
    risk: "Unilateral quota cuts, fee increases, or API deprecations can wipe out thin SaaS margins or break acquisition channels with minimal notice.",
    opportunityHeadline: "Migration Tooling & Owned Distribution",
    opportunity: "Displaced users actively search for predictable-pricing alternatives and clean data-portability tools whenever a major platform tightens terms.",
    opportunityTag: "BUILD WEDGE",
    move: "Stress-test your unit economics under the new terms and keep an exit path or multi-provider fallback for critical APIs.",
    watch: [
      "Effective billing cutover dates, grandfathering rules, and developer migration guides",
      "Open-source or competing vendor alternatives gaining traction from displaced users",
    ],
  },
  {
    pattern: /\b(layoff|cuts jobs|restructur|hiring|workforce|enterprise|earnings|revenue|guidance|margin)\b/i,
    lens: "Workforce & Budget Reallocation",
    affectedGroup: "Operators, hiring managers, B2B sales leaders, and career-transitioning professionals",
    friction: "Tighter budgets lengthen procurement and displace skilled teams, rewarding tools with hard immediate ROI and clear reskilling pathways.",
    why: "Headcount and earnings shifts signal where enterprise IT budgets are tightening or reallocating—affecting both sales cycle length and senior engineering hiring availability.",
    riskHeadline: "Longer Procurement & Budget Scrutiny",
    risk: "Tighter enterprise spending extends deal cycles and puts discretionary tools without measurable ROI first on the renewal chopping block.",
    opportunityHeadline: "ROI-First Automation & Senior Talent",
    opportunity: "Lean products that replace expensive seat-based legacy tools close faster during budget resets—and senior engineering talent becomes more reachable.",
    opportunityTag: "BUILD WEDGE",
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
  "Fraud & User Safety": "FTC/DOJ scam alerts, CPSC recall lot numbers, and platform trust-and-safety updates",
  "Insurance & Industries": "Carrier rate filings, reinsurance renewals, freight indices, or vertical operational KPIs",
  "Religion & Culture": "Official institutional statements, pilgrimage/event attendance data, and demographic surveys",
  "Cosmos & Discoveries": "Observatory raw data releases, peer-reviewed follow-up studies, and sky-event timelines",
  "Biotech & Health": "Clinical trial filings, peer-reviewed data, or regulator actions",
  "Climate & Energy": "Deployment capacity, permitting decisions, or project financing updates",
  Space: "Launch manifests, licensing updates, or commercial contract awards",
  "Startups & Products": "Pricing details, customer traction, or follow-on corroboration",
  "Business & Finance": "Official filings, earnings disclosures, or peer market reaction",
  "Stocks & Markets": "Earnings revisions, central-bank yield reactions, and institutional flow data",
  "Commodities & Trade": "Spot price spreads, inventory reports, and shipping-corridor bottlenecks",
  "Web3 & Crypto": "On-chain usage metrics, security audits, or regulatory filings",
  "Data & Analytics": "Primary survey methodology, longitudinal cohort updates, and open dataset downloads",
  "Jobs & Careers": "BLS payroll revisions, hiring velocity benchmarks, and skill-demand shifts",
  "Business Opportunities": "SBA grant/contract awards, franchise economics, and local SMB demand signals",
  "Demographics & Migration": "Census cohort releases, immigration visa quotas, and regional labor balances",
  "Motivation & Mindset": "Empirical behavioral studies, habit-retention evidence, and practitioner playbooks",
  Politics: "Roll-call votes, agency rulemaking text, executive orders, or court injunctions",
  International: "Official ministry communiques, trade-corridor shifts, or sovereign policy responses",
  Research: "Published paper artifacts, open benchmarks, or independent replication",
};

function storySubjectAnchor(story: ReportEvent, entities: readonly string[]): string {
  const leadEntity = entities.find(
    (e) => e.length >= 2 && e.length <= 42 && !/^(here|how|why|what|intelligence|new|breaking|report)$/i.test(e),
  );
  if (leadEntity) return leadEntity;
  const cleaned = story.title
    .replace(/\s*[?!.]+\s*$/u, "")
    .replace(
      /^(here'?s|how|why|what|when|where|who|is|are|was|were|does|do|did|can|could|will|would|should|breaking|exclusive|watch|opinion)\b[:\s]+/i,
      "",
    )
    .replace(/^(the|a|an)\s+/i, "")
    .trim();
  const words = cleaned.split(/\s+/).slice(0, 6).join(" ").replace(/[,;:\u2014-]+$/, "");
  return words.length >= 3 ? words : story.title.slice(0, 48).trim();
}

function buildWhatWeLookedAt(
  story: ReportEvent,
  sourceLabel: string,
  primaryDesk: NewsCategory,
  entities: readonly string[],
  hasAI: boolean,
): string[] {
  const aiItems = story.enrichment?.whatWeLookedAt;
  if (hasAI && Array.isArray(aiItems) && aiItems.length > 0) {
    const cleaned = dedupeStrings(aiItems).slice(0, 4);
    if (cleaned.length >= 2) return cleaned;
  }

  const out: string[] = [];
  const basisNote =
    story.contentBasis === "rss-excerpt"
      ? "headline plus publisher feed excerpt"
      : story.contentBasis === "api-metadata"
        ? "structured API metadata and release fields"
        : "headline and live source telemetry";
  out.push(`Primary dispatch reviewed from ${sourceLabel} on the ${primaryDesk} desk (${basisNote}).`);

  const combined = `${story.title} ${story.excerpt ?? ""} ${story.enrichment?.summary ?? ""}`;
  const figures = combined.match(FIGURE_RE);
  if (figures && figures.length > 0) {
    const uniq = [...new Set(figures.map((f) => f.trim()))].slice(0, 4);
    out.push(`Concrete numbers & identifiers extracted: ${uniq.join(", ")}.`);
  }

  if (story.alsoOn && story.alsoOn.length > 0) {
    const outlets = story.alsoOn.map((id) => SOURCES[id]?.label ?? id);
    out.push(
      `Cross-source corroboration verified across ${1 + outlets.length} independent outlets (${sourceLabel}, ${outlets.join(", ")}).`,
    );
  } else if (story.socialPulse && story.socialPulse.reactions.length > 0) {
    out.push(
      `Practitioner discussion pulse inspected on ${story.socialPulse.platform} (${story.socialPulse.commentCount ?? story.socialPulse.reactions.length} reactions/comments).`,
    );
  } else if (story.score != null && story.score > 0) {
    out.push(
      `Live community velocity tracked at ▲ ${story.score.toLocaleString("en-US")} points on ${sourceLabel}.`,
    );
  }

  if (entities.length > 0) {
    out.push(`Key actors, platforms, or jurisdictions mapped: ${entities.slice(0, 5).join(", ")}.`);
  } else if (story.topics.length > 0) {
    out.push(`Signal taxonomy & adjacent domains mapped: ${story.topics.slice(0, 3).join(", ")}.`);
  }

  return dedupeStrings(out).slice(0, 4);
}

function buildWhyItCouldSucceed(
  story: ReportEvent,
  subject: string,
  primaryDesk: NewsCategory,
  whyItMatters: string,
  opportunitySummary: string,
  hasAI: boolean,
): string {
  const aiThesis = story.enrichment?.whyItCouldSucceedOrMatter?.trim();
  if (hasAI && aiThesis && aiThesis.length >= 40) return aiThesis;

  const outlets = 1 + (story.alsoOn?.length ?? 0);
  const figure = extractPrimaryFigure(`${story.title} ${story.excerpt ?? ""} ${story.enrichment?.summary ?? ""}`);
  const evidenceClause =
    outlets > 1
      ? `${outlets}-outlet corroboration`
      : story.score != null && story.score >= 50
        ? `strong community traction (▲ ${story.score.toLocaleString("en-US")})`
        : figure
          ? `concrete figures (${figure})`
          : `primary ${primaryDesk} desk reporting`;

  const lead = `Why ${subject} moves the needle: ${evidenceClause} signals real momentum rather than noise.`;
  const body =
    textOverlapRatio(whyItMatters, opportunitySummary) < 0.6
      ? `${lead} ${whyItMatters} Execution upside hinges on whether teams capture the wedge quickly: ${opportunitySummary}`
      : `${lead} ${whyItMatters}`;
  return body.slice(0, 620);
}

function buildActionChecklist(
  story: ReportEvent,
  subject: string,
  sourceLabel: string,
  primaryDesk: NewsCategory,
  builderMove: string,
  watchSignals: readonly string[],
  hasAI: boolean,
): string[] {
  const aiChecklist = story.enrichment?.actionChecklist;
  if (hasAI && Array.isArray(aiChecklist) && aiChecklist.length >= 2) {
    const cleaned = dedupeStrings(aiChecklist).slice(0, 3);
    if (cleaned.length >= 2) return cleaned;
  }

  const firstWatch =
    watchSignals[0] ?? `Confirm follow-up primary specs or official filings via ${sourceLabel} over the next 7 days.`;
  return dedupeStrings([
    builderMove,
    `Audit exposure & opportunity around ${subject}: map which ${primaryDesk} workflows, dependencies, or customer budgets are affected over the next 90 days.`,
    `Set a concrete verification trigger: ${firstWatch}`,
  ]).slice(0, 3);
}

const FIGURE_RE =
  /(?:CVE-\d{4}-\d+|\$\d+(?:\.\d+)?\s?(?:[BMK]|billion|million|thousand)?|\b\d+(?:\.\d+)?%|\bv\d+\.\d+(?:\.\d+)?|\b\d+(?:\.\d+)?\s?(?:B|M|K|GB|TB|ms|fps|GW|MW)\b)/gi;

function extractPrimaryFigure(text: string): string | null {
  const matches = text.match(FIGURE_RE);
  if (!matches || matches.length === 0) return null;
  const first = matches[0].trim();
  return first
    .replace(/\s+billion/i, "B")
    .replace(/\s+million/i, "M")
    .replace(/\s+thousand/i, "K");
}

function extractConcreteSignals(story: ReportEvent, sourceLabel: string, primaryDesk: NewsCategory): string[] {
  const facts: string[] = [];
  const combined = `${story.title} ${story.excerpt ?? ""}`;

  const figures = combined.match(FIGURE_RE);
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
    lens: `${desk} Signal`,
    affectedGroup: `${desk} operators, founders, and affected practitioners`,
    friction: `Frontline teams on the ${desk} desk still rely on slow manual checks to react when distribution defaults or buyer expectations shift.`,
    why: `Signals on the ${desk} desk often surface early shifts in tooling, distribution, or buyer behavior before they appear in lagging industry reports.`,
    riskHeadline: "Strategic & Positioning Exposure",
    risk: `Waiting for lagging industry reports on the ${desk} desk risks reacting late after distribution defaults or buyer expectations have already reset.`,
    opportunityHeadline: "Early-Mover Product Signal",
    opportunity: `Validating the concrete customer workflow behind this ${desk} shift early gives lean teams a clean head start before incumbents mobilize.`,
    opportunityTag: "EARLY SIGNAL",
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

function buildHeadlineMetrics(
  story: ReportEvent,
  sourceLabel: string,
  impactScore: number | null,
  keyFacts: string[],
  storySummary: string,
): StoryMetricCallout[] {
  const metrics: StoryMetricCallout[] = [];
  const figure = extractPrimaryFigure(`${story.title} ${storySummary} ${story.excerpt ?? ""}`);
  if (figure) {
    metrics.push({ value: figure, label: "Key Figure" });
  } else if (impactScore != null) {
    metrics.push({ value: `${impactScore}/100`, label: "Impact Score" });
  } else {
    metrics.push({ value: "~25s", label: "Brief Read" });
  }

  const totalDesks = 1 + (story.alsoOn?.length ?? 0);
  metrics.push({
    value: totalDesks > 1 ? `${totalDesks} Desks` : "1 Desk",
    label: totalDesks > 1 ? "Corroborated" : sourceLabel,
  });

  if (impactScore != null && metrics[0].label !== "Impact Score") {
    metrics.push({ value: `${impactScore}/100`, label: "Impact Score" });
  } else if (story.score != null && story.score >= 10) {
    metrics.push({ value: `▲ ${story.score.toLocaleString("en-US")}`, label: "Community Signal" });
  } else {
    metrics.push({ value: `${Math.max(keyFacts.length, 1)} Facts`, label: "Verified Points" });
  }

  return metrics.slice(0, 3);
}

/**
 * Distill any archived story into a concise, conflict-free Story + Insights
 * brief suitable for 25-second scanning across 6D Causal Flow, 6F Paper
 * Dossier, /report, /trends, /feed.xml, and story cards.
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

  const publisherExcerpt =
    hasAI && decodedExcerpt && textOverlapRatio(storySummary, decodedExcerpt) < 0.65
      ? decodedExcerpt
      : null;

  const keyFacts =
    e && e.keyPoints.length > 0
      ? dedupeStrings(e.keyPoints, storySummary).slice(0, 5)
      : extractConcreteSignals(story, sourceLabel, primaryDesk);

  const entities = cleanEntities(story, hasAI);
  const subject = storySubjectAnchor(story, entities);
  const primaryFigure = extractPrimaryFigure(`${story.title} ${story.excerpt ?? ""}`);
  const subjectWithFigure = primaryFigure && !subject.includes(primaryFigure)
    ? `${subject} (${primaryFigure})`
    : subject;

  const anchorSentence = (prefix: string, body: string): string => {
    const trimmed = body.trim();
    if (!trimmed) return "";
    if (trimmed.toLowerCase().includes(subject.toLowerCase())) return trimmed;
    return `${prefix} ${subjectWithFigure}: ${trimmed}`;
  };

  const whyItMatters =
    e && e.significance.trim().length > 0
      ? e.significance.trim()
      : anchorSentence("Signal around", arch.why);

  const builderMove =
    e && e.builderMove && e.builderMove.trim().length > 0
      ? e.builderMove.trim()
      : anchorSentence("Action on", arch.move);

  const rawWatch =
    e && e.whatToWatch.length > 0 ? e.whatToWatch : arch.watch;
  const watchSignals = dedupeStrings(rawWatch).slice(0, 3);

  const impactScore = e ? e.impactScore : null;
  const sentiment = e ? e.sentiment : null;

  // Build non-duplicating 02A (Risk) vs 02B (Opportunity) branches:
  // Use dedicated AI fields when present; for v4 assessments without them,
  // place `significance` into the branch matching its tone/keywords and pair
  // the opposite branch with a story-anchored domain framework so 02A and 02B
  // stay distinct and never repeat identical canned boilerplate across stories.
  const aiSig = e?.significance?.trim() || "";
  const sigSoundsRisk =
    sentiment === "negative" ||
    /\b(risk|vulnerab|breach|threat|lawsuit|fine|ban|outage|exposure|scrutin|restrict|cost|delay|decline|bankrupt)\b/i.test(
      aiSig,
    );

  const tailoredRisk = anchorSentence("Exposure around", arch.risk);
  const tailoredOpp = anchorSentence("Upside around", arch.opportunity);

  let riskSummary = e?.riskAngle?.trim() || "";
  let opportunitySummary = e?.opportunityAngle?.trim() || "";

  if (!riskSummary && !opportunitySummary) {
    if (aiSig) {
      if (sigSoundsRisk) {
        riskSummary = aiSig;
        opportunitySummary = tailoredOpp;
      } else {
        riskSummary = tailoredRisk;
        opportunitySummary = aiSig;
      }
    } else {
      riskSummary = tailoredRisk;
      opportunitySummary = tailoredOpp;
    }
  } else {
    if (!riskSummary) riskSummary = tailoredRisk;
    if (!opportunitySummary) opportunitySummary = tailoredOpp;
  }

  // Final anti-duplication guard so 02A and 02B never echo each other.
  if (textOverlapRatio(riskSummary, opportunitySummary) >= 0.55) {
    opportunitySummary = tailoredOpp;
    if (textOverlapRatio(riskSummary, opportunitySummary) >= 0.55) {
      riskSummary = tailoredRisk;
    }
  }

  const riskLevel: DistilledStoryBrief["riskLevel"] =
    (impactScore != null && impactScore >= 75 && sigSoundsRisk) ||
    (impactScore != null && impactScore >= 85)
      ? "HIGH"
      : (impactScore != null && impactScore >= 60) || sigSoundsRisk
        ? "ELEVATED"
        : "WATCH";

  const whatWeLookedAt = buildWhatWeLookedAt(story, sourceLabel, primaryDesk, entities, hasAI);
  const whyItCouldSucceed = buildWhyItCouldSucceed(
    story,
    subjectWithFigure,
    primaryDesk,
    whyItMatters,
    opportunitySummary,
    hasAI,
  );
  const actionChecklist = buildActionChecklist(
    story,
    subjectWithFigure,
    sourceLabel,
    primaryDesk,
    builderMove,
    watchSignals,
    hasAI,
  );

  const entityContext = entities.length > 0 ? ` (${entities.slice(0, 3).join(", ")})` : "";
  const dissection: StoryDissection = {
    lens: arch.lens,
    frictionPoint: anchorSentence("Friction around", arch.friction),
    affectedGroup: `${arch.affectedGroup}${entityContext}`,
    riskOrSafetyVector: riskSummary,
    bestIdeaWedge: opportunitySummary,
  };

  return {
    hasAI,
    scanTimeLabel: hasAI ? "~45 sec dossier" : "~30 sec brief",
    storySummary,
    publisherExcerpt,
    keyFacts,
    whatWeLookedAt,
    whyItCouldSucceed,
    headlineMetrics: buildHeadlineMetrics(story, sourceLabel, impactScore, keyFacts, storySummary),
    whyItMatters,
    riskHeadline: arch.riskHeadline,
    riskSummary,
    riskLevel,
    opportunityHeadline: arch.opportunityHeadline,
    opportunitySummary,
    opportunityTag: arch.opportunityTag,
    builderMove,
    actionChecklist,
    watchSignals,
    entities,
    dissection,
    impactScore,
    sentiment,
    confidence: e ? e.confidence : null,
    generatedAt: e ? e.generatedAt : null,
  };
}
