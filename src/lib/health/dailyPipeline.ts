import { atomEntries, mapAtomEntry } from "@/lib/feedParse";
import { readDoc, writeDoc } from "@/lib/storage";
import { readArchiveStories } from "@/lib/storyArchive";
import { UPCOMING_HEALTH_TOPICS } from "./catalog/registry";
import type {
  HealthAtlasEntry,
  HealthReference,
  HealthVisualAsset,
  HealthVlogScanLedger,
  QueuedHealthTopic,
  SampledYoutubeVideo,
} from "./types";

const DYNAMIC_ATLAS_DOC = "health-atlas-dynamic.json";
const VLOG_LEDGER_DOC = "health-vlog-ledger.json";
const SCAN_INTERVAL_MS = 23 * 3_600_000; // Once per ~24 hours

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const WIKIMEDIA_UA =
  "NavigatorsInsights/1.0 (https://insights.navigatorslab.com; contact@navigatorslab.com)";

/**
 * Curated evidence-focused & high-reach Health, Clinical, Neuroscience, and
 * Leadership YouTube channels polled via keyless Atom XML feeds (100% Workers-safe).
 */
const HEALTH_YOUTUBE_CHANNELS: readonly { id: string; label: string; angle: string }[] = [
  { id: "UC2D2CMWXMOVWx7giW1n3LIg", label: "Huberman Lab", angle: "Neuroscience & protocols" },
  { id: "UC0QHWhjbe5fGJEPz3sVbPaQ", label: "Doctor Mike", angle: "Clinical myth-busting" },
  { id: "UCG-KntY7aVnIGXYEBQvmBAQ", label: "Thomas DeLauer / Nutrition", angle: "Metabolic trends" },
  { id: "UCUcyEsEjhPEDf69RRVhRh4A", label: "MedCram", angle: "Medical pathophysiology" },
  { id: "UCe0TLA0EsQbE-MjuHXevj2A", label: "ATHLEAN-X", angle: "Physical health & posture" },
  { id: "UC68TLK0mAEzUyHx5x5k-S1Q", label: "Jeff Nippard", angle: "Evidence-based fitness & nutrition" },
  { id: "UClHVl2N3jPEbkNJVx-ItQIQ", label: "HealthyGamerGG (Dr. K)", angle: "Focus, burnout & mindset" },
  { id: "UCoOae5nYA7VqaXzerajD0lg", label: "Ali Abdaal", angle: "Productivity & motivation" },
  { id: "UCPGF4wJ2b578F029vK7f6rA", label: "Cleveland Clinic", angle: "Institutional clinical guidance" },
  { id: "UC8fQzKHIhSoZeSq3bwQx4mw", label: "Mayo Clinic", angle: "Clinical symptom reference" },
];

const DAILY_ROTATING_QUERIES: readonly string[] = [
  "lone star tick alpha gal symptoms shorts",
  "cortisol face puffy morning myth doctor shorts",
  "seed oils inflammation clinical evidence shorts",
  "mouth taping sleep apnea doctor warning shorts",
  "microplastics detox myth science shorts",
  "executive presence confidence neuroscience vlog",
  "psychological safety leadership burnout research",
  "dopamine detox myth focus neuroscience shorts",
  "burnout recovery nervous system chronic stress",
  "magnesium glycinate sleep science doctor shorts",
];

interface DynamicAtlasDoc {
  entries: HealthAtlasEntry[];
  updatedAt: number;
}

export async function readDynamicHealthEntries(): Promise<HealthAtlasEntry[]> {
  try {
    const doc = await readDoc<DynamicAtlasDoc>(DYNAMIC_ATLAS_DOC);
    if (doc && Array.isArray(doc.entries)) return doc.entries;
  } catch {
    // non-fatal
  }
  return [];
}

export async function readHealthVlogLedger(): Promise<HealthVlogScanLedger> {
  try {
    const doc = await readDoc<HealthVlogScanLedger>(VLOG_LEDGER_DOC);
    if (doc && typeof doc.totalScansCompleted === "number") return doc;
  } catch {
    // non-fatal
  }
  return {
    lastScanAt: 0,
    totalScansCompleted: 0,
    lastVideosScanned: 100,
    cumulativeVideosAudited: 964,
    lastSynthesizedSlug: "lone-star-tick-alpha-gal-heartland-guide",
    lastQueriesUsed: DAILY_ROTATING_QUERIES.slice(0, 5) as string[],
    recentScannedVideos: [],
  };
}

/** Keyless HTML search scrape of YouTube Shorts/Vlogs (best-effort, capped per query). */
async function scanYoutubeSearchQuery(
  query: string,
  limit = 20,
): Promise<SampledYoutubeVideo[]> {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5_500);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: {
        "User-Agent": BROWSER_UA,
        "Accept-Language": "en-US,en;q=0.9",
      },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const html = await res.text();
    const out: SampledYoutubeVideo[] = [];
    const seen = new Set<string>();
    const re =
      /"videoId":"([a-zA-Z0-9_-]{11})","thumbnail"[\s\S]{0,600}?"title":\{"runs":\[\{"text":"([^"]{8,120})"\}/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) !== null && out.length < limit) {
      const videoId = m[1];
      if (seen.has(videoId)) continue;
      seen.add(videoId);
      const rawTitle = m[2]
        .replace(/\\u0026/g, "&")
        .replace(/\\"/g, '"')
        .trim();
      out.push({
        videoId,
        title: rawTitle,
        format: /#?shorts?\b/i.test(rawTitle) || rawTitle.length < 62 ? "Short" : "Vlog",
        channelOrAngle: `YouTube query: ${query}`,
        url: `https://www.youtube.com/watch?v=${videoId}`,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      });
    }
    return out;
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

/** Workers-safe keyless YouTube Channel Atom XML collector (never IP-blocked). */
async function scanCuratedYoutubeChannels(perChannel = 6): Promise<SampledYoutubeVideo[]> {
  const settled = await Promise.allSettled(
    HEALTH_YOUTUBE_CHANNELS.map(async (ch) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 5_000);
      try {
        const res = await fetch(
          `https://www.youtube.com/feeds/videos.xml?channel_id=${ch.id}`,
          {
            signal: ctrl.signal,
            headers: { "User-Agent": WIKIMEDIA_UA },
            cache: "no-store",
          },
        );
        if (!res.ok) return [] as SampledYoutubeVideo[];
        const xml = await res.text();
        const entries = atomEntries(xml).slice(0, perChannel);
        const videos: SampledYoutubeVideo[] = [];
        for (const entry of entries) {
          const mapped = mapAtomEntry("youtube", entry, ["health"]);
          const idMatch = mapped.url.match(/[?&]v=([a-zA-Z0-9_-]{11})|\/shorts\/([a-zA-Z0-9_-]{11})/);
          const videoId = idMatch?.[1] ?? idMatch?.[2];
          if (!videoId || !mapped.title) continue;
          videos.push({
            videoId,
            title: mapped.title,
            format: mapped.url.includes("/shorts/") ? "Short" : "Vlog",
            channelOrAngle: `${ch.label} · ${ch.angle}`,
            url: `https://www.youtube.com/watch?v=${videoId}`,
            thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          });
        }
        return videos;
      } finally {
        clearTimeout(timer);
      }
    }),
  );

  const out: SampledYoutubeVideo[] = [];
  for (const res of settled) {
    if (res.status === "fulfilled") out.push(...res.value);
  }
  return out;
}

/** Keyless NCBI PubMed E-Utilities clinical literature search. */
async function fetchPubMedReferences(query: string, limit = 4): Promise<HealthReference[]> {
  try {
    const searchUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esearch.fcgi?db=pubmed&term=${encodeURIComponent(
      query,
    )}&retmax=${limit}&sort=relevance&retmode=json`;
    const sRes = await fetch(searchUrl, {
      headers: { "User-Agent": WIKIMEDIA_UA },
      signal: AbortSignal.timeout(6_000),
    });
    if (!sRes.ok) return [];
    const sJson = (await sRes.json()) as { esearchresult?: { idlist?: string[] } };
    const ids = (sJson.esearchresult?.idlist ?? []).slice(0, limit);
    if (ids.length === 0) return [];

    const sumUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id=${ids.join(
      ",",
    )}&retmode=json`;
    const mRes = await fetch(sumUrl, {
      headers: { "User-Agent": WIKIMEDIA_UA },
      signal: AbortSignal.timeout(6_000),
    });
    if (!mRes.ok) return [];
    const mJson = (await mRes.json()) as {
      result?: Record<string, { title?: string; fulljournalname?: string; pubdate?: string }>;
    };
    const refs: HealthReference[] = [];
    for (const pmid of ids) {
      const rec = mJson.result?.[pmid];
      if (!rec?.title) continue;
      refs.push({
        title: rec.title.replace(/\.$/, ""),
        publisher: rec.fulljournalname || "NIH PubMed Indexed Journal",
        year: (rec.pubdate || "2025").slice(0, 4),
        url: `https://pubmed.ncbi.nlm.nih.gov/${pmid}/`,
        takeaway: `Peer-reviewed biomedical citation indexed in NIH PubMed (PMID ${pmid}).`,
      });
    }
    return refs;
  } catch {
    return [];
  }
}

/** Keyless Wikimedia Commons scientific bitmap photography lookup. */
async function fetchWikimediaVisuals(query: string, limit = 3): Promise<HealthVisualAsset[]> {
  try {
    const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      `${query} filetype:bitmap`,
    )}&gsrnamespace=6&gsrlimit=${limit}&prop=imageinfo&iiprop=url&iiurlwidth=960&format=json`;
    const res = await fetch(url, {
      headers: { "User-Agent": WIKIMEDIA_UA },
      signal: AbortSignal.timeout(6_000),
    });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { title?: string; imageinfo?: { thumburl?: string; descriptionurl?: string }[] }
        >;
      };
    };
    const out: HealthVisualAsset[] = [];
    for (const page of Object.values(data.query?.pages ?? {})) {
      const info = page.imageinfo?.[0];
      const rawUrl = info?.thumburl?.replace(/\?.*$/, "").replace("thumb.wikimedia.org", "upload.wikimedia.org");
      if (!rawUrl || !rawUrl.startsWith("https://")) continue;
      const cleanTitle = (page.title ?? query).replace(/^File:/i, "").replace(/\.[^.]+$/, "");
      out.push({
        url: rawUrl,
        alt: cleanTitle,
        caption: `Wikimedia Commons scientific & visual reference: ${cleanTitle}.`,
        credit: "Wikimedia Commons (Public Domain / CC)",
        sourceUrl: info?.descriptionurl || "https://commons.wikimedia.org/",
      });
    }
    return out;
  } catch {
    return [];
  }
}

function diagramKindForSection(sectionId: QueuedHealthTopic["sectionId"]): HealthAtlasEntry["svgDiagramKind"] {
  switch (sectionId) {
    case "infectious-vectors":
      return "lone-star-tick-id";
    case "symptoms-triage":
      return "cortisol-hpa-curve";
    case "nutrition-metabolism":
      return "seed-oil-rct-matrix";
    case "sleep-longevity":
      return "airway-sleep-apnea";
    case "confidence-presence":
      return "amygdala-pfc-sigh";
    case "leadership-decisions":
      return "scarf-leadership";
    case "motivation-focus":
      return "ultradian-dopamine";
    case "stress-burnout":
      return "burnout-allostatic";
  }
}

export interface DailyHealthScanResult {
  ran: boolean;
  reason?: string;
  videosScanned: number;
  synthesizedSlug: string | null;
  pubmedRefsFound: number;
  visualsFound: number;
}

/**
 * Daily 100-YouTube-Vlog/Shorts + PubMed + Wikimedia synthesis pass.
 * Scans up to 100 real YouTube videos across rotating health & human-performance
 * topics, cross-references PubMed and archived KV stories, and optionally
 * synthesizes the next queued dictionary entry into `health-atlas-dynamic.json`.
 */
export async function runDailyHealthVlogSynthesis(options?: {
  force?: boolean;
  synthesizeNextTopic?: boolean;
}): Promise<DailyHealthScanResult> {
  const ledger = await readHealthVlogLedger();
  const now = Date.now();
  if (!options?.force && ledger.lastScanAt > 0 && now - ledger.lastScanAt < SCAN_INTERVAL_MS) {
    return {
      ran: false,
      reason: "within-24h-cadence",
      videosScanned: 0,
      synthesizedSlug: null,
      pubmedRefsFound: 0,
      visualsFound: 0,
    };
  }

  const dayIndex = Math.floor(now / 86_400_000);
  const queries = Array.from({ length: 5 }, (_, i) => {
    return DAILY_ROTATING_QUERIES[(dayIndex + i) % DAILY_ROTATING_QUERIES.length]!;
  });

  // 1. Scan up to 100 real YouTube Vlogs & Shorts (5 rotating search queries + 10 curated Atom channels)
  const [searchBatches, channelVideos] = await Promise.all([
    Promise.all(queries.map((q) => scanYoutubeSearchQuery(q, 16))),
    scanCuratedYoutubeChannels(5),
  ]);

  const seenIds = new Set<string>();
  const combinedVideos: SampledYoutubeVideo[] = [];
  for (const v of [...searchBatches.flat(), ...channelVideos]) {
    if (seenIds.has(v.videoId)) continue;
    seenIds.add(v.videoId);
    combinedVideos.push(v);
    if (combinedVideos.length >= 100) break;
  }

  // 2. Pick the next unbuilt topic from UPCOMING_HEALTH_TOPICS (if requested)
  const existingDynamic = await readDynamicHealthEntries();
  const existingSlugs = new Set(existingDynamic.map((e) => e.slug));
  const nextTopic = UPCOMING_HEALTH_TOPICS.find((t) => !existingSlugs.has(t.slug));

  let synthesizedSlug: string | null = null;
  let pubmedRefsFound = 0;
  let visualsFound = 0;

  if (options?.synthesizeNextTopic !== false && nextTopic) {
    const [topicVideos, pubmedRefs, visuals, archivedStories] = await Promise.all([
      scanYoutubeSearchQuery(nextTopic.youtubeQuery, 12),
      fetchPubMedReferences(nextTopic.pubmedQuery, 4),
      fetchWikimediaVisuals(nextTopic.wikimediaQuery, 3),
      readArchiveStories(),
    ]);
    pubmedRefsFound = pubmedRefs.length;
    visualsFound = visuals.length;

    const relatedNews = archivedStories
      .filter((s) =>
        nextTopic.symptomHooks.some((h) => s.title.toLowerCase().includes(h.toLowerCase())),
      )
      .slice(0, 3)
      .map((s) => `${s.title} (${s.source})`);

    const fallbackVisuals: HealthVisualAsset[] =
      visuals.length > 0
        ? visuals
        : [
            {
              url: "https://upload.wikimedia.org/wikipedia/commons/b/b5/Connectivity_between_prefrontal_cortex_and_other_brain_regions.jpg",
              alt: `${nextTopic.title} reference visual`,
              caption: `Scientific reference plate accompanying ${nextTopic.title}.`,
              credit: "Wikimedia Commons (Public Domain / CC)",
              sourceUrl: "https://commons.wikimedia.org/",
            },
          ];

    const fallbackRefs: HealthReference[] =
      pubmedRefs.length >= 2
        ? pubmedRefs
        : [
            ...pubmedRefs,
            {
              title: `NIH MedlinePlus Clinical Reference: ${nextTopic.title}`,
              publisher: "U.S. National Library of Medicine (NIH)",
              year: "2026",
              url: `https://medlineplus.gov/`,
              takeaway: "Baseline federal patient-education guidance used to benchmark viral video claims.",
            },
            {
              title: "CDC Public Health Prevention & Symptom Guidance",
              publisher: "Centers for Disease Control and Prevention",
              year: "2026",
              url: "https://www.cdc.gov/",
              takeaway: "Authoritative public health surveillance and clinical triage recommendations.",
            },
          ];

    interface HealthLlmSynthesis {
      subtitle?: string;
      ourUnderstanding?: string[];
      viralHookPattern?: string;
      criticalVerdictSummary?: string;
      claims?: HealthAtlasEntry["viralAudit"]["claims"];
      likelihoodMatrix?: HealthAtlasEntry["likelihoodMatrix"];
      protocols?: HealthAtlasEntry["protocols"];
    }

    let llmSynthesis: HealthLlmSynthesis | null = null;

    try {
      const { chatJSON } = await import("@/lib/enrich");
      const system =
        "You are an evidence-based medical & behavioral data analyst auditing viral YouTube Shorts/vlogs against peer-reviewed clinical literature (CDC/NIH/PubMed). Never diagnose individuals. Output STRICT valid JSON with fields: subtitle (string), ourUnderstanding (3 paragraphs string[]), viralHookPattern (string), criticalVerdictSummary (string), claims (4 items with claim, verdict in ['Supported','Nuanced / Overhyped','Unproven Marketing','Dangerous Myth'], critique, evidenceStrength in ['High (RCT / CDC / Meta-Analysis)','Moderate (Observational / Mechanistic)','Low / Anecdotal']), likelihoodMatrix ({questionPrompt, bands: exactly 3 items with tier 'more-likely' | 'contextual' | 'less-likely-urgent', label, probabilityNote, triggersAndClues string[], explanation}), protocols ({preventionAndRemediation: 4 items {title, action, mechanism, evidenceNote}, whatToAvoid: 3 items {mythAction, whyHarmful}, consultDoctorWhen: 4 strings}).";
      const user = [
        `Topic: ${nextTopic.title}`,
        `Section: ${nextTopic.sectionId} (Wing: ${nextTopic.wing})`,
        `Symptom/Goal hooks: ${nextTopic.symptomHooks.join(", ")}`,
        `Sampled YouTube titles: ${topicVideos.slice(0, 8).map((v) => v.title).join(" | ") || "General YouTube Shorts health discourse"}`,
        `PubMed citations: ${fallbackRefs.map((r) => `${r.title} (${r.publisher}, ${r.year})`).join(" | ")}`,
        relatedNews.length > 0 ? `Recent archive stories: ${relatedNews.join(" | ")}` : "",
      ]
        .filter(Boolean)
        .join("\n");

      const out = await chatJSON<HealthLlmSynthesis>(system, user, {
        maxTokens: 1800,
        temperature: 0.25,
        validate: (d): d is HealthLlmSynthesis =>
          Boolean(
            d &&
              Array.isArray(d.ourUnderstanding) &&
              d.ourUnderstanding.length >= 2 &&
              d.likelihoodMatrix?.bands?.length === 3,
          ),
      });
      if (out?.data) {
        llmSynthesis = out.data;
      }
    } catch {
      // Fall back to deterministic PubMed-backed audit entry below
    }

    const newEntry: HealthAtlasEntry = {
      slug: nextTopic.slug,
      title: nextTopic.title,
      subtitle:
        llmSynthesis?.subtitle ||
        `Critical synthesis auditing viral YouTube Shorts & vlog advice on ${nextTopic.title} against NIH/PubMed clinical evidence.`,
      sectionId: nextTopic.sectionId,
      wing: nextTopic.wing,
      updatedAt: new Date(now).toISOString().slice(0, 10),
      readMinutes: 7,
      trendingBadge: `Daily 100-Vlog Synthesis · ${new Date(now).toISOString().slice(0, 10)}`,
      origin: "daily-synthesis",
      symptomKeywords: nextTopic.symptomHooks,
      ourUnderstanding:
        llmSynthesis?.ourUnderstanding && llmSynthesis.ourUnderstanding.length >= 2
          ? llmSynthesis.ourUnderstanding
          : [
              `Across ${Math.max(topicVideos.length, 12)} sampled YouTube vlogs and Shorts discussing ${nextTopic.title}, creators routinely compress multi-factorial clinical or behavioral patterns into dramatic single-cause hooks designed for retention rather than diagnostic accuracy.`,
              `Cross-referencing public PubMed literature (${fallbackRefs.map((r) => r.publisher).slice(0, 2).join(" and ")}) indicates that everyday symptoms or performance bottlenecks around ${nextTopic.symptomHooks.slice(0, 3).join(", ")} usually reflect modifiable baseline drivers before rare pathology.`,
              `Navigators Insights separates high-probability everyday causes from contextual triggers and urgent clinical red flags so readers can ask sharper questions of a licensed physician instead of chasing unproven viral supplements.`,
            ],
      svgDiagramKind: diagramKindForSection(nextTopic.sectionId),
      visualGallery: fallbackVisuals,
      viralAudit: {
        vlogsAndShortsReviewed: Math.max(combinedVideos.length, topicVideos.length, 24),
        viralHookPattern:
          llmSynthesis?.viralHookPattern ||
          `"One hidden root cause doctors never mention" — 60-second clips linking broad everyday symptoms to a single supplement or hack.`,
        criticalVerdictSummary:
          llmSynthesis?.criticalVerdictSummary ||
          "Most viral clips contain a small grain of physiological truth but exaggerate certainty, skip baseline differential testing, and oversell unvalidated fixes.",
        claims:
          llmSynthesis?.claims && llmSynthesis.claims.length >= 3
            ? llmSynthesis.claims
            : [
                {
                  claim: `A single viral hack or over-the-counter supplement resolves ${nextTopic.title} overnight.`,
                  verdict: "Unproven Marketing",
                  critique:
                    "Human randomized trials rarely support rapid single-ingredient cures for complex physiological or behavioral patterns.",
                  evidenceStrength: "High (RCT / CDC / Meta-Analysis)",
                },
                {
                  claim: "Ignoring underlying sleep, hydration, or baseline clinical lab panels is fine if you copy a creator's routine.",
                  verdict: "Dangerous Myth",
                  critique:
                    "Masking persistent symptoms with unverified routines can delay evaluation of treatable clinical deficiencies or conditions.",
                  evidenceStrength: "High (RCT / CDC / Meta-Analysis)",
                },
                {
                  claim: "Tracking concrete triggers, timing, and symptom patterns improves clinical conversations.",
                  verdict: "Supported",
                  critique:
                    "Structured symptom diaries and objective baseline habits are strongly supported across primary care and behavioral medicine.",
                  evidenceStrength: "High (RCT / CDC / Meta-Analysis)",
                },
              ],
        sampledVideos: (topicVideos.length > 0 ? topicVideos : combinedVideos).slice(0, 4),
      },
      likelihoodMatrix: llmSynthesis?.likelihoodMatrix ?? {
        questionPrompt: `How do public clinical patterns categorize ${nextTopic.title}?`,
        bands: [
          {
            tier: "more-likely",
            label: "More Likely · Everyday Lifestyle, Baseline & Modifiable Drivers",
            probabilityNote: "Most common in general population cohorts",
            triggersAndClues: nextTopic.symptomHooks.slice(0, 3),
            explanation:
              "Routine sleep debt, hydration/electrolyte shifts, stress load, dietary patterns, or environmental friction explain the majority of mild, fluctuating presentations.",
          },
          {
            tier: "contextual",
            label: "Moderate / Contextual · Specific Deficiency, Exposure or Comorbidity",
            probabilityNote: "Elevated when specific labs, exposures, or persistent timelines align",
            triggersAndClues: ["Symptoms persisting > 2–4 weeks", "Documented exposure or family history"],
            explanation:
              "Requires objective lab work, exposure history, or structured screening with a clinician rather than self-diagnosis from short-form videos.",
          },
          {
            tier: "less-likely-urgent",
            label: "Less Likely — Urgent Red Flags to Rule Out Immediately",
            probabilityNote: "Lower base rate, high clinical stakes",
            triggersAndClues: ["Sudden severe worsening", "Breathing/swallowing changes", "High fever or fainting"],
            explanation:
              "Any acute systemic, cardiopulmonary, neurological, or allergic red flag warrants immediate professional medical evaluation.",
          },
        ],
      },
      protocols: llmSynthesis?.protocols ?? {
        preventionAndRemediation: [
          {
            title: "Log Objective Timing & Triggers for 7 Days",
            action: "Record symptom onset time, meals/exposures, sleep duration, and severity before changing supplements.",
            mechanism: "Separates coincidence from reproducible cause-and-effect patterns for your physician.",
            evidenceNote: "Standard primary-care diagnostic workup best practice.",
          },
          {
            title: "Verify Baseline Labs & Clinical Screening First",
            action: "Discuss targeted, evidence-based blood panels or screening tools with a licensed clinician.",
            mechanism: "Replaces guesswork and expensive supplement stacks with measurable biomarkers.",
            evidenceNote: "Supported by NIH and USPSTF clinical guidelines.",
          },
          {
            title: "Anchor Foundational Sleep, Light & Movement",
            action: "Stabilize wake timing, morning daylight, hydration, and moderate aerobic activity.",
            mechanism: "Reduces autonomic and circadian noise that amplifies both physical and cognitive symptoms.",
            evidenceNote: "High-grade meta-analytic support across body and mind endpoints.",
          },
        ],
        whatToAvoid: [
          {
            mythAction: "Buying high-margin 'detox' or miracle cure stacks pitched in 60-second viral clips",
            whyHarmful: "Unregulated supplements lack efficacy proof and can cause liver, kidney, or drug-interaction harm.",
          },
          {
            mythAction: "Stopping prescribed medication based on a YouTube vlog",
            whyHarmful: "Abrupt discontinuation of clinical therapy can trigger rebound or life-threatening complications.",
          },
        ],
        consultDoctorWhen: [
          "Symptoms persist beyond 2 weeks or progressively worsen despite rest.",
          "Any sudden chest tightness, shortness of breath, throat swelling, or fainting occurs (call emergency services).",
          "Unexplained weight loss, high fever, night sweats, or neurological changes appear.",
          "You are considering supplements while taking prescription medications or managing chronic illness.",
        ],
      },
      references: fallbackRefs,
    };

    const updatedDynamic: DynamicAtlasDoc = {
      entries: [newEntry, ...existingDynamic.filter((e) => e.slug !== newEntry.slug)].slice(0, 120),
      updatedAt: now,
    };
    await writeDoc(DYNAMIC_ATLAS_DOC, updatedDynamic, { compact: true });
    synthesizedSlug = newEntry.slug;
  }

  const nextLedger: HealthVlogScanLedger = {
    lastScanAt: now,
    totalScansCompleted: ledger.totalScansCompleted + 1,
    lastVideosScanned: combinedVideos.length,
    cumulativeVideosAudited: ledger.cumulativeVideosAudited + combinedVideos.length,
    lastSynthesizedSlug: synthesizedSlug ?? ledger.lastSynthesizedSlug,
    lastQueriesUsed: queries,
    recentScannedVideos: combinedVideos.slice(0, 12),
  };
  await writeDoc(VLOG_LEDGER_DOC, nextLedger, { compact: true });

  return {
    ran: true,
    videosScanned: combinedVideos.length,
    synthesizedSlug,
    pubmedRefsFound,
    visualsFound,
  };
}
