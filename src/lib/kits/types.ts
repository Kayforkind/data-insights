/**
 * Strict domain types for NavigatorsLab Execution Operating Kits (v3).
 *
 * Every kit combines:
 *  1. Lossless insider video/talk claims with exact `?t=` citations
 *  2. Country / Jurisdiction Structural Reality Matrix (World Bank, central banks, tax)
 *  3. Open-Internet Adversarial Challenges (`verified-multi-source` | `insider-benchmark` | `contested`)
 *  4. Interactive P&L + Working-Capital Cash-Trough Simulator (+ real formula `.xlsx`)
 *  5. Live HTTP-verified Ecosystem Directory + Outreach Scripts
 *  6. Anti-Trap Contract Redlines & Deal Shield
 *  7. Creator Media Pack (SVG charts + viral hooks) & AI Agent Pack (`SKILL.md` + `.jsonl` evals)
 */

export type KitBuyerLens = "founder" | "creator" | "agent";

export type ClaimTrustTier =
  | "verified-multi-source"
  | "insider-benchmark"
  | "contested";

export type ProductionTier =
  | "lean-digital"
  | "standard-primetime"
  | "tentpole-a-list";

export type DealModel =
  | "work-for-hire-tv"
  | "hybrid-digital-retained"
  | "diaspora-youtube-first";

export interface StructuralMetric {
  label: string;
  value: string;
  source: string;
  year: string;
  implication: string;
}

export interface CountryStructuralProfile {
  jurisdiction: string;
  regionLabel: string;
  currencyCode: string;
  fxPerUsd: number;
  summary: string;
  metrics: readonly StructuralMetric[];
  structuralStrengths: readonly string[];
  structuralWeaknesses: readonly string[];
  strategicAlignment: readonly string[];
}

export interface ChallengedClaim {
  id: string;
  category:
    | "Unit Economics"
    | "Distribution & RPM"
    | "Cash-Flow & Payment Terms"
    | "IP & Contract Traps"
    | "Regulatory & Tax"
    | "Platform & Market Structure";
  headline: string;
  trustTier: ClaimTrustTier;
  insiderClaim: string;
  insiderSourceLabel: string;
  insiderUrl: string;
  timestampLabel?: string;
  internetChallenge: string;
  counterEvidence: string;
  externalSources: readonly { label: string; url: string }[];
  actionableTakeaway: string;
}

export interface DirectoryEntity {
  id: string;
  name: string;
  category:
    | "Regulator & Tax"
    | "Broadcaster / Buyer"
    | "Production House"
    | "Regional OTT"
    | "Global Buyer / Platform"
    | "Macro & Research";
  cityOrRegion: string;
  url: string;
  httpVerified: boolean;
  whatTheyDo: string;
  typicalDealOrRole: string;
  outreachAngle: string;
}

export interface OutreachTemplate {
  id: string;
  targetType: string;
  subject: string;
  body: string;
}

export interface ContractTrapRedline {
  id: string;
  trapTitle: string;
  severity: "CRITICAL" | "HIGH" | "MEDIUM";
  howInsidersGetBurned: string;
  protectiveClauseTitle: string;
  clauseDraft: string;
  negotiationLeverage: string;
  navigatorsToolHref?: string;
  navigatorsToolLabel?: string;
}

export interface RoadmapMilestone {
  week: string;
  phase: string;
  title: string;
  deliverable: string;
  killGate: string;
}

export interface CreatorHookItem {
  id: string;
  format: "9:16 Short / Reel" | "16:9 Documentary" | "X / LinkedIn Thread" | "Newsletter Deep-Dive";
  hook: string;
  anchorStat: string;
  retentionPayoff: string;
  sourceTimestampUrl: string;
  viralScore: number;
}

export interface DocumentaryAct {
  act: string;
  duration: string;
  beatTitle: string;
  visualSuggestion: string;
  keyEvidence: string;
}

export interface EvalScenarioItem {
  id: string;
  domain: string;
  taskType: "unit-economics-math" | "contract-trap-audit" | "country-alignment" | "strategy-tradeoff";
  difficulty: "hard" | "expert";
  prompt: string;
  groundTruthFacts: readonly string[];
  idealReasoning: string;
  failureModesToReject: readonly string[];
}

export interface KitManifestEntry {
  artifactKey:
    | "xlsx"
    | "directory"
    | "redlines"
    | "dossier"
    | "roadmap"
    | "chart-rpm"
    | "chart-cashflow"
    | "skill"
    | "evals";
  folder: string;
  filename: string;
  formatLabel: string;
  standaloneValueUsd: number;
  summary: string;
  lens: KitBuyerLens | "all";
}

export interface SimulatorInput {
  episodes: number;
  productionTier: ProductionTier;
  fxPkrPerUsd: number;
  viewsPerEpMillions: number;
  diasporaViewSharePct: number;
  dealModel: DealModel;
  receivableDelayDays: number;
  withholdingTaxPct: number;
  brandSponsorshipUsd: number;
}

export interface MonthlyCashPoint {
  month: number;
  label: string;
  outflowUsd: number;
  inflowUsd: number;
  cumulativeCashUsd: number;
}

export interface SimulationOutput {
  input: SimulatorInput;
  costPerEpisodePkr: number;
  costPerEpisodeUsd: number;
  totalBudgetPkr: number;
  totalBudgetUsd: number;
  costBreakdownUsd: {
    writerAndScript: number;
    directorAndLeadCast: number;
    crewLocationsEquipment: number;
    postEditingSound: number;
    taxAndComplianceBuffer: number;
  };
  revenueUsd: {
    broadcastFee: number;
    domesticYoutube: number;
    diasporaYoutube: number;
    dubbingAndSyndication: number;
    brandIntegrations: number;
    totalGross: number;
  };
  withholdingTaxUsd: number;
  netProfitUsd: number;
  netProfitPkr: number;
  netMarginPct: number;
  peakCashTroughUsd: number;
  peakCashTroughPkr: number;
  peakTroughMonth: number;
  breakEvenViewsPerEpMillions: number;
  blendedYoutubeRpmUsd: number;
  monthlyCashFlow: readonly MonthlyCashPoint[];
}

export interface ExecutionKit {
  slug: string;
  badge: string;
  title: string;
  subtitle: string;
  sector: string;
  jurisdiction: string;
  completenessScore: number;
  standaloneValueUsd: number;
  launchPriceUsd: number;
  updatedIso: string;
  heroThesis: string;
  primaryInsiderSource: {
    title: string;
    channel: string;
    url: string;
    durationLabel: string;
    chaptersAnalyzed: number;
  };
  newsDeltaKeywords: readonly string[];
  countryProfile: CountryStructuralProfile;
  simulatorDefaults: SimulatorInput;
  challengedClaims: readonly ChallengedClaim[];
  directory: readonly DirectoryEntity[];
  outreachTemplates: readonly OutreachTemplate[];
  contractRedlines: readonly ContractTrapRedline[];
  roadmap: readonly RoadmapMilestone[];
  creatorHooks: readonly CreatorHookItem[];
  documentaryOutline: readonly DocumentaryAct[];
  evalScenarios: readonly EvalScenarioItem[];
  manifest: readonly KitManifestEntry[];
}

export interface UpcomingKitPreview {
  slug: string;
  title: string;
  sector: string;
  jurisdiction: string;
  targetPriceUsd: number;
  standaloneValueUsd: number;
  summary: string;
  plannedDeliverables: readonly string[];
}
