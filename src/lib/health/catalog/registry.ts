import { BODY_ENTRIES_A } from "./bodyEntriesA";
import { BODY_ENTRIES_B } from "./bodyEntriesB";
import { MIND_ENTRIES } from "./mindEntries";
import type {
  HealthAtlasEntry,
  HealthSectionId,
  HealthWing,
  QueuedHealthTopic,
} from "../types";

export const FLAGSHIP_HEALTH_ENTRIES: readonly HealthAtlasEntry[] = [
  ...BODY_ENTRIES_A,
  ...BODY_ENTRIES_B,
  ...MIND_ENTRIES,
];

/**
 * 40 prioritized next-wave holistic dictionary topics across all 8 sections,
 * consumed one-by-one by the Daily 100-YouTube-Vlog + PubMed synthesis engine.
 */
export const UPCOMING_HEALTH_TOPICS: readonly QueuedHealthTopic[] = [
  // Wing I — Bites, Vectors & Outbreaks
  {
    slug: "blacklegged-deer-tick-lyme-bullseye-guide",
    title: "Blacklegged Deer Tick (Ixodes scapularis), Bullseye Rash Lookalikes & Early Lyme Triage",
    sectionId: "infectious-vectors",
    wing: "body",
    youtubeQuery: "deer tick lyme disease bullseye rash doctor shorts",
    pubmedQuery: "Ixodes scapularis erythema migrans Lyme CDC treatment",
    wikimediaQuery: "Erythema migrans Lyme tick",
    symptomHooks: ["deer tick", "bullseye rash", "lyme disease", "joint ache after hike"],
  },
  {
    slug: "h5n1-bird-flu-raw-milk-evidence-audit",
    title: "Avian Influenza (H5N1) & Viral 'Raw Milk Immunity' Claims: Pasteurization vs. Exposure Risk",
    sectionId: "infectious-vectors",
    wing: "body",
    youtubeQuery: "raw milk h5n1 bird flu doctor myth shorts",
    pubmedQuery: "H5N1 avian influenza unpasteurized milk pasteurization",
    wikimediaQuery: "Influenza virus electron micrograph",
    symptomHooks: ["raw milk", "bird flu", "h5n1", "pasteurization safety"],
  },
  {
    slug: "dengue-aedes-mosquito-bite-warning-signs",
    title: "Aedes Mosquitoes, Expanding Dengue Zones & Warning Signs vs. Ordinary Viral Fever",
    sectionId: "infectious-vectors",
    wing: "body",
    youtubeQuery: "dengue fever symptoms mosquito prevention doctor",
    pubmedQuery: "dengue warning signs Aedes aegypti prevention CDC",
    wikimediaQuery: "Aedes aegypti mosquito",
    symptomHooks: ["mosquito bite fever", "dengue rash", "pain behind eyes fever"],
  },
  {
    slug: "norovirus-vs-food-poisoning-hydration-guide",
    title: "Norovirus vs. Bacterial Food Poisoning: Why Hand Sanitizer Fails & Safe Oral Rehydration",
    sectionId: "infectious-vectors",
    wing: "body",
    youtubeQuery: "norovirus hand sanitizer myth stomach bug doctor shorts",
    pubmedQuery: "norovirus alcohol hand sanitizer bleach oral rehydration",
    wikimediaQuery: "Norovirus transmission electron microscopy",
    symptomHooks: ["stomach flu", "norovirus", "sudden vomiting", "food poisoning"],
  },
  {
    slug: "bed-bugs-vs-flea-and-spider-bite-identification",
    title: "Bed Bugs vs. Flea, Chigger & Spider Bites: Pattern Identification & Myth-Busting",
    sectionId: "infectious-vectors",
    wing: "body",
    youtubeQuery: "bed bug bite vs spider bite dermatologist identification",
    pubmedQuery: "Cimex lectularius bed bug bite dermatology differential",
    wikimediaQuery: "Cimex lectularius bed bug",
    symptomHooks: ["itchy bites in a line", "bed bug bites", "spider bite myth", "chigger bites"],
  },
  // Wing I — Symptom & Biomarker Decoder
  {
    slug: "afternoon-fatigue-ferritin-b12-thyroid-decoder",
    title: "Persistent Afternoon Fatigue: Auditing 'Adrenal Fatigue' Myths vs. Ferritin, B12, Thyroid & Sleep Labs",
    sectionId: "symptoms-triage",
    wing: "body",
    youtubeQuery: "adrenal fatigue myth ferritin thyroid tiredness doctor shorts",
    pubmedQuery: "iron deficiency without anemia ferritin fatigue thyroid TSH",
    wikimediaQuery: "Red blood cells microscopy",
    symptomHooks: ["always tired", "afternoon crash", "adrenal fatigue", "low ferritin"],
  },
  {
    slug: "waking-at-3am-every-night-causes-audit",
    title: "Waking Up at 3 AM Every Night: Auditing Viral 'Liver Detox Clock' Claims vs. Sleep-Cycle & Reflux Drivers",
    sectionId: "symptoms-triage",
    wing: "body",
    youtubeQuery: "waking up at 3am cortisol liver myth doctor shorts",
    pubmedQuery: "sleep maintenance insomnia nocturnal awakening cortisol alcohol",
    wikimediaQuery: "Sleep hypnogram stages",
    symptomHooks: ["waking up at 3am", "middle of night insomnia", "racing thoughts at night"],
  },
  {
    slug: "chronic-bloating-sibo-fodmap-myths",
    title: "Daily Abdominal Bloating: Auditing Viral 'Parasite Cleanse' Shorts vs. FODMAPs, Motility & Celiac Screening",
    sectionId: "symptoms-triage",
    wing: "body",
    youtubeQuery: "bloating parasite cleanse myth gastroenterologist shorts",
    pubmedQuery: "functional abdominal bloating low FODMAP SIBO gastroenterology",
    wikimediaQuery: "Human gastrointestinal tract diagram",
    symptomHooks: ["bloated after eating", "parasite cleanse myth", "ibs bloating", "sibo"],
  },
  {
    slug: "tension-headache-vs-migraine-aura-red-flags",
    title: "Tension Headaches vs. Migraine Aura & Urgent Red Flags: Evidence-Based Relief & Trigger Tracking",
    sectionId: "symptoms-triage",
    wing: "body",
    youtubeQuery: "migraine vs tension headache neurologist red flags shorts",
    pubmedQuery: "migraine aura tension headache SNOOP red flags neurology",
    wikimediaQuery: "Migraine aura visual diagram",
    symptomHooks: ["throbbing headache", "migraine aura", "neck tension headache", "headache red flags"],
  },
  {
    slug: "heart-palpitations-electrolytes-caffeine-triage",
    title: "Fluttering Heart Palpitations: Caffeine, Electrolytes, Stress & When an ECG Cannot Wait",
    sectionId: "symptoms-triage",
    wing: "body",
    youtubeQuery: "heart palpitations caffeine anxiety cardiologist shorts",
    pubmedQuery: "benign premature ventricular contractions palpitations caffeine cardiology",
    wikimediaQuery: "Normal sinus rhythm ECG",
    symptomHooks: ["heart fluttering", "skipped heartbeat", "palpitations caffeine", "anxiety heart racing"],
  },
  {
    slug: "hair-thinning-telogen-effluvium-rosemary-oil-audit",
    title: "Sudden Hair Shedding: Auditing Rosemary Oil & Biotin Shorts vs. Telogen Effluvium, Ferritin & Minoxidil",
    sectionId: "symptoms-triage",
    wing: "body",
    youtubeQuery: "rosemary oil vs minoxidil hair loss dermatologist shorts",
    pubmedQuery: "telogen effluvium androgenetic alopecia minoxidil rosemary oil trial",
    wikimediaQuery: "Hair follicle anatomy diagram",
    symptomHooks: ["hair falling out", "rosemary oil hair", "biotin myth", "receding hairline"],
  },
  {
    slug: "cold-hands-feet-raynauds-thyroid-iron-decoder",
    title: "Chronically Cold Hands & Feet: Everyday Vasoconstriction vs. Raynaud's, Iron Deficiency & Hypothyroidism",
    sectionId: "symptoms-triage",
    wing: "body",
    youtubeQuery: "cold hands and feet raynauds thyroid doctor shorts",
    pubmedQuery: "Raynaud phenomenon primary secondary cold extremities",
    wikimediaQuery: "Raynaud phenomenon hand",
    symptomHooks: ["always cold hands", "white fingers cold", "raynauds", "poor circulation"],
  },
  // Wing I — Nutrition, Gut & Metabolic Science
  {
    slug: "berberine-vs-glp1-natures-ozempic-audit",
    title: "Berberine 'Nature's Ozempic' Claims: Clinical Blood-Glucose Data vs. Viral Weight-Loss Hype",
    sectionId: "nutrition-metabolism",
    wing: "body",
    youtubeQuery: "berberine natures ozempic doctor clinical evidence shorts",
    pubmedQuery: "berberine meta-analysis HbA1c body weight randomized trial",
    wikimediaQuery: "Berberis vulgaris plant",
    symptomHooks: ["berberine", "natures ozempic", "glp-1 natural", "blood sugar supplement"],
  },
  {
    slug: "apple-cider-vinegar-glucose-spike-audit",
    title: "Apple Cider Vinegar Before Meals: Modest Post-Meal Glucose Blunting vs. Dental Enamel & Miracle Claims",
    sectionId: "nutrition-metabolism",
    wing: "body",
    youtubeQuery: "apple cider vinegar glucose spike doctor science shorts",
    pubmedQuery: "acetic acid vinegar postprandial glycemia randomized trial",
    wikimediaQuery: "Apple cider vinegar bottle",
    symptomHooks: ["apple cider vinegar", "glucose spike", "post meal crash", "acv enamel"],
  },
  {
    slug: "creatine-monohydrate-cognition-aging-evidence",
    title: "Creatine Monohydrate Beyond Gym Bros: Sleep-Deprivation Cognition, Muscle Preservation & Kidney Lab Myths",
    sectionId: "nutrition-metabolism",
    wing: "body",
    youtubeQuery: "creatine brain cognition kidney myth doctor science",
    pubmedQuery: "creatine monohydrate cognition sleep deprivation kidney safety meta-analysis",
    wikimediaQuery: "Creatine chemical structure",
    symptomHooks: ["creatine brain fog", "creatine hair loss myth", "creatine kidney creatinine"],
  },
  {
    slug: "intermittent-fasting-muscle-retention-audit",
    title: "Intermittent Fasting (16:8) & Autophagy Myths: Calorie Control vs. Lean-Mass Protection",
    sectionId: "nutrition-metabolism",
    wing: "body",
    youtubeQuery: "intermittent fasting autophagy muscle loss science doctor",
    pubmedQuery: "time-restricted eating randomized trial lean mass weight loss",
    wikimediaQuery: "Protein rich foods nutrition",
    symptomHooks: ["intermittent fasting", "16 8 fasting", "autophagy myth", "skipping breakfast"],
  },
  {
    slug: "artificial-sweeteners-gut-microbiome-audit",
    title: "Zero-Calorie Sweeteners (Aspartame, Sucralose, Stevia): WHO Advisories vs. Human RCT Evidence",
    sectionId: "nutrition-metabolism",
    wing: "body",
    youtubeQuery: "artificial sweeteners gut microbiome cancer myth doctor shorts",
    pubmedQuery: "non-sugar sweeteners randomized trial gut microbiome glycemic response",
    wikimediaQuery: "Stevia rebaudiana leaves",
    symptomHooks: ["diet soda safe", "aspartame myth", "sucralose gut", "stevia vs monk fruit"],
  },
  {
    slug: "electrolyte-packets-sodium-hydration-audit",
    title: "High-Sodium Electrolyte Packets: When Endurance Athletes Need Them vs. Everyday Blood Pressure Risks",
    sectionId: "nutrition-metabolism",
    wing: "body",
    youtubeQuery: "electrolyte packets sodium hydration cardiologist shorts",
    pubmedQuery: "dietary sodium blood pressure hydration sports medicine",
    wikimediaQuery: "Hydration water glass",
    symptomHooks: ["electrolyte packets", "salt water morning", "dehydration headache", "high blood pressure sodium"],
  },
  {
    slug: "collagen-peptides-skin-joints-evidence-audit",
    title: "Collagen Powders & Bone Broth: Auditing Anti-Aging Shorts Against Randomized Skin & Joint Trials",
    sectionId: "nutrition-metabolism",
    wing: "body",
    youtubeQuery: "collagen peptides skin joints dermatologist evidence shorts",
    pubmedQuery: "hydrolyzed collagen supplementation skin elasticity osteoarthritis meta-analysis",
    wikimediaQuery: "Collagen triple helix structure",
    symptomHooks: ["collagen powder", "joint stiffness", "skin elasticity supplement", "bone broth"],
  },
  // Wing I — Sleep, Airways & Circadian Biology
  {
    slug: "blue-light-glasses-vs-screen-lux-circadian-audit",
    title: "Blue-Light Blocking Glasses: Cochrane RCT Findings vs. Total Evening Lux & Bedtime Stimulation",
    sectionId: "sleep-longevity",
    wing: "body",
    youtubeQuery: "blue light glasses scam sleep ophthalmology science shorts",
    pubmedQuery: "blue-light filtering spectacle lenses Cochrane review sleep eye strain",
    wikimediaQuery: "Visible light spectrum wavelength",
    symptomHooks: ["blue light glasses", "eye strain screens", "cant fall asleep phone"],
  },
  {
    slug: "cold-plunge-timing-hypertrophy-norepinephrine-audit",
    title: "Cold Plunges & Ice Baths: Real Mood Norepinephrine Lift vs. Post-Workout Muscle-Growth Blunting",
    sectionId: "sleep-longevity",
    wing: "body",
    youtubeQuery: "cold plunge ice bath muscle hypertrophy science huberman",
    pubmedQuery: "cold water immersion resistance training hypertrophy attenuation",
    wikimediaQuery: "Ice bath cold immersion",
    symptomHooks: ["cold plunge", "ice bath benefits", "cold shower dopamine", "muscle recovery"],
  },
  {
    slug: "zone-2-cardio-vo2-max-longevity-evidence",
    title: "Zone 2 Cardio & VO2 Max: Why Cardiorespiratory Fitness Outranks Almost Every Longevity Supplement",
    sectionId: "sleep-longevity",
    wing: "body",
    youtubeQuery: "vo2 max longevity zone 2 cardio peter attia science",
    pubmedQuery: "cardiorespiratory fitness all-cause mortality JAMA Mandsager",
    wikimediaQuery: "Running endurance exercise",
    symptomHooks: ["zone 2 cardio", "vo2 max longevity", "heart rate endurance", "aging fitness"],
  },
  {
    slug: "melatonin-overdosing-gummies-circadian-guide",
    title: "Melatonin Gummies (0.3mg vs. 10mg): Why Less Works Better & Label Accuracy Audits",
    sectionId: "sleep-longevity",
    wing: "body",
    youtubeQuery: "melatonin dosage gummies too much sleep doctor shorts",
    pubmedQuery: "melatonin gummy label accuracy JAMA Cohen sleep dose",
    wikimediaQuery: "Melatonin chemical structure",
    symptomHooks: ["melatonin groggy", "melatonin dose", "sleep gummies", "jet lag"],
  },
  // Wing II — Confidence, Leadership, Motivation & Stress
  {
    slug: "imposter-syndrome-senior-technical-roles",
    title: "Imposter Phenomenon in Senior Roles: Cognitive Distortion Traps vs. Evidence-Log Reframing",
    sectionId: "confidence-presence",
    wing: "mind",
    youtubeQuery: "imposter syndrome senior engineer leader psychology",
    pubmedQuery: "impostor phenomenon workplace intervention systematic review",
    wikimediaQuery: "Brain cognitive diagram",
    symptomHooks: ["imposter syndrome", "feel like a fraud at work", "promoted anxiety"],
  },
  {
    slug: "recovering-after-public-speaking-mistakes",
    title: "Recovering Instantly After Freezing or Stumbling Live: The Pratfall Effect & Reset Phrases",
    sectionId: "confidence-presence",
    wing: "mind",
    youtubeQuery: "how to recover when you freeze public speaking presentation",
    pubmedQuery: "public speaking anxiety cognitive reappraisal performance",
    wikimediaQuery: "Conference presentation audience",
    symptomHooks: ["blanked out presenting", "stumbled on stage", "embarrassed in meeting"],
  },
  {
    slug: "negotiating-compensation-without-anchor-collapse",
    title: "Salary & Executive Offer Negotiation: Evidence-Based Anchoring vs. Viral 'Walk-Away Bluff' Mistakes",
    sectionId: "confidence-presence",
    wing: "mind",
    youtubeQuery: "salary negotiation psychology anchoring evidence",
    pubmedQuery: "anchoring negotiation behavioral economics outcome",
    wikimediaQuery: "Handshake business agreement",
    symptomHooks: ["salary negotiation", "asking for a raise", "negotiation anxiety"],
  },
  {
    slug: "rebuilding-confidence-after-layoff-or-setback",
    title: "Rebuilding Identity & Confidence After a Layoff or Career Shock: Structured Agency Recovery",
    sectionId: "confidence-presence",
    wing: "mind",
    youtubeQuery: "rebuilding confidence after layoff career setback psychology",
    pubmedQuery: "job loss self-efficacy mental health resilience intervention",
    wikimediaQuery: "Sunrise mountain trail",
    symptomHooks: ["confidence after layoff", "career rejection", "lost self esteem"],
  },
  {
    slug: "giving-hard-feedback-without-defensiveness",
    title: "Delivering Difficult Performance Feedback Without Triggering Shutdown: SBI & Radical Clarity",
    sectionId: "leadership-decisions",
    wing: "mind",
    youtubeQuery: "how to give hard feedback without defensiveness manager",
    pubmedQuery: "constructive feedback workplace psychology performance",
    wikimediaQuery: "Two professionals conversation office",
    symptomHooks: ["hard feedback", "underperforming employee", "avoiding conflict manager"],
  },
  {
    slug: "managing-up-to-volatile-executives",
    title: "Managing Up to High-Pressure or Micromanaging Executives: Proactive Risk Framing & Cadence",
    sectionId: "leadership-decisions",
    wing: "mind",
    youtubeQuery: "managing up micromanaging boss executive communication",
    pubmedQuery: "upward influence organizational psychology supervisor trust",
    wikimediaQuery: "Executive boardroom table",
    symptomHooks: ["micromanaging boss", "managing up", "volatile executive"],
  },
  {
    slug: "high-trust-asynchronous-remote-leadership",
    title: "Leading Distributed & Hybrid Teams Without Meeting Burnout: Written Decision Logs & Async Clarity",
    sectionId: "leadership-decisions",
    wing: "mind",
    youtubeQuery: "remote leadership meeting fatigue async management",
    pubmedQuery: "remote work meeting fatigue autonomy organizational psychology",
    wikimediaQuery: "Remote work laptop desk",
    symptomHooks: ["zoom fatigue", "remote team disengagement", "too many meetings"],
  },
  {
    slug: "overcoming-perfectionism-and-task-paralysis",
    title: "Chronic Procrastination & Perfectionism Paralysis: Emotional-Regulation Protocols That Actually Work",
    sectionId: "motivation-focus",
    wing: "mind",
    youtubeQuery: "procrastination emotional regulation perfectionism psychology",
    pubmedQuery: "procrastination emotion regulation CBT intervention meta-analysis",
    wikimediaQuery: "Hourglass time desk",
    symptomHooks: ["perfectionism paralysis", "chronic procrastination", "fear of starting"],
  },
  {
    slug: "breaking-doomscrolling-and-information-overload",
    title: "Information Overload & Late-Night Doomscrolling: Reclaiming Working Memory & Mood Stability",
    sectionId: "motivation-focus",
    wing: "mind",
    youtubeQuery: "doomscrolling anxiety brain attention span neuroscience",
    pubmedQuery: "problematic social media use doomscrolling anxiety sleep",
    wikimediaQuery: "Smartphone night screen",
    symptomHooks: ["doomscrolling", "information overload", "phone addiction night"],
  },
  {
    slug: "breathwork-audit-box-breathing-sigh-wim-hof-safety",
    title: "Breathwork Protocols Compared: Physiological Sigh vs. Box Breathing vs. Wim Hof Hyperventilation Safety",
    sectionId: "stress-burnout",
    wing: "mind",
    youtubeQuery: "wim hof breathwork safety shallow water blackout doctor",
    pubmedQuery: "cyclic sighing box breathing hyperventilation autonomic nervous system",
    wikimediaQuery: "Human lungs diaphragm anatomy",
    symptomHooks: ["breathwork anxiety", "box breathing", "wim hof safe", "panic breathing"],
  },
  {
    slug: "high-functioning-anxiety-somatic-signs-guide",
    title: "High-Functioning Anxiety: Hidden Somatic Signals, Jaw Clenching & Sustainable Decompression",
    sectionId: "stress-burnout",
    wing: "mind",
    youtubeQuery: "high functioning anxiety signs somatic symptoms psychologist",
    pubmedQuery: "generalized anxiety somatic symptoms occupational functioning",
    wikimediaQuery: "Autonomic nervous system diagram",
    symptomHooks: ["high functioning anxiety", "jaw clenching stress", "always on edge"],
  },
  {
    slug: "decision-fatigue-cognitive-hygiene-executives",
    title: "Decision Fatigue & Mental Depletion: Structuring High-Stakes Choices Before 2 PM",
    sectionId: "leadership-decisions",
    wing: "mind",
    youtubeQuery: "decision fatigue neuroscience executive productivity",
    pubmedQuery: "decision fatigue cognitive depletion executive function",
    wikimediaQuery: "Chess strategy board",
    symptomHooks: ["decision fatigue", "mental exhaustion afternoon", "bad late decisions"],
  },
  {
    slug: "vitamin-d-deficiency-mood-immunity-audit",
    title: "Vitamin D Supplementation: Fixing Genuine Deficiency vs. Mega-Dose Immunity Myths",
    sectionId: "nutrition-metabolism",
    wing: "body",
    youtubeQuery: "vitamin d dosage deficiency toxicity doctor shorts",
    pubmedQuery: "vitamin D supplementation VITAL trial immunity fracture",
    wikimediaQuery: "Sunlight vitamin D synthesis",
    symptomHooks: ["vitamin d low", "winter fatigue", "vitamin d3 k2 dose"],
  },
  {
    slug: "gut-brain-axis-probiotics-fermented-food-audit",
    title: "Gut-Brain Axis & Expensive Probiotic Capsules: Fermented Whole Foods vs. Unproven Strain Claims",
    sectionId: "nutrition-metabolism",
    wing: "body",
    youtubeQuery: "probiotics waste of money gastroenterologist fermented foods",
    pubmedQuery: "fermented food diet microbiome diversity Stanford Cell 2021",
    wikimediaQuery: "Fermented vegetables kimchi yogurt",
    symptomHooks: ["probiotics worth it", "gut brain axis", "fermented foods microbiome"],
  },
  {
    slug: "sitting-posture-tech-neck-ergonomics-audit",
    title: "'Tech Neck' & Back Pain: Auditing Posture-Brace Ads vs. Movement Variability & Strength Loading",
    sectionId: "symptoms-triage",
    wing: "body",
    youtubeQuery: "posture corrector myth tech neck physical therapist shorts",
    pubmedQuery: "neck pain posture office ergonomics resistance exercise systematic review",
    wikimediaQuery: "Cervical spine anatomy",
    symptomHooks: ["tech neck", "upper back desk pain", "posture brace myth"],
  },
  {
    slug: "caffeine-adenosine-timing-sleep-architecture",
    title: "Caffeine Half-Life & Adenosine Rebound: Optimizing Morning Alertness Without Wrecking Deep Sleep",
    sectionId: "sleep-longevity",
    wing: "body",
    youtubeQuery: "caffeine 90 minute delay myth sleep science huberman",
    pubmedQuery: "caffeine consumption timing sleep architecture meta-analysis 2023",
    wikimediaQuery: "Caffeine chemical structure",
    symptomHooks: ["coffee afternoon crash", "caffeine sleep", "wait 90 minutes coffee"],
  },
  {
    slug: "deep-work-systems-for-neurodivergent-builders",
    title: "Focus Architecture for ADHD & Fast-Brain Builders: Body Doubling, External Timers & Dopamine Menus",
    sectionId: "motivation-focus",
    wing: "mind",
    youtubeQuery: "adhd focus strategies body doubling neuroscience dr k",
    pubmedQuery: "adult ADHD nonpharmacological executive function CBT behavioral strategies",
    wikimediaQuery: "Timer desk workspace",
    symptomHooks: ["adhd focus tips", "body doubling", "time blindness", "hyperfocus"],
  },
];

export function mergeHealthAtlasEntries(
  dynamicEntries: readonly HealthAtlasEntry[] = [],
): HealthAtlasEntry[] {
  const bySlug = new Map<string, HealthAtlasEntry>();
  for (const e of FLAGSHIP_HEALTH_ENTRIES) bySlug.set(e.slug, e);
  for (const d of dynamicEntries) {
    if (!bySlug.has(d.slug)) bySlug.set(d.slug, d);
  }
  return [...bySlug.values()];
}

export interface TruthScorecardCounts {
  supported: number;
  overhyped: number;
  mythsAndUnproven: number;
}

/** Compute Concept 5 stamped Truth Scorecard counters from audited viral claims. */
export function computeTruthScorecard(
  claims: readonly HealthAtlasEntry["viralAudit"]["claims"][number][],
): TruthScorecardCounts {
  let supported = 0;
  let overhyped = 0;
  let mythsAndUnproven = 0;
  for (const c of claims) {
    if (c.verdict === "Supported") supported += 1;
    else if (c.verdict === "Nuanced / Overhyped") overhyped += 1;
    else mythsAndUnproven += 1;
  }
  return { supported, overhyped, mythsAndUnproven };
}

export function findHealthEntryBySlug(
  slug: string,
  dynamicEntries: readonly HealthAtlasEntry[] = [],
): HealthAtlasEntry | undefined {
  const normalized = slug.trim().toLowerCase();
  return mergeHealthAtlasEntries(dynamicEntries).find((e) => e.slug === normalized);
}

export interface HealthSearchHit {
  entry: HealthAtlasEntry;
  score: number;
  matchedTerms: string[];
}

/**
 * Deterministic symptom, exposure, viral-claim, and performance matcher.
 * Ranks entries by exact keyword phrases, symptom tags, likelihood triggers,
 * viral claims, and body copy.
 */
export function searchHealthDictionary(
  entries: readonly HealthAtlasEntry[],
  query: string,
  filters?: { wing?: HealthWing | "all"; sectionId?: HealthSectionId | "all" },
): HealthSearchHit[] {
  const filtered = entries.filter((e) => {
    if (filters?.wing && filters.wing !== "all" && e.wing !== filters.wing) return false;
    if (filters?.sectionId && filters.sectionId !== "all" && e.sectionId !== filters.sectionId) {
      return false;
    }
    return true;
  });

  const clean = query.trim().toLowerCase();
  if (!clean) {
    return filtered.map((entry) => ({ entry, score: 1, matchedTerms: [] }));
  }

  const tokens = clean
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2);

  const hits: HealthSearchHit[] = [];

  for (const entry of filtered) {
    let score = 0;
    const matched = new Set<string>();

    const titleLower = entry.title.toLowerCase();
    const subLower = entry.subtitle.toLowerCase();
    const keywordsLower = entry.symptomKeywords.map((k) => k.toLowerCase());
    const triggersLower = entry.likelihoodMatrix.bands
      .flatMap((b) => [b.label, b.explanation, ...b.triggersAndClues])
      .join(" ")
      .toLowerCase();
    const claimsLower = entry.viralAudit.claims
      .map((c) => `${c.claim} ${c.critique}`)
      .join(" ")
      .toLowerCase();
    const bodyLower = entry.ourUnderstanding.join(" ").toLowerCase();

    if (titleLower.includes(clean)) {
      score += 35;
      matched.add(clean);
    }
    for (const kw of keywordsLower) {
      if (kw.includes(clean) || clean.includes(kw)) {
        score += 30;
        matched.add(kw);
      }
    }

    for (const tok of tokens) {
      if (titleLower.includes(tok)) {
        score += 12;
        matched.add(tok);
      }
      if (keywordsLower.some((k) => k.includes(tok))) {
        score += 10;
        matched.add(tok);
      }
      if (subLower.includes(tok)) {
        score += 6;
        matched.add(tok);
      }
      if (triggersLower.includes(tok)) {
        score += 5;
        matched.add(tok);
      }
      if (claimsLower.includes(tok)) {
        score += 4;
        matched.add(tok);
      }
      if (bodyLower.includes(tok)) {
        score += 2;
      }
    }

    if (score > 0) {
      hits.push({ entry, score, matchedTerms: [...matched].slice(0, 5) });
    }
  }

  return hits.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
}
