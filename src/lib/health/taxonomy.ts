import type { HealthSectionId, HealthSectionMeta, HealthWing } from "./types";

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

export const QUICK_SYMPTOM_CHIPS: readonly { label: string; query: string }[] = [
  { label: "Tick with white star on back", query: "lone star tick white star" },
  { label: "Hives 2–6h after red meat", query: "hives hours after beef alpha gal" },
  { label: "Puffy morning face ('cortisol')", query: "cortisol face puffy morning" },
  { label: "Seed oils toxic or safe?", query: "seed oils inflammation" },
  { label: "Microplastics detox?", query: "microplastics plastic detox" },
  { label: "Mouth taping & snoring", query: "mouth taping sleep apnea magnesium" },
  { label: "Nervous in leadership meetings", query: "confidence executive presence meeting" },
  { label: "Leading stressed teams", query: "leadership role psychological safety scarf" },
  { label: "Zero motivation / scroll fog", query: "dopamine detox focus procrastination" },
  { label: "Burnout vs tired", query: "burnout exhausted nervous system" },
];
