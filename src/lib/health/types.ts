export type HealthWing = "body" | "mind";

export type HealthSubTopicId =
  | "hair-scalp"
  | "teeth-oral"
  | "skin-dermatology"
  | "gut-digestion"
  | "nutrition-supplements"
  | "hormones-metabolism"
  | "sleep-airways"
  | "pain-posture"
  | "eyes-ears-head"
  | "heart-longevity"
  | "bites-infections"
  | "toxins-environment"
  | "confidence-speaking"
  | "leadership-career"
  | "focus-habits"
  | "stress-relationships";

export type HealthSectionId =
  | "infectious-vectors"
  | "symptoms-triage"
  | "nutrition-metabolism"
  | "sleep-longevity"
  | "confidence-presence"
  | "leadership-decisions"
  | "motivation-focus"
  | "stress-burnout";

export type HealthSvgDiagramKind =
  | "lone-star-tick-id"
  | "cortisol-hpa-curve"
  | "seed-oil-rct-matrix"
  | "microplastics-exposure"
  | "airway-sleep-apnea"
  | "amygdala-pfc-sigh"
  | "scarf-leadership"
  | "ultradian-dopamine"
  | "burnout-allostatic"
  | "dynamic-evidence-schematic";

export type ViralClaimVerdict =
  | "Supported"
  | "Nuanced / Overhyped"
  | "Unproven Marketing"
  | "Dangerous Myth";

export type LikelihoodTier = "more-likely" | "contextual" | "less-likely-urgent";

export type ConceptFiveStepIconKind =
  | "tweezers-up"
  | "phone-calendar"
  | "clock-meat"
  | "boot-spray"
  | "sleep-airway"
  | "sunlight-clock"
  | "water-salt"
  | "oil-bottle"
  | "water-filter"
  | "glass-heat"
  | "vagus-sigh"
  | "podium-speak"
  | "scarf-team"
  | "focus-timer"
  | "boundary-shield"
  | "doctor-check";

export interface ConceptFiveShortStep {
  stepTitle: string;
  iconKind: ConceptFiveStepIconKind;
  summary: string;
}

export interface HealthSectionMeta {
  id: HealthSectionId;
  wing: HealthWing;
  label: string;
  shortLabel: string;
  accent: string;
  icon: string;
  description: string;
  exampleQueries: string[];
}

export interface HealthVisualAsset {
  url: string;
  alt: string;
  caption: string;
  credit: string;
  sourceUrl: string;
}

export interface ViralClaimAuditItem {
  claim: string;
  verdict: ViralClaimVerdict;
  critique: string;
  evidenceStrength: "High (RCT / CDC / Meta-Analysis)" | "Moderate (Observational / Mechanistic)" | "Low / Anecdotal";
}

export interface SampledYoutubeVideo {
  videoId: string;
  title: string;
  format: "Short" | "Vlog";
  channelOrAngle: string;
  url: string;
  thumbnailUrl: string;
}

export interface LikelihoodBand {
  tier: LikelihoodTier;
  label: string;
  probabilityNote: string;
  triggersAndClues: string[];
  explanation: string;
}

export interface EvidenceProtocolStep {
  title: string;
  action: string;
  mechanism: string;
  evidenceNote: string;
}

export interface DangerousMythAvoidance {
  mythAction: string;
  whyHarmful: string;
}

export interface HealthReference {
  title: string;
  publisher: string;
  year: string;
  url: string;
  takeaway: string;
}

export interface HopeAndOutlookBlock {
  headline: string;
  realisticTimeline: string;
  encouragingFacts: string[];
}

export interface HealthAtlasEntry {
  slug: string;
  title: string;
  subtitle: string;
  sectionId: HealthSectionId;
  subTopic?: HealthSubTopicId;
  wing: HealthWing;
  updatedAt: string;
  readMinutes: number;
  trendingBadge: string;
  origin: "curated-flagship" | "daily-synthesis";
  consumerHeadline?: string;
  heroScaleBadge?: string;
  heroImageUrl?: string;
  heroImageAlt?: string;
  actionStripTitle?: string;
  shortSteps?: ConceptFiveShortStep[];
  hopeAndOutlook?: HopeAndOutlookBlock;
  symptomKeywords: string[];
  ourUnderstanding: string[];
  svgDiagramKind: HealthSvgDiagramKind;
  visualGallery: HealthVisualAsset[];
  viralAudit: {
    vlogsAndShortsReviewed: number;
    viralHookPattern: string;
    criticalVerdictSummary: string;
    claims: ViralClaimAuditItem[];
    sampledVideos: SampledYoutubeVideo[];
  };
  likelihoodMatrix: {
    questionPrompt: string;
    bands: [LikelihoodBand, LikelihoodBand, LikelihoodBand];
  };
  protocols: {
    preventionAndRemediation: EvidenceProtocolStep[];
    whatToAvoid: DangerousMythAvoidance[];
    consultDoctorWhen: string[];
  };
  references: HealthReference[];
}

export interface QueuedHealthTopic {
  slug: string;
  title: string;
  sectionId: HealthSectionId;
  subTopic?: HealthSubTopicId;
  wing: HealthWing;
  youtubeQuery: string;
  pubmedQuery: string;
  wikimediaQuery: string;
  symptomHooks: string[];
}

export type HealthPerspectiveTag =
  | "What Worked for Me"
  | "Personal Experience"
  | "Question"
  | "Research Note";

export const HEALTH_PERSPECTIVE_TAGS: readonly HealthPerspectiveTag[] = [
  "What Worked for Me",
  "Personal Experience",
  "Question",
  "Research Note",
];

export interface HealthStoryComment {
  id: string;
  slug: string;
  author: string;
  perspectiveTag: HealthPerspectiveTag;
  text: string;
  status: "approved" | "pending" | "removed";
  moderationReason?: string;
  createdAt: number;
}

export interface HealthVlogScanLedger {
  lastScanAt: number;
  totalScansCompleted: number;
  lastVideosScanned: number;
  cumulativeVideosAudited: number;
  lastSynthesizedSlug: string | null;
  lastQueriesUsed: string[];
  recentScannedVideos: SampledYoutubeVideo[];
}
