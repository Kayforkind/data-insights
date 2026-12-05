import type {
  HealthAtlasEntry,
  HealthSectionId,
  HealthSectionMeta,
  HealthSubTopicId,
  HealthWing,
} from "./types";

export const HEALTH_WINGS: readonly {
  id: HealthWing;
  label: string;
  kicker: string;
  description: string;
}[] = [
  {
    id: "body",
    label: "Body, Symptoms & Clinical Evidence",
    kicker: "Wing I · Physical Health & Hazards",
    description:
      "Vector alerts, everyday symptom differentials, nutrition myths, and airway/sleep science — auditing viral Shorts against CDC, NIH, and human clinical trials.",
  },
  {
    id: "mind",
    label: "Mind, Confidence & Leadership Performance",
    kicker: "Wing II · Human Performance & Strategy",
    description:
      "Evidence-backed protocols for high-stakes confidence, executive presence, team leadership, motivation biology, and structural burnout recovery.",
  },
];

export const HEALTH_SECTIONS: readonly HealthSectionMeta[] = [
  {
    id: "infectious-vectors",
    wing: "body",
    label: "Bites, Vectors & Emerging Outbreaks",
    shortLabel: "Bites & Vectors",
    accent: "#dc2626",
    icon: "🪲",
    description:
      "Visual pest & vector identification, tick-borne syndromes, delayed allergy timelines, safe removal, and evidence-backed field prevention.",
    exampleQueries: ["tick with white star on back", "hives hours after beef", "tick removal tweezers"],
  },
  {
    id: "symptoms-triage",
    wing: "body",
    label: "Symptom & Biomarker Decoder",
    shortLabel: "Symptom Decoder",
    accent: "#ea580c",
    icon: "🩺",
    description:
      "Likelihood-banded symptom guides separating high-probability everyday drivers from exposure-specific causes and urgent clinical red flags.",
    exampleQueries: ["morning puffy face cortisol", "3am waking", "afternoon fatigue ferritin"],
  },
  {
    id: "nutrition-metabolism",
    wing: "body",
    label: "Nutrition, Gut & Metabolic Science",
    shortLabel: "Nutrition & Gut",
    accent: "#16a34a",
    icon: "🧬",
    description:
      "Auditing viral diet fear-hooks, seed oils, microplastic detox pitches, and supplement stacks against human randomized controlled trials.",
    exampleQueries: ["seed oils inflammation", "microplastics detox scam", "blood sugar spikes"],
  },
  {
    id: "sleep-longevity",
    wing: "body",
    label: "Sleep, Airways & Circadian Biology",
    shortLabel: "Sleep & Circadian",
    accent: "#0284c7",
    icon: "🌙",
    description:
      "Airway physiology, mouth taping hazards, sleep apnea screening, magnesium clinical tiers, and circadian light anchoring.",
    exampleQueries: ["mouth taping sleep apnea", "magnesium glycinate sleep", "morning sunlight"],
  },
  {
    id: "confidence-presence",
    wing: "mind",
    label: "Confidence & Executive Presence",
    shortLabel: "Confidence & Poise",
    accent: "#d97706",
    icon: "🎙️",
    description:
      "Neurobiology of composure under scrutiny: down-regulating amygdala threat spikes, vocal pacing, and graded competence loops.",
    exampleQueries: ["nervous in executive meetings", "public speaking anxiety", "power pose myth"],
  },
  {
    id: "leadership-decisions",
    wing: "mind",
    label: "Leadership, Influence & High-Stakes Decisions",
    shortLabel: "Leadership Roles",
    accent: "#7c3aed",
    icon: "🏛️",
    description:
      "Organizational neuroscience, SCARF social-threat hygiene, psychological safety, difficult feedback, and decision clarity under pressure.",
    exampleQueries: ["leadership role overwhelm", "team disengagement SCARF", "high stakes decisions"],
  },
  {
    id: "motivation-focus",
    wing: "mind",
    label: "Motivation, Dopamine & Deep Focus",
    shortLabel: "Motivation & Focus",
    accent: "#2563eb",
    icon: "⚡",
    description:
      "Replacing 'dopamine detox' myths with striatal D2/D3 biology, task-initiation friction design, visual narrowing, and 90-minute ultradian blocks.",
    exampleQueries: ["dopamine detox myth", "cannot start hard tasks", "short form scroll fatigue"],
  },
  {
    id: "stress-burnout",
    wing: "mind",
    label: "Stress Resilience, Burnout & Nervous System",
    shortLabel: "Burnout & Stress",
    accent: "#0d9488",
    icon: "🧠",
    description:
      "Allostatic load physiology, differentiating structural occupational burnout from ordinary fatigue, and multi-week nervous-system recovery.",
    exampleQueries: ["exhausted even after sleep", "burnout vs laziness", "chronic stress recovery"],
  },
];

export const HEALTH_SECTION_MAP: Record<HealthSectionId, HealthSectionMeta> = Object.fromEntries(
  HEALTH_SECTIONS.map((s) => [s.id, s]),
) as Record<HealthSectionId, HealthSectionMeta>;

export function sectionMetaFor(id: HealthSectionId): HealthSectionMeta {
  return HEALTH_SECTION_MAP[id];
}

export interface HealthSubTopicMeta {
  id: HealthSubTopicId;
  label: string;
  icon: string;
  sectionId: HealthSectionId;
  wing: HealthWing;
}

export const HEALTH_SUBTOPICS: readonly HealthSubTopicMeta[] = [
  { id: "hair-scalp", label: "Hair & Scalp", icon: "💇", sectionId: "symptoms-triage", wing: "body" },
  { id: "teeth-oral", label: "Teeth & Oral", icon: "🦷", sectionId: "symptoms-triage", wing: "body" },
  { id: "skin-dermatology", label: "Skin & Acne", icon: "✨", sectionId: "symptoms-triage", wing: "body" },
  { id: "gut-digestion", label: "Gut & Digestion", icon: "🥗", sectionId: "nutrition-metabolism", wing: "body" },
  { id: "nutrition-supplements", label: "Nutrition & GLP-1", icon: "💊", sectionId: "nutrition-metabolism", wing: "body" },
  { id: "hormones-metabolism", label: "Hormones & Labs", icon: "🩺", sectionId: "symptoms-triage", wing: "body" },
  { id: "sleep-airways", label: "Sleep & Airways", icon: "🌙", sectionId: "sleep-longevity", wing: "body" },
  { id: "pain-posture", label: "Pain & Posture", icon: "🦴", sectionId: "symptoms-triage", wing: "body" },
  { id: "eyes-ears-head", label: "Eyes, Ears & Head", icon: "👁️", sectionId: "symptoms-triage", wing: "body" },
  { id: "heart-longevity", label: "Heart & Longevity", icon: "🫀", sectionId: "sleep-longevity", wing: "body" },
  { id: "bites-infections", label: "Bites & Infections", icon: "🪲", sectionId: "infectious-vectors", wing: "body" },
  { id: "toxins-environment", label: "Water & Toxins", icon: "💧", sectionId: "nutrition-metabolism", wing: "body" },
  { id: "confidence-speaking", label: "Confidence", icon: "🎙️", sectionId: "confidence-presence", wing: "mind" },
  { id: "leadership-career", label: "Leadership", icon: "🏛️", sectionId: "leadership-decisions", wing: "mind" },
  { id: "focus-habits", label: "Focus & ADHD", icon: "⚡", sectionId: "motivation-focus", wing: "mind" },
  { id: "stress-relationships", label: "Stress & Anxiety", icon: "🌿", sectionId: "stress-burnout", wing: "mind" },
];

export const HEALTH_SUBTOPIC_MAP: Record<HealthSubTopicId, HealthSubTopicMeta> = Object.fromEntries(
  HEALTH_SUBTOPICS.map((s) => [s.id, s]),
) as Record<HealthSubTopicId, HealthSubTopicMeta>;

export function inferSubTopicForEntry(entry: Pick<HealthAtlasEntry, "slug" | "sectionId" | "subTopic">): HealthSubTopicId {
  if (entry.subTopic) return entry.subTopic;
  const s = entry.slug.toLowerCase();
  if (s.includes("tick") || s.includes("lyme") || s.includes("mosquito") || s.includes("norovirus")) {
    return "bites-infections";
  }
  if (s.includes("microplastic") || s.includes("pfas") || s.includes("water-filter")) {
    return "toxins-environment";
  }
  if (s.includes("cortisol") || s.includes("ferritin") || s.includes("thyroid")) {
    return "hormones-metabolism";
  }
  if (s.includes("hair") || s.includes("scalp") || s.includes("rosemary") || s.includes("minoxidil")) {
    return "hair-scalp";
  }
  if (s.includes("tooth") || s.includes("teeth") || s.includes("gum") || s.includes("fluoride") || s.includes("oil-pulling")) {
    return "teeth-oral";
  }
  if (s.includes("skin") || s.includes("acne") || s.includes("retinol") || s.includes("tallow") || s.includes("sunscreen")) {
    return "skin-dermatology";
  }
  switch (entry.sectionId) {
    case "infectious-vectors":
      return "bites-infections";
    case "symptoms-triage":
      return "hormones-metabolism";
    case "nutrition-metabolism":
      return "nutrition-supplements";
    case "sleep-longevity":
      return "sleep-airways";
    case "confidence-presence":
      return "confidence-speaking";
    case "leadership-decisions":
      return "leadership-career";
    case "motivation-focus":
      return "focus-habits";
    case "stress-burnout":
      return "stress-relationships";
  }
}

export const QUICK_SYMPTOM_CHIPS: readonly { label: string; query: string }[] = [
  { label: "Rosemary oil vs minoxidil", query: "rosemary oil minoxidil hair loss" },
  { label: "Hydroxyapatite vs fluoride", query: "hydroxyapatite fluoride toothpaste enamel" },
  { label: "Bleeding gums", query: "bleeding receding gums gingivitis" },
  { label: "Beef tallow on face", query: "beef tallow moisturizer acne ceramides" },
  { label: "Tick with white star", query: "lone star tick white star" },
  { label: "Waking up at 3 AM", query: "waking up 3am cortisol liver" },
  { label: "Ringing in ears (tinnitus)", query: "tinnitus ringing ear drops" },
  { label: "Puffy morning face", query: "cortisol face puffy morning" },
  { label: "Seed oils safe?", query: "seed oils inflammation" },
  { label: "Mouth taping & snoring", query: "mouth taping sleep apnea" },
  { label: "Imposter syndrome", query: "imposter syndrome promotion confidence" },
  { label: "High-functioning anxiety", query: "high functioning anxiety jaw clenching" },
];
