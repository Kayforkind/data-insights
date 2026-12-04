import { primaryCategory } from "./categories";
import { distillStoryBrief } from "./storyBrief";
import type { GeneratedIdea, NewsCategory, ReportEvent } from "./types";

/** Stable, filesystem-safe idea id: inspiration story + idea title. */
export function ideaIdFor(storyId: string, title: string): string {
  const key = `${storyId}::${title.toLowerCase().replace(/\s+/g, " ").trim()}`;
  let h = 5381;
  for (let i = 0; i < key.length; i++) {
    h = ((h << 5) + h + key.charCodeAt(i)) | 0;
  }
  return `idea-${Math.abs(h).toString(36).padStart(8, "0")}`;
}

/**
 * Founder-grade quality gate, fallback synthesis, and conviction ranking for
 * the /ideas venture board.
 *
 * Guarantees:
 * - Zero robotic `"Productize: <truncated headline>"` stubs or mid-word cuts.
 * - Zero watch-signals (e.g. "SEC filing of the $3B round...") mislabeled as an MVP.
 * - Every idea carries a paying buyer ICP (`audience`), a buildable 2-week MVP
 *   wedge (`approach`), a `whyNow` catalyst, and a falsifiable 7-day smoke test.
 * - Multi-model LLM venture briefs rank ahead of deterministic templates via
 *   `ideaConvictionScore`.
 */

interface VentureArchetype {
  pattern: RegExp;
  productLabel: string;
  format: string;
  buyerIcp: string;
  mvpWedge: string;
  incumbentGap: string;
  whySucceedThesis: string;
  firstExperiment: string;
  successMetric: string;
  weekOne: [string, string, string];
  costEstimate: string;
}

const ARCHETYPES: readonly VentureArchetype[] = [
  {
    pattern: /\b(scam|fraud|deepfake|impersonat|identity theft|pig butchering|romance scam|elder fraud|extortion|sextortion|consumer safety|product recall|recall|choking hazard|cybercrime|data broker|stalkerware|wire fraud|smishing|vishing|account takeover|sim swap)\b/i,
    productLabel: "Scam, Deepfake & Recall Protection Shield",
    format: "Consumer Safety App + Alert API",
    buyerIcp: "Families, SMB finance controllers, trust-and-safety teams, and consumer protection communities",
    mvpWedge:
      "Ship a lightweight SMS/email/invoice scam verifier paired with automated CPSC recall and FTC/DOJ impersonation alerts that warn households and SMBs before funds or safety are compromised.",
    incumbentGap:
      "Legacy credit-monitoring suites (LifeLock, Aura) charge $20–$30/mo for post-breach notifications after money is already gone, while FTC/CPSC alerts sit on unread government web pages.",
    whySucceedThesis:
      "AI voice cloning, wire-fraud spoofing, and urgent product recalls create acute emotional and financial urgency; a real-time prevention shield converts families and SMBs cleanly at $9–$49/mo.",
    firstExperiment:
      "Launch a free 1-click scam-message & product-recall lookup tool shared in consumer, parent, and SMB communities with an opt-in SMS/WhatsApp alert waitlist.",
    successMetric: "40+ scam/recall checks run and 15+ families or SMBs subscribing to live alerts within 7 days",
    weekOne: [
      "Connect live FTC scam advisories and CPSC product-recall feeds into a fast searchable checker",
      "Add an instant paste-to-verify rubric flagging spoofing, wire-fraud, and deepfake red flags",
      "Share with 20 parent/SMB groups and test $9/mo household vs $39/mo SMB alert pricing",
    ],
    costEstimate: "Weekend build · <$25 hosting",
  },
  {
    pattern: /\b(insur|reinsur|underwrit|actuar|catastrophe bond|cat bond|loss ratio|claim denial|deductible|premium hike|wildfire risk|flood insurance|parametric insurance|cyber insurance|health plan|malpractice|liability coverage)\b/i,
    productLabel: "Specialty Underwriting & Claims Risk Radar",
    format: "InsurTech Intelligence SaaS",
    buyerIcp: "Managing general agents (MGAs), specialty underwriters, insurance brokers, and commercial risk managers",
    mvpWedge:
      "Build a policy-exclusion diff and hazard-risk scorecard that ingests carrier rate filings, catastrophe triggers, and cyber/property loss alerts to flag renewal gaps 60 days ahead.",
    incumbentGap:
      "Legacy actuarial and policy-admin suites (Guidewire, Duck Creek) require multi-year IT integrations, while independent brokers still compare carrier exclusions and endorsements manually in PDFs.",
    whySucceedThesis:
      "Preventing one uncovered claim or winning one commercial renewal pays for an entire year of $199–$499/mo underwriting intelligence, driving fast broker and MGA adoption.",
    firstExperiment:
      "Offer a free policy-exclusion & renewal-risk teardown on 15 commercial brokers' toughest upcoming renewals.",
    successMetric: "12+ policy teardowns completed and 4+ agencies committing to a $199/mo beta within 10 days",
    weekOne: [
      "Build a structured exclusion-and-sublimit extractor for commercial property or cyber policies",
      "Pair carrier rate-filing and catastrophe alerts into a 1-page client renewal readiness brief",
      "Send sample renewal risk audits to 25 independent brokers and MGA principals",
    ],
    costEstimate: "3–4 days · <$40 hosting",
  },
  {
    pattern: /\b(religion|religious|interfaith|pilgrimage|hajj|ramadan|eid|vatican|pope|church|mosque|synagogue|temple|diwali|passover|easter|lent|christmas|congregation|clergy|faith community|sacred|denominat|theolog|worship|diocese)\b/i,
    productLabel: "Pilgrimage, Faith Calendar & Community Ops Platform",
    format: "Community SaaS + Mobile Companion",
    buyerIcp: "Congregation administrators, faith-based nonprofits, pilgrimage travel operators, and cultural event organizers",
    mvpWedge:
      "Launch a verified multilingual event, seasonal observance, and pilgrimage coordination hub with transparent donation tracking, travel checklists, and SMS/WhatsApp announcements.",
    incumbentGap:
      "Generic event apps (Eventbrite, Meetup) ignore lunar/liturgical calendars, multilingual family coordination, and verified charity compliance, leaving communities stuck in noisy chat threads.",
    whySucceedThesis:
      "Religious and cultural observances recur predictably every year with deeply loyal global communities; solving coordination and trust headaches builds durable word-of-mouth retention.",
    firstExperiment:
      "Ship a clean interactive seasonal observance & event hub for one upcoming major religious milestone and invite 15 local community coordinators to publish their schedules.",
    successMetric: "15+ community hubs published and 5+ organizers signing up for $49/mo pro coordination tools in 7 days",
    weekOne: [
      "Build a mobile-first bilingual schedule, RSVP, and verified-charity checklist template",
      "Add 1-click calendar sync and shareable announcement cards for congregation leaders",
      "Onboard 10 local faith/cultural organizers ahead of their next major community event",
    ],
    costEstimate: "Weekend MVP · <$20 hosting",
  },
  {
    pattern: /\b((?:spiral|distant|early|dwarf|elliptical)\s+galaxy|galaxy cluster|galaxies|exoplanet|black hole|supernova|nebula|jwst|james webb|hubble|pulsar|quasar|dark matter|dark energy|asteroid|comet|solar flare|eclipse|meteor|cosmos|astronomy|astrophysic|telescope|mars rover|lunar|interstellar|fossil|archaeolog|species discovered)\b/i,
    productLabel: "Live Sky-Event & Cosmic Discovery Explorer",
    format: "Interactive Science App + Creator Data API",
    buyerIcp: "Amateur astronomers, STEM educators, planetariums, science creators, and space enthusiasts",
    mvpWedge:
      "Turn raw NASA/JWST/observatory discovery feeds and sky-visibility tables into an interactive map, plain-English classroom kit, and embeddable creator visual deck.",
    incumbentGap:
      "Raw astronomy archives (MAST, SIMBAD) require PhD tooling, while consumer stargazing apps rarely connect breaking JWST/exoplanet discoveries to live viewing windows or educator lesson packs.",
    whySucceedThesis:
      "Eclipses, comets, and major galaxy discoveries trigger massive organic search and creator traffic spikes; pairing free interactive views with $19–$49/mo educator/creator export packs monetizes immediately.",
    firstExperiment:
      "Publish an interactive sky-event & discovery tracker page for this week's headline cosmic finding with downloadable high-res visuals and classroom slides.",
    successMetric: "200+ interactive tracker visits and 20+ educators or science creators subscribing for weekly packs in 7 days",
    weekOne: [
      "Ingest open NASA/observatory metadata and visibility windows into a clean interactive visual card",
      "Package a 1-click educator slide deck and creator script/data pack around the discovery",
      "Distribute in astronomy, STEM teacher, and science-YouTuber communities to test pro tier demand",
    ],
    costEstimate: "2–3 days · <$25 hosting",
  },
  {
    pattern: /\b(quantum|pqc|cryptograph|encrypt|rsa|ecc|tls|ssl|cert|zero-trust)\b/i,
    productLabel: "PQC Readiness & Crypto Exposure Scanner",
    format: "CLI + DevSecOps SaaS",
    buyerIcp: "CISOs, platform security leads, and DevSecOps teams at regulated SaaS & fintech firms",
    mvpWedge:
      "Ship a zero-config GitHub Action + TLS endpoint scanner that inventories RSA/ECC certificates, JWT signers, and legacy libraries, outputting a prioritized NIST ML-KEM/ML-DSA migration checklist.",
    incumbentGap:
      "Enterprise PKI suites (Venafi, DigiCert) target Fortune 500 procurement with 6-figure contracts and multi-month rollouts, leaving mid-market engineering teams with spreadsheets and blind spots.",
    whySucceedThesis:
      "Hard federal and cloud PQC migration deadlines turn cryptographic inventory from a nice-to-have into a budgeted audit requirement, and a free developer CLI creates organic bottom-up pull into paid CI compliance.",
    firstExperiment:
      "Publish a free CLI audit tool on GitHub + HN that scans public endpoints and repos for quantum-vulnerable primitives, with a waitlist for automated compliance reports.",
    successMetric: "25+ security engineers run the CLI audit and 10+ request the CI/compliance dashboard within 7 days",
    weekOne: [
      "Build a single-binary scanner checking TLS cipher suites and package.json/go.mod crypto deps",
      "Run it on 30 open-source repos and publish a clear benchmark migration report",
      "Collect design-partner calls from 10 security engineers via the CLI report footer",
    ],
    costEstimate: "Weekend prototype · <$50 hosting",
  },
  {
    pattern: /\b(codesys|plc|scada|ics|cve|exploit|malware|pypi|supply chain|vulnerability|breach|rce|ransomware|hack|token|mcp server)\b/i,
    productLabel: "Exploit-Window Mitigation & Supply-Chain Guard",
    format: "Security CLI + CI Gate",
    buyerIcp: "AppSec engineers, DevOps leads, and IT/OT security teams managing third-party dependencies or runtime plugins",
    mvpWedge:
      "Build an automated mitigation verifier that inspects runtime configs, MCP/package manifests, and firewall rules to prove active exploit paths are blocked before vendor patches land.",
    incumbentGap:
      "Legacy vulnerability scanners (Qualys, Tenable, Snyk) drown AppSec teams in thousands of theoretical CVE alerts without verifying whether an actively exploited path is actually mitigated in runtime configs.",
    whySucceedThesis:
      "CISA KEV deadlines and active in-the-wild exploitation create immediate same-week urgency; shipping a zero-noise proof-of-mitigation check commands fast security-budget sign-off.",
    firstExperiment:
      "Release a focused rule-pack checking the newly disclosed exploit pattern and invite 15 security leads to run a 2-minute dry-run check.",
    successMetric: "15+ verified rule-pack installs and 5+ teams asking for continuous CI/CD monitoring",
    weekOne: [
      "Encode deterministic checks for the top exposed runtime/package signatures",
      "Ship a clean SARIF/JSON report output compatible with GitHub Security Alerts",
      "Interview 10 AppSec leads on their current patch-delay blind spots",
    ],
    costEstimate: "2–3 days · $0 infrastructure",
  },
  {
    pattern: /\b(agent|devin|llm|openai|anthropic|claude|cursor|model|inference|gpu|nvidia|token|valuation|ai)\b/i,
    productLabel: "AI Spend, Eval & Agent Guardrail Suite",
    format: "Developer SaaS + Proxy SDK",
    buyerIcp: "VP Engineering, AI platform teams, and FinOps leads running production coding or workflow agents",
    mvpWedge:
      "Wrap agent API calls in a lightweight drop-in proxy that tracks per-task token burn, flags runaway loops, and scores output regressions against golden fixtures before merge.",
    incumbentGap:
      "Model providers (OpenAI, Anthropic) only expose coarse account-level billing totals, while generic APM platforms (Datadog) lack prompt-regression evals and autonomous loop circuit-breakers.",
    whySucceedThesis:
      "Autonomous agent usage multiplies token spend unpredictably per PR or ticket; a 1-line proxy that cuts runaway loop burn by 25–40% pays for a $199/mo subscription in week one.",
    firstExperiment:
      "Put up a 1-page interactive cost-audit calculator + open-source proxy middleware and share it in founder/engineering communities.",
    successMetric: "20+ engineering teams connect a test workflow and 8+ commit to a $99–$299/mo beta",
    weekOne: [
      "Build a 1-line OpenAI/Anthropic-compatible local proxy logging per-task cost and latency",
      "Generate a shareable weekly waste report highlighting redundant retries and model over-provisioning",
      "Walk 10 engineering managers through their real token logs to validate pricing tiers",
    ],
    costEstimate: "Weekend build · <$30 cloud credits",
  },
  {
    pattern: /\b(fda|trial|clinical|biotech|pharma|medicaid|health|drug|therap|gene|protein|patient)\b/i,
    productLabel: "Clinical & Regulatory Signal Tracker",
    format: "Vertical B2B Intelligence SaaS",
    buyerIcp: "Biotech business-development leads, clinical operations managers, and healthcare compliance teams",
    mvpWedge:
      "Aggregate ClinicalTrials.gov revisions, FDA docket updates, and payer contract changes into structured weekly risk alerts tailored to specific therapeutic pipelines.",
    incumbentGap:
      "Legacy pharma databases (Evaluate, Cortellis) charge $30k+/yr enterprise seats with slow analyst lag, while small biotech BD teams still poll FDA/ClinicalTrials pages manually.",
    whySucceedThesis:
      "High-value biotech licensing and trial decisions hinge on spotting protocol or regulatory shifts days earlier; a narrow vertical alert feed easily clears $199–$499/mo with sticky retention.",
    firstExperiment:
      "Send a curated 1-page competitive trial & payer-change dossier to 25 biotech BD leads and track paid pilot replies.",
    successMetric: "8+ positive replies and 3+ paid pilot commitments ($199/mo) inside 10 days",
    weekOne: [
      "Scrape and normalize the 3 primary public regulatory/trial feeds for one narrow therapeutic area",
      "Generate clean diff briefs showing protocol amendments and comparator delays",
      "Email 25 targeted BD directors with a free sample brief on their exact therapeutic indication",
    ],
    costEstimate: "3–5 days · <$50 data/hosting",
  },
  {
    pattern: /\b(bitcoin|crypto|stablecoin|defi|wallet|custody|ethereum|solana|coinbase|exchange|blockchain)\b/i,
    productLabel: "Treasury & Protocol Risk Sentinel",
    format: "Monitoring API + Alert Dashboard",
    buyerIcp: "Crypto treasury operators, fintech compliance officers, and institutional custody teams",
    mvpWedge:
      "Monitor on-chain whale movements, cryptographic advisory triggers, and exchange liquidity depth to emit automated circuit-breaker alerts to Slack/PagerDuty before drawdowns compound.",
    incumbentGap:
      "Block explorers and generic analytics dashboards (Dune, Nansen) require manual SQL monitoring and miss off-chain regulatory or custody advisories that move institutional liquidity first.",
    whySucceedThesis:
      "Avoiding a single liquidity or protocol incident saves multiples of annual SaaS spend, making automated Slack/PagerDuty risk triggers an easy compliance and treasury expense.",
    firstExperiment:
      "Offer a free real-time Slack alert bot tracking dormant-wallet moves and protocol security advisories for 15 treasury managers.",
    successMetric: "12+ active Slack workspaces installed and 4+ teams willing to pay $149/mo for custom thresholds",
    weekOne: [
      "Connect public mempool/chain webhooks with automated anomaly thresholds",
      "Bundle regulatory/security advisories directly alongside wallet-flow alerts",
      "Onboard 10 treasury or DeFi risk leads for a 7-day live alert trial",
    ],
    costEstimate: "Weekend MVP · <$40 RPC credits",
  },
  {
    pattern: /\b(grid|energy|power|solar|battery|data center|climate|carbon|ev|nuclear|fusion|space|satellite|robot)\b/i,
    productLabel: "Site-Power & Hardware Supply-Chain Radar",
    format: "Vertical Workflow SaaS",
    buyerIcp: "Infrastructure developers, hardware ops leads, and energy/compute site-selection teams",
    mvpWedge:
      "Map regional grid interconnection queues, permitting freezes, and hardware lead-time bottlenecks into a searchable go/no-go site & supplier scorecard.",
    incumbentGap:
      "Regional ISO/utility queues and municipal permitting dockets live across fragmented PDFs and spreadsheets, forcing developers to pay consultants weeks of billable hours for basic site triage.",
    whySucceedThesis:
      "Multi-million-dollar compute, battery, and industrial capex decisions stall on permitting and grid bottlenecks; shaving even two weeks off site screening justifies immediate B2B SaaS pricing.",
    firstExperiment:
      "Publish a free interactive regional interconnection/lead-time sheet for one bottlenecked market and gate custom project exports.",
    successMetric: "20+ project developers download the scorecard and 5+ request custom region monitoring",
    weekOne: [
      "Compile public grid-operator/permitting queue filings for 3 high-demand regions",
      "Build a filterable map/table highlighting wait times and co-located renewable requirements",
      "Share with 15 energy/data-center project managers and offer bespoke alerts",
    ],
    costEstimate: "4–5 days · <$50 hosting",
  },
  {
    pattern: /\b(tariff|sanction|senate|congress|white house|executive order|legislation|supreme court|parliament|antitrust|ftc|doj|eu ai act|compliance|export control|geopolit|trade war)\b/i,
    productLabel: "Policy, Tariff & Regulatory Impact Radar",
    format: "Compliance Intelligence SaaS",
    buyerIcp: "Supply-chain ops directors, general counsel, and B2B SaaS compliance leads tracking fast-moving policy rules",
    mvpWedge:
      "Parse federal register updates, tariff schedules, and agency enforcement actions into SKU-level or contract-clause impact alerts with plain-English action checklists.",
    incumbentGap:
      "Enterprise legal research suites (LexisNexis, Bloomberg Government) are priced for D.C. law firms and output dense legal prose instead of operational SKU, vendor, or product-impact triggers.",
    whySucceedThesis:
      "Policy shocks directly hit gross margins and market access within 30–90 days; a lightweight operational monitor gives mid-market operators law-firm awareness at $149–$399/mo.",
    firstExperiment:
      "Publish a free live tariff/policy impact tracker for one high-exposure sector and gate custom vendor/SKU watchlists behind an early-access form.",
    successMetric: "20+ ops/compliance leads subscribe to custom alerts and 5+ book paid pilot onboarding in 7 days",
    weekOne: [
      "Ingest primary federal/agency RSS and docket feeds for one high-friction regulatory change",
      "Build a clean plain-English diff showing affected products, effective dates, and required filings",
      "Send sample impact briefs to 20 ops/compliance directors and test $149/mo pilot conversion",
    ],
    costEstimate: "3–4 days · <$40 hosting",
  },
  {
    pattern: /\b(supply chain|freight|port congestion|shipping lane|warehouse|logistics|manufactur|factory|reshoring|retail|store closure|shrinkage|inventory|hospital|health system|ehr|clinic|mortgage|housing|real estate|homebuilder|foreclosure|commercial property|construction)\b/i,
    productLabel: "Vertical Supply-Chain, Facility & Ops Copilot",
    format: "Vertical Industry Ops SaaS",
    buyerIcp: "Supply-chain directors, plant/retail operations managers, clinic administrators, and property asset managers",
    mvpWedge:
      "Deploy an exception-detection dashboard that ingests supplier lead times, port/inventory feeds, or facility work orders to flag margin-draining delays before weekly ops reviews.",
    incumbentGap:
      "Heavy ERPs (SAP, Oracle, Epic) cost six figures to customize and lock frontline ops managers into brittle CSV exports and manual spreadsheet fire-drills.",
    whySucceedThesis:
      "Physical-industry operators pay eagerly for focused tools that sit cleanly on top of existing spreadsheets/ERPs and prevent a single delayed shipment, stockout, or scheduling bottleneck.",
    firstExperiment:
      "Build a CSV-upload exception analyzer for one operational pain point and run live audits on 15 frontline ops managers' weekly sheets.",
    successMetric: "15+ ops sheets audited and 4+ facilities committing to a $199/mo pilot within 10 days",
    weekOne: [
      "Build a zero-IT CSV/email-ingestion parser flagging late suppliers, shrinkage spikes, or schedule gaps",
      "Generate a crisp Monday-morning exception brief ranked by dollar impact",
      "Offer 20 regional ops directors a free 48-hour bottleneck audit using anonymized exports",
    ],
    costEstimate: "3–4 days · <$40 hosting",
  },
];

const DEFAULT_ARCHETYPE: VentureArchetype = {
  pattern: /.*/,
  productLabel: "Workflow Automation & Market Wedge Tool",
  format: "Focused Micro-SaaS",
  buyerIcp: "Product operators, engineering managers, and SMB founders affected by this market shift",
  mvpWedge:
    "Build a single-purpose, self-serve workflow utility that automates the highest-friction manual step created by this shift, priced transparently at $29–$99/mo.",
  incumbentGap:
    "Broad enterprise platforms bundle dozens of slow modules with sales-gated onboarding, leaving agile teams to stitch together brittle spreadsheets and manual checks for emerging workflows.",
  whySucceedThesis:
    "Solving one sharp, newly urgent workflow with self-serve onboarding and transparent pricing lets a lean team win early adopters long before large incumbents prioritize the feature.",
  firstExperiment:
    "Launch a sharp one-page interactive demo solving the single core pain point and collect 15 targeted buyer sign-ups.",
  successMetric: "15+ qualified buyer sign-ups and 5+ customer discovery calls booked in 7 days",
  weekOne: [
    "Draft a crisp 1-screen problem/solution demo anchored on the exact operational bottleneck",
    "Distribute directly in 3 niche practitioner forums where the buyer already complains about this gap",
    "Convert the first 5 engaged users into paid early-access testers",
  ],
  costEstimate: "Weekend build · <$25 domain/hosting",
};

const PASSIVE_WATCH_RE =
  /\b(sec filing|expected within|senate hearing|congressional testimony|next earnings|watch whether|announced that|public disclosure)\b/i;

function pickArchetype(text: string, categories: readonly string[] = []): VentureArchetype {
  const combined = `${text} ${categories.join(" ")}`;
  for (const arch of ARCHETYPES) {
    if (arch.pattern.test(combined)) return arch;
  }
  return DEFAULT_ARCHETYPE;
}

/** Word-boundary trim so titles and sentences never break mid-word ("just 3 mo"). */
export function trimAtWordBoundary(raw: string, maxLen: number): string {
  const clean = raw.replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(" ");
  if (lastSpace >= Math.floor(maxLen * 0.55)) {
    return slice.slice(0, lastSpace).replace(/[,:;—–-]+$/, "").trim();
  }
  return slice.replace(/[,:;—–-]+$/, "").trim();
}

function extractSubjectFocus(storyTitle: string): string {
  const cleaned = storyTitle
    .replace(/^(?:show hn|ask hn|launch hn|stat\+|exclusive|breaking|live updates|watch|opinion)\s*[:—–-]\s*/i, "")
    .replace(/[‘’'"]/g, "")
    .trim();
  const stop = new Set([
    "the", "and", "for", "with", "that", "this", "from", "into", "over", "after",
    "just", "more", "than", "about", "what", "when", "where", "how", "why", "will",
    "says", "said", "gets", "makes", "lets", "shows", "showed", "reaches", "hits",
    "new", "first", "big", "top", "its", "are", "was", "has", "have", "not", "can",
  ]);
  const tokens = cleaned
    .split(/[^A-Za-z0-9.+$%-]+/)
    .filter((t) => t.length >= 2 && !stop.has(t.toLowerCase()));
  if (tokens.length === 0) return "";
  return trimAtWordBoundary(tokens.slice(0, 3).join(" "), 24);
}

/** Detect legacy/weak deterministic stub ideas that need structural upgrade. */
export function isStubIdea(idea: GeneratedIdea): boolean {
  if (!idea) return true;
  if (idea.model === "deterministic") return true;
  if (/^productize\s*:/i.test(idea.title.trim())) return true;
  if (
    idea.approach &&
    PASSIVE_WATCH_RE.test(idea.approach) &&
    idea.novelty <= 50
  ) {
    return true;
  }
  return false;
}

/**
 * Upgrade any deterministic or truncated idea record into a sharp, buildable
 * Venture Blueprint without mutating high-quality LLM-authored titles/descriptions.
 * Also backfills `whatWeLookedAt`, `whyItCanSucceed`, and `incumbentGap` so older
 * stored ideas immediately carry a full evidence & viability dossier.
 */
export function upgradeIdeaQuality(idea: GeneratedIdea): GeneratedIdea {
  const arch = pickArchetype(
    `${idea.storyTitle} ${idea.problem} ${idea.description} ${idea.topics.join(" ")}`,
    idea.categories,
  );
  const focus = extractSubjectFocus(idea.storyTitle);

  if (!isStubIdea(idea)) {
    const cleanTitle = trimAtWordBoundary(idea.title, 78);
    const whyNow =
      idea.whyNow?.trim() ||
      `Triggered by live momentum around "${trimAtWordBoundary(idea.storyTitle, 72)}".`;
    const whatWeLookedAt =
      idea.whatWeLookedAt?.trim() ||
      trimAtWordBoundary(
        `Examined primary signal "${idea.storyTitle}" (Market Signal ${idea.marketSignal}/100): ${idea.inspiration}`,
        460,
      );
    const whyItCanSucceed =
      idea.whyItCanSucceed?.trim() ||
      trimAtWordBoundary(
        `${arch.whySucceedThesis} Targeting ${idea.audience || arch.buyerIcp.toLowerCase()} around ${focus || idea.title} leverages clear urgency: ${whyNow}`,
        600,
      );
    const incumbentGap = idea.incumbentGap?.trim() || arch.incumbentGap;

    if (
      cleanTitle === idea.title &&
      whyNow === idea.whyNow &&
      whatWeLookedAt === idea.whatWeLookedAt &&
      whyItCanSucceed === idea.whyItCanSucceed &&
      incumbentGap === idea.incumbentGap
    ) {
      return idea;
    }
    return {
      ...idea,
      title: cleanTitle,
      whyNow,
      whatWeLookedAt,
      whyItCanSucceed,
      incumbentGap,
    };
  }

  const title = focus
    ? trimAtWordBoundary(`${arch.productLabel} for ${focus}`, 72)
    : arch.productLabel;

  const cleanProblem =
    idea.problem && idea.problem.length >= 45 && !/^this idea/i.test(idea.problem)
      ? trimAtWordBoundary(idea.problem, 420)
      : `Teams exposed to "${trimAtWordBoundary(idea.storyTitle, 76)}" lack a fast, self-serve way to audit exposure and act before incumbents bundle or raise switching costs.`;

  const cleanInspiration =
    idea.inspiration && idea.inspiration.length >= 20
      ? trimAtWordBoundary(idea.inspiration.replace(/^sparked by:\s*/i, ""), 260)
      : `Direct operational bottleneck surfaced by "${trimAtWordBoundary(idea.storyTitle, 80)}".`;

  const cleanDescription =
    idea.description &&
    idea.description.length >= 70 &&
    !/^a tool built around/i.test(idea.description)
      ? `${trimAtWordBoundary(idea.description, 300)} Built as a focused ${arch.format.toLowerCase()}, it turns this shift into a repeatable workflow for ${arch.buyerIcp.toLowerCase()}.`
      : `A focused ${arch.format.toLowerCase()} designed for ${arch.buyerIcp.toLowerCase()}. ${arch.mvpWedge}`;

  const existingApproachOk =
    idea.approach &&
    idea.approach.length >= 35 &&
    !PASSIVE_WATCH_RE.test(idea.approach);

  const existingAudienceOk =
    idea.audience &&
    idea.audience.length >= 18 &&
    !idea.storyTitle.toLowerCase().includes(idea.audience.toLowerCase().trim());

  const existingExpOk =
    idea.validation?.firstExperiment &&
    idea.validation.firstExperiment.length >= 35 &&
    !PASSIVE_WATCH_RE.test(idea.validation.firstExperiment) &&
    !/^post a one-screen description/i.test(idea.validation.firstExperiment);

  return {
    ...idea,
    title,
    format: idea.format || arch.format,
    problem: cleanProblem,
    inspiration: cleanInspiration,
    description: trimAtWordBoundary(cleanDescription, 620),
    approach: existingApproachOk ? idea.approach : arch.mvpWedge,
    audience: existingAudienceOk ? idea.audience : arch.buyerIcp,
    whyNow:
      idea.whyNow?.trim() ||
      `Immediate 90-day catalyst: "${trimAtWordBoundary(idea.storyTitle, 78)}" is forcing teams to evaluate tooling and risk controls now.`,
    whatWeLookedAt:
      idea.whatWeLookedAt?.trim() ||
      trimAtWordBoundary(
        `Examined signal "${idea.storyTitle}" (${idea.categories[0] ?? "Tech"} desk, signal ${idea.marketSignal}/100): ${cleanInspiration}`,
        460,
      ),
    whyItCanSucceed:
      idea.whyItCanSucceed?.trim() ||
      trimAtWordBoundary(
        `${arch.whySucceedThesis} Anchored on ${focus || idea.categories[0] || "this market shift"}, a focused ${arch.format.toLowerCase()} converts urgency into early paid pilots.`,
        600,
      ),
    incumbentGap: idea.incumbentGap?.trim() || arch.incumbentGap,
    validation: {
      hypothesis: `At least 10 ${arch.buyerIcp.split(",")[0].toLowerCase()} will run a self-serve diagnostic for this shift within 7 days.`,
      firstExperiment: existingExpOk
        ? idea.validation!.firstExperiment
        : arch.firstExperiment,
      successMetric: arch.successMetric,
      weekOne: [...arch.weekOne],
      costEstimate: arch.costEstimate,
    },
    novelty: Math.max(idea.novelty, 58),
    feasibility: Math.max(idea.feasibility, 68),
  };
}

/**
 * High-craft deterministic fallback used ONLY when all LLM providers fail.
 * Uses `buildStoryBrief` + domain venture archetypes so it never creates weak
 * `"Productize: ..."` stubs.
 */
export function buildDeterministicVentureIdea(story: ReportEvent): GeneratedIdea {
  const brief = distillStoryBrief(story);
  const desk = primaryCategory(story.categories);
  const arch = pickArchetype(
    `${story.title} ${brief.storySummary} ${brief.riskSummary} ${brief.opportunitySummary} ${story.topics.join(" ")}`,
    story.categories,
  );
  const focus = extractSubjectFocus(story.title);
  const title = focus
    ? trimAtWordBoundary(`${arch.productLabel} for ${focus}`, 72)
    : arch.productLabel;

  return {
    id: ideaIdFor(story.id, title),
    storyId: story.id,
    storyTitle: story.title,
    storyUrl: story.url,
    title,
    format: arch.format,
    problem: trimAtWordBoundary(brief.riskSummary || brief.whyItMatters, 420),
    inspiration: trimAtWordBoundary(
      brief.keyFacts[0] || brief.opportunitySummary || brief.storySummary,
      260,
    ),
    description: trimAtWordBoundary(
      `${brief.opportunitySummary} Packaged as a ${arch.format.toLowerCase()}, it gives ${arch.buyerIcp.toLowerCase()} a fast wedge without multi-quarter enterprise integration.`,
      620,
    ),
    approach: trimAtWordBoundary(brief.builderMove || arch.mvpWedge, 380),
    audience: arch.buyerIcp,
    whyNow: trimAtWordBoundary(
      `${desk} inflection: ${story.title} creates an immediate 90-day adoption and compliance window.`,
      240,
    ),
    whatWeLookedAt: trimAtWordBoundary(
      brief.whatWeLookedAt.slice(0, 2).join(" ") || `Reviewed ${story.title} (${desk} desk).`,
      460,
    ),
    whyItCanSucceed: trimAtWordBoundary(
      `${arch.whySucceedThesis} ${brief.whyItCouldSucceed}`,
      600,
    ),
    incumbentGap: arch.incumbentGap,
    validation: {
      hypothesis: `At least 10 ${arch.buyerIcp.split(",")[0].toLowerCase()} will test a focused diagnostic around this shift within 7 days.`,
      firstExperiment: arch.firstExperiment,
      successMetric: arch.successMetric,
      weekOne: [...arch.weekOne],
      costEstimate: arch.costEstimate,
    },
    categories: (story.categories ?? []) as NewsCategory[],
    topics: story.topics,
    novelty: 60,
    feasibility: 72,
    marketSignal: story.enrichment?.impactScore ?? 65,
    model: "deterministic",
    generatedAt: Date.now(),
  };
}

const QUANT_SPECIFICITY_RE =
  /(?:\$\d|\b\d+(?:\.\d+)?%|CVE-\d{4}-\d+|\bv\d+\.\d+|\b\d+\s?(?:days?|weeks?|months?|hrs?|hours?|mins?|seats?|teams?|users?|agencies|brokers|families|clinics|repos|B|M|K)\b)/i;

const GENERIC_WRAPPER_RE =
  /\b(ai[- ]powered platform for everything|leverage(?:s|ing)? ai to revolutionize|all-in-one ai wrapper|generic ai assistant)\b/i;

const GROUNDING_STOPWORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "over", "after",
  "new", "how", "why", "what", "when", "who", "will", "says", "said", "more",
  "than", "about", "first", "top", "big", "its", "are", "was", "has", "have",
]);

function storyGroundingOverlap(storyTitle: string, ideaText: string): number {
  const titleTokens = new Set(
    storyTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 4 && !GROUNDING_STOPWORDS.has(w)),
  );
  if (titleTokens.size === 0) return 0;
  const hay = ideaText.toLowerCase();
  let hits = 0;
  for (const tok of titleTokens) {
    if (hay.includes(tok)) hits += 1;
  }
  return hits;
}

/**
 * Composite 1–99 founder conviction score.
 * Ranks substantive, story-grounded, quantitatively specific LLM venture briefs
 * above generic wrappers or fallback blueprints while rewarding market signal,
 * build feasibility, novelty, validation rigor, and freshness.
 */
export function ideaConvictionScore(idea: GeneratedIdea, now = Date.now()): number {
  const base =
    idea.marketSignal * 0.35 + idea.feasibility * 0.25 + idea.novelty * 0.2;
  const isLlm =
    idea.model !== "deterministic" && !/^productize\s*:/i.test(idea.title);
  const llmBonus = isLlm ? 15 : 0;
  const depthBonus =
    (idea.whyItCanSucceed?.trim().length ?? 0) >= 40 &&
    (idea.incumbentGap?.trim().length ?? 0) >= 30
      ? 3
      : 0;

  // Story-grounding & quantitative specificity bonus (+0..8) computed from
  // substantive idea fields (not synthetic backfilled tags).
  const coreText = `${idea.problem} ${idea.inspiration} ${idea.description} ${idea.approach ?? ""} ${idea.whyNow ?? ""}`;
  const quantBonus = QUANT_SPECIFICITY_RE.test(coreText) ? 3 : 0;
  const overlapHits = storyGroundingOverlap(
    idea.storyTitle,
    `${idea.problem} ${idea.inspiration} ${idea.description}`,
  );
  const groundingBonus = overlapHits >= 2 ? 3 : overlapHits >= 1 ? 1 : 0;
  const validationBonus =
    (idea.validation?.firstExperiment?.trim().length ?? 0) >= 35 &&
    /\d+/.test(idea.validation?.successMetric ?? "")
      ? 2
      : 0;

  const genericPenalty = GENERIC_WRAPPER_RE.test(`${idea.title} ${idea.description}`) ? -6 : 0;

  const ageMs = Math.max(0, now - (idea.generatedAt || 0));
  const freshnessBonus = 5 * Math.max(0, 1 - ageMs / (7 * 86_400_000));
  return Math.max(
    1,
    Math.min(
      99,
      Math.round(
        base +
          llmBonus +
          depthBonus +
          quantBonus +
          groundingBonus +
          validationBonus +
          genericPenalty +
          freshnessBonus,
      ),
    ),
  );
}
