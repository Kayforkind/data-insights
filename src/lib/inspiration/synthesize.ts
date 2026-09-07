import type {
  InspirationPerson,
  InspiredIdea,
  LeaderPrediction,
  LearningForecast,
  PersonCommentary,
  PersonDossier,
  PersonFinding,
  PersonLink,
  PersonQuote,
  PersonVideo,
  ProviderCoverage,
} from "./types";
import { chatJSON, HOUSE_VOICE } from "../enrich";
import { RECENT_WINDOW_DAYS } from "./research";
import type { StudioIdea } from "./wing";

/**
 * Dossier synthesis: turns raw findings from the research engine into a
 * structured, inspiring profile in our own words. Uses the same free-provider
 * LLM chain as the assessment engine (chatJSON) with a strict quality gate;
 * falls back to a deterministic dossier assembled from the findings when the
 * whole provider chain fails, so the pipeline never breaks.
 *
 * Honesty rules encoded here:
 * - videoStudy/sourceCoverage count what providers actually returned — never
 *   a claim that videos were "watched" beyond the evidence records.
 * - The fallback dossier says so via model: "deterministic".
 * - Every finding-based fact is capped; we never republish long source text.
 */

const SYSTEM_PROMPT = [
  "You are a veteran magazine profile writer — think a long feature in a serious publication, not a wiki summary. You write with sourcing discipline: every claim traces to the findings provided.",
  HOUSE_VOICE,
  "Given research findings about a person, respond with ONLY compact JSON (no markdown fences):",
  '{"tagline": "6-10 word editorial line - concrete, not adjectives", "whyInspiring": "2-3 sentences, opening on the most specific fact in the findings",',
  '{"tagline": "6-10 word editorial line", "whyInspiring": "2-3 sentences",',
  '"story": ["3-5 narrative paragraphs"], "achievements": ["4-6 concrete milestones"],',
  '"quotes": [{"text": "...", "context": "where/when it was said"}],',
  '"predictions": ["notable public calls the person made"],',
  '"predictionLedger": [{"claim": "...", "madeWhen": "...", "status": "open|emerging|supported|mixed|missed", "evidence": "what supports or contradicts it"}],',
  '"learningForecasts": [{"title": "...", "forecast": "...", "learnedFrom": "the pattern we learned it from", "signals": ["watch-signal words"], "horizon": "e.g. 6-18 months", "confidence": 0.5}],',
  '"lessons": ["2-3 lessons for builders"], "recentSignals": ["3-5 one-line current signals"],',
  '"whatToWatch": ["2-3 concrete things to watch next"],',
  '"ideas": [{"title": "...", "problem": "the specific problem removed", "inspiredBy": "which element of the person sparked it", "description": "...", "format": "product|tool|essay|event|dataset", "risks": "..."}]}',
  "Paraphrase findings — never copy verbatim passages from sources.",
  "Confidence is 0-1 and must reflect the evidence actually provided.",
].join(" ");

interface DossierDraft {
  tagline?: string;
  whyInspiring?: string;
  story?: string[];
  achievements?: string[];
  quotes?: { text?: string; context?: string }[];
  predictions?: string[];
  predictionLedger?: { claim?: string; madeWhen?: string; status?: string; evidence?: string; sourceUrl?: string }[];
  learningForecasts?: {
    title?: string; forecast?: string; learnedFrom?: string;
    signals?: string[]; horizon?: string; confidence?: number;
  }[];
  lessons?: string[];
  recentSignals?: string[];
  whatToWatch?: string[];
  ideas?: { title?: string; problem?: string; inspiredBy?: string; description?: string; format?: string; risks?: string }[];
}

const LEDGER_STATUS = new Set(["open", "emerging", "supported", "mixed", "missed"]);
const cap = (value: string, max: number): string => value.replace(/\s+/g, " ").trim().slice(0, max);

function draftValidate(d: Partial<DossierDraft>): boolean {
  return (
    typeof d.tagline === "string" && d.tagline.length > 3 &&
    typeof d.whyInspiring === "string" && d.whyInspiring.length > 20 &&
    Array.isArray(d.story) && d.story.length >= 2 &&
    Array.isArray(d.achievements) && d.achievements.length >= 2
  );
}

// ---------------------------------------------------------------------------
// Deterministic helpers — used by both the LLM merge and the full fallback
// ---------------------------------------------------------------------------

function recentFindings(findings: PersonFinding[], now: number): PersonFinding[] {
  return findings
    .filter((f) => f.publishedAt > now - RECENT_WINDOW_DAYS * 86_400_000 && f.publishedAt <= now)
    .sort((a, b) => b.publishedAt - a.publishedAt);
}

function videosFrom(findings: PersonFinding[]): PersonVideo[] {
  const out: PersonVideo[] = [];
  const seen = new Set<string>();
  for (const f of findings) {
    if (!f.videoId || seen.has(f.videoId)) continue;
    if (f.source !== "youtube" && f.source !== "youtube-transcript") continue;
    seen.add(f.videoId);
    out.push({
      videoId: f.videoId,
      title: cap(f.title.replace(/ · (caption notes|audience response)$/, ""), 180),
      channel: f.channel,
      url: `https://www.youtube.com/watch?v=${f.videoId}`,
      publishedAt: f.publishedAt,
      views: f.score,
      method: f.method,
    });
  }
  return out.slice(0, 12);
}

function commentaryFrom(findings: PersonFinding[]): PersonCommentary[] {
  return findings
    .filter((f) => f.source === "youtube-commentary" && (f.snippet?.length ?? 0) >= 8)
    .slice(0, 18)
    .map((f) => ({
      author: f.author ?? "YouTube viewer",
      text: cap(f.snippet ?? "", 300),
      score: f.score,
      videoTitle: f.title.replace(/ · audience response$/, ""),
      videoId: f.videoId,
      url: f.url,
      publishedAt: f.publishedAt,
      method: f.method,
    }));
}

function linksFrom(findings: PersonFinding[], name: string): PersonLink[] {
  const links: PersonLink[] = [];
  const seen = new Set<string>();
  const push = (link: PersonLink): void => {
    if (!seen.has(link.url)) {
      seen.add(link.url);
      links.push(link);
    }
  };
  for (const f of findings) {
    if (f.source === "youtube-channel" && f.url) {
      push({ kind: "youtube", label: f.channel ?? "YouTube channel", url: f.url });
    }
    const url = f.url;
    if (!url) continue;
    if (/^https?:\/\/(www\.)?(twitter\.com|x\.com)\//i.test(url) && f.source !== "youtube-commentary") {
      push({ kind: "twitter", label: "Public voice on X", url });
    }
  }
  // The person's likely own web presence: a web-discovery hit whose domain
  // resembles their name is their site far more often than coverage of them.
  const key = name.toLowerCase().replace(/[^a-z]/g, "");
  for (const f of findings) {
    if (f.source !== "web" || !f.url) continue;
    try {
      const host = new URL(f.url).hostname.replace(/^www\./, "");
      const bare = host.split(".")[0].toLowerCase().replace(/[^a-z]/g, "");
      if (bare.length >= 4 && (bare.includes(key) || key.includes(bare))) {
        push({ kind: "site", label: `${host} (likely own site)`, url: f.url });
      }
    } catch {
      // skip malformed URLs
    }
  }
  return links.slice(0, 6);
}

function videoStudyFrom(findings: PersonFinding[]): PersonDossier["videoStudy"] {
  const videos = new Set<string>();
  const captions = new Set<string>();
  const comments = new Set<string>();
  const methods = new Set<string>();
  let browserUsed = false;
  for (const f of findings) {
    if (!f.videoId) continue;
    if (f.source === "youtube") videos.add(f.videoId);
    if (f.source === "youtube-transcript") { videos.add(f.videoId); captions.add(f.videoId); }
    if (f.source === "youtube-commentary") { videos.add(f.videoId); comments.add(f.videoId); }
    if (f.method) methods.add(f.method);
    if (f.method === "opencli-browser") browserUsed = true;
  }
  let metadataOnly = 0;
  for (const id of videos) if (!captions.has(id) && !comments.has(id)) metadataOnly += 1;
  return {
    videosFound: videos.size,
    captionsRead: captions.size,
    commentsRead: comments.size,
    metadataOnlyVideos: metadataOnly,
    methods: [...methods],
    browserUsed,
  };
}

function coverageFrom(findings: PersonFinding[], family: string[]): ProviderCoverage & { findings: number } {
  const inFamily = findings.filter((f) => family.includes(f.source));
  const methods = [...new Set(inFamily.map((f) => f.method).filter((m) => m !== undefined))].map(String);
  const configured = family.some((s) => inFamily.some((f) => f.source === s && f.method && f.method !== "keyless" && f.method !== "piped"));
  const status: ProviderCoverage["status"] = inFamily.length > 0 ? "returned" : "no-result";
  const counts: { findings: number } = { findings: inFamily.length };
  return { status, methods, configured: configured ? family : [], ...counts };
}

type YoutubeCoverage = PersonDossier["sourceCoverage"]["youtube"];
type RedditCoverage = PersonDossier["sourceCoverage"]["reddit"];
type XCoverage = PersonDossier["sourceCoverage"]["x"];

function youtubeCoverageFrom(findings: PersonFinding[]): YoutubeCoverage {
  const inFamily = findings.filter((f) => ["youtube", "youtube-channel", "youtube-transcript", "youtube-commentary"].includes(f.source));
  const base = coverageFrom(findings, ["youtube", "youtube-channel", "youtube-transcript", "youtube-commentary"]);
  const ids = (source: string): string[] => inFamily.filter((f) => f.source === source).map((f) => f.videoId).filter((id): id is string => !!id);
  return {
    ...base,
    videos: new Set(ids("youtube")).size,
    captions: new Set(ids("youtube-transcript")).size,
    comments: new Set(ids("youtube-commentary")).size,
    metadataOnlyVideos: 0,
  };
}

function redditCoverageFrom(findings: PersonFinding[]): RedditCoverage {
  return coverageFrom(findings, ["reddit", "reddit-commentary"]) as unknown as RedditCoverage;
}

function xCoverageFrom(findings: PersonFinding[]): XCoverage {
  return coverageFrom(findings, ["x"]) as unknown as XCoverage;
}

function momentumFrom(findings: PersonFinding[], recentCount: number, now: number): number {
  // Attention estimate: recent signal volume plus engagement, capped 0-100.
  const halfLife = RECENT_WINDOW_DAYS * 86_400_000 / 2;
  let score = Math.min(45, recentCount * 3);
  for (const f of recentFindings(findings, now).slice(0, 40)) {
    const age = Math.max(0, now - f.publishedAt);
    const decay = Math.exp(-age / halfLife);
    score += Math.min(3, ((f.score ?? 0) / 200) * decay);
  }
  return Math.round(Math.min(100, score));
}

function fallbackDossier(person: InspirationPerson, now: number): PersonDossier {
  const findings = person.findings;
  const recent = recentFindings(findings, now);
  const window = { days: RECENT_WINDOW_DAYS, from: now - RECENT_WINDOW_DAYS * 86_400_000, to: now };
  const top = findings.slice(0, 8);

  return {
    tagline: person.tagline ?? `A study of ${person.name} from the public record`,
    whyInspiring: `This dossier was assembled deterministically from ${findings.length} public findings when the synthesis model was unavailable — the record stands, the narrative waits for the next research pass.`,
    story: top.slice(0, 3).map((f) => `${cap(f.title, 160)} (${f.sourceLabel}). ${cap(f.snippet ?? "", 280)}`),
    achievements: top.slice(0, 4).map((f) => cap(f.title, 140)),
    quotes: top
      .filter((f) => (f.snippet?.length ?? 0) > 40 && f.source !== "youtube-commentary")
      .slice(0, 3)
      .map((f) => ({ text: cap(f.snippet ?? "", 200), context: f.sourceLabel, sourceUrl: f.url })),
    predictions: [],
    predictionLedger: [],
    learningForecasts: recent.slice(0, 2).map((f) => ({
      title: cap(`Track where ${f.title.split(":")[0]} goes next`, 80),
      forecast: `The pattern in "${cap(f.title, 80)}" is worth watching for a follow-through signal over the next ${RECENT_WINDOW_DAYS}-day window.`,
      learnedFrom: cap(f.title, 120),
      signals: [f.sourceLabel.toLowerCase()],
      horizon: `${RECENT_WINDOW_DAYS} days`,
      confidence: 0.3,
    })),
    lessons: [],
    recentSignals: recent.slice(0, 5).map((f) => cap(f.title, 140)),
    links: linksFrom(findings, person.name),
    videos: videosFrom(findings),
    commentary: commentaryFrom(findings),
    ideas: [],
    windowDays: RECENT_WINDOW_DAYS,
    recentFindingCount: recent.length,
    researchWindow: window,
    videoStudy: videoStudyFrom(findings),
    sourceCoverage: {
      youtube: youtubeCoverageFrom(findings),
      reddit: redditCoverageFrom(findings),
      x: xCoverageFrom(findings),
      browserUsed: findings.some((f) => f.method === "opencli-browser"),
    },
    momentumScore: momentumFrom(findings, recent.length, now),
    whatToWatch: recent.slice(0, 2).map((f) => cap(`Whether "${cap(f.title, 60)}" develops a follow-through signal`, 140)),
    model: "deterministic",
    generatedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Main synthesis
// ---------------------------------------------------------------------------

export async function synthesizeDossier(person: InspirationPerson): Promise<PersonDossier> {
  const now = Date.now();
  const base = fallbackDossier(person, now);
  const findings = person.findings;

  const userPrompt = [
    `Person: ${person.name}`,
    person.note ? `Admin note: ${person.note}` : null,
    `Findings from public sources (source · title · snippet):`,
    ...findings.slice(0, 24).map((f) => `- [${f.source}] ${f.title}: ${cap(f.snippet ?? f.title, 240)}`),
  ].filter((line): line is string => !!line).join("\n");

  const out = await chatJSON<DossierDraft>(SYSTEM_PROMPT, userPrompt, {
    maxTokens: 1600,
    temperature: 0.4,
    validate: draftValidate,
  });

  if (!out) return base; // deterministic fallback, honestly labeled
  const d = out.data;
  const recent = recentFindings(findings, now);

  const ledger: LeaderPrediction[] = (d.predictionLedger ?? [])
    .filter((p): p is Required<Omit<typeof p, "sourceUrl">> & typeof p =>
      typeof p.claim === "string" && p.claim.length > 8)
    .slice(0, 6)
    .map((p) => ({
      claim: cap(p.claim ?? "", 220),
      madeWhen: p.madeWhen ? cap(p.madeWhen, 60) : undefined,
      sourceUrl: typeof p.sourceUrl === "string" ? p.sourceUrl : undefined,
      status: (LEDGER_STATUS.has(p.status ?? "") ? p.status : "open") as LeaderPrediction["status"],
      evidence: cap(p.evidence ?? "Unverified in this pass", 240),
    }));

  const forecasts: LearningForecast[] = (d.learningForecasts ?? [])
    .filter((f) => typeof f.forecast === "string" && f.forecast.length > 12)
    .slice(0, 4)
    .map((f) => ({
      title: cap(f.title ?? "Forecast", 90),
      forecast: cap(f.forecast ?? "", 320),
      learnedFrom: cap(f.learnedFrom ?? "Their public record", 160),
      signals: (f.signals ?? []).filter((s) => typeof s === "string").slice(0, 5),
      horizon: cap(f.horizon ?? "6-12 months", 40),
      confidence: typeof f.confidence === "number" && f.confidence >= 0 && f.confidence <= 1 ? f.confidence : 0.4,
    }));

  const ideas: InspiredIdea[] = (d.ideas ?? [])
    .filter((i) => typeof i.title === "string" && typeof i.description === "string")
    .slice(0, 5)
    .map((i) => ({
      title: cap(i.title ?? "", 120),
      problem: cap(i.problem ?? "Not specified", 220),
      inspiredBy: cap(i.inspiredBy ?? person.name, 160),
      description: cap(i.description ?? "", 400),
      format: i.format ? cap(i.format, 40) : undefined,
      marketCheck: { status: "unverified" as const, summary: "Not yet checked against the market.", searchedAt: now, sources: [] },
    }));

  const quotes: PersonQuote[] = (d.quotes ?? [])
    .filter((q) => typeof q.text === "string" && q.text.length > 8)
    .slice(0, 5)
    .map((q) => ({ text: cap(q.text ?? "", 240), context: q.context ? cap(q.context, 120) : undefined }));

  return {
    ...base,
    tagline: cap(d.tagline ?? base.tagline, 80),
    whyInspiring: cap(d.whyInspiring ?? base.whyInspiring, 600),
    story: (d.story ?? base.story).filter((s) => typeof s === "string" && s.length > 0).slice(0, 5).map((s) => cap(s, 900)),
    achievements: (d.achievements ?? base.achievements).slice(0, 6).map((a) => cap(String(a), 160)),
    quotes: quotes.length > 0 ? quotes : base.quotes,
    predictions: (d.predictions ?? []).filter((p) => typeof p === "string").slice(0, 5).map((p) => cap(p, 220)),
    predictionLedger: ledger,
    learningForecasts: forecasts,
    lessons: (d.lessons ?? []).slice(0, 3).map((l) => cap(String(l), 220)),
    recentSignals: (d.recentSignals ?? base.recentSignals).slice(0, 5).map((s) => cap(String(s), 160)),
    ideas,
    whatToWatch: (d.whatToWatch ?? base.whatToWatch).slice(0, 3).map((w) => cap(String(w), 160)),
    recentFindingCount: recent.length,
    momentumScore: Math.max(base.momentumScore, momentumFrom(findings, recent.length, now)),
    model: out.model,
    generatedAt: now,
  };
}

// ---------------------------------------------------------------------------
// Read-time migration — keeps older persisted dossiers renderable
// ---------------------------------------------------------------------------

/** Fill every field added after the first dossier schema so old records render. */
export function normalizeDossier(
  dossier: PersonDossier | undefined,
  person: InspirationPerson,
): PersonDossier {
  const now = Date.now();
  const filled = fallbackDossier(person, now);
  const d = dossier ?? filled;
  return {
    tagline: d.tagline || filled.tagline,
    whyInspiring: d.whyInspiring || filled.whyInspiring,
    story: d.story ?? filled.story,
    achievements: d.achievements ?? filled.achievements,
    quotes: d.quotes ?? filled.quotes,
    predictions: d.predictions ?? filled.predictions,
    predictionLedger: d.predictionLedger ?? filled.predictionLedger,
    learningForecasts: d.learningForecasts ?? filled.learningForecasts,
    lessons: d.lessons ?? filled.lessons,
    recentSignals: d.recentSignals ?? filled.recentSignals,
    links: d.links ?? filled.links,
    videos: d.videos ?? filled.videos,
    commentary: d.commentary ?? filled.commentary,
    ideas: d.ideas ?? filled.ideas,
    windowDays: d.windowDays ?? filled.windowDays,
    recentFindingCount: d.recentFindingCount ?? filled.recentFindingCount,
    researchWindow: d.researchWindow ?? filled.researchWindow,
    videoStudy: d.videoStudy ?? filled.videoStudy,
    sourceCoverage: d.sourceCoverage ?? filled.sourceCoverage,
    momentumScore: d.momentumScore ?? filled.momentumScore,
    whatToWatch: d.whatToWatch ?? filled.whatToWatch,
    model: d.model ?? filled.model,
    generatedAt: d.generatedAt ?? filled.generatedAt,
  };
}

// ---------------------------------------------------------------------------
// Curated studio market checks — live, shallow, honest
// ---------------------------------------------------------------------------

export type StudioMarketCheck = NonNullable<InspiredIdea["marketCheck"]>;

const MARKET_TTL_MS = 24 * 3_600_000;
const marketCache = new Map<string, { check: StudioMarketCheck; at: number }>();

async function ddgSearch(query: string): Promise<{ title: string; url: string; snippet: string }[]> {
  try {
    const res = await fetch(
      `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}&kl=us-en`,
      {
        headers: {
          "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) data-insights-leader-scout/1.0",
          Accept: "text/html",
        },
        signal: AbortSignal.timeout(12_000),
        cache: "no-store",
      },
    );
    if (!res.ok) return [];
    const { parseDdgHtml } = await import("./research");
    return parseDdgHtml(await res.text()).map((r) => ({
      title: r.title,
      url: r.url,
      snippet: r.snippet,
    }));
  } catch {
    return [];
  }
}

const MARKET_WORDS = /\b(app|platform|tool|startup|product|service|software|launch|launches|announcing)\b/i;

/**
 * A shallow market check for one curated studio idea: search the open web for
 * signs the product already exists, and grade what a shallow search can
 * honestly claim. This is never called "original" — the four statuses carry
 * exactly the uncertainty a keyword search can resolve.
 */
async function checkStudioIdea(idea: StudioIdea): Promise<StudioMarketCheck> {
  const now = Date.now();
  const cached = marketCache.get(idea.name);
  if (cached && now - cached.at < MARKET_TTL_MS) return cached.check;

  const query = `${idea.name} ${idea.problem.split(/[.,;]/)[0]}`;
  const results = await ddgSearch(query);
  const productish = results.filter(
    (r) => MARKET_WORDS.test(r.title) || MARKET_WORDS.test(r.snippet),
  );
  const nameHit = results.filter((r) => r.title.toLowerCase().includes(idea.name.toLowerCase().split(" ")[0]));

  let status: StudioMarketCheck["status"];
  let summary: string;
  if (results.length === 0) {
    status = "unverified";
    summary = "The search returned nothing — the market position is unverified, not proven clear.";
  } else if (nameHit.length >= 2 && productish.length >= 2) {
    status = "similar-exists";
    summary = `${productish.length} results pair this space with existing products; treat the category as occupied until checked by hand.`;
  } else if (productish.length >= 2) {
    status = "partially-served";
    summary = `Adjacent products surfaced (${productish.length} of ${results.length} results); the specific angle is not confirmed taken.`;
  } else {
    status = "white-space";
    summary = `A shallow search found no obvious product at this intersection (${results.length} results, none product-shaped). Shallow — verify before building.`;
  }

  const check: StudioMarketCheck = {
    status,
    summary,
    searchedAt: now,
    sources: results.slice(0, 4).map((r) => ({ title: r.title, url: r.url, snippet: cap(r.snippet, 140) })),
  };
  marketCache.set(idea.name, { check, at: now });
  return check;
}

/** Run market checks for a wing's studio ideas, keyed by idea name. */
export async function wingStudioChecks(
  wingSlug: string,
  ideas: StudioIdea[],
  _person: InspirationPerson,
): Promise<Record<string, StudioMarketCheck>> {
  const out: Record<string, StudioMarketCheck> = {};
  await Promise.allSettled(
    ideas.map(async (idea) => {
      out[idea.name] = await checkStudioIdea(idea);
    }),
  );
  void wingSlug;
  return out;
}
