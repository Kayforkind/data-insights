import type { ContentBasis, NewsCategory, ReportEvent, SourceId } from "./types";
import { SOURCES } from "./types";
import { clusterStories, otherSourcesInCluster } from "./dedup";
import { founderRelevance, isConsumerFluff } from "./relevance";
import { primaryCategory } from "./categories";
import { isRealAssessment } from "./rights";

/**
 * The Scout Report.
 *
 * The brief used to print eight standing questions and no answers — "Which of
 * today's signals could become a material risk within 90 days?" left hanging,
 * page after page, with the reader's own morning as the only place it got
 * resolved. A report that asks its own questions and then declines to answer
 * them is a form, not a briefing.
 *
 * This module answers three of them from the data itself, with the signals
 * that produced each answer and an explicit list of what was skipped. It is
 * deterministic: no model is consulted, so the same day's archive always
 * produces the same brief, and every sentence is traceable to a story.
 */

export type SignalConfidence = "high" | "medium" | "low";

export interface ScoutSignal {
  id: string;
  title: string;
  url: string;
  source: SourceId;
  sourceLabel: string;
  publishedAt: number;
  category: NewsCategory;
  relevance: number;
  /** Why this story scored what it scored. */
  reasons: string[];
  /** Other outlets that ran the same event. */
  alsoOn: string[];
  basis: ContentBasis;
  /** Our own significance line, only when we actually wrote one. */
  why: string | null;
  /** How much weight the evidence carries — and the evidence, not a vibe. */
  confidence: SignalConfidence;
  confidenceReason: string;
  /** What to check within seven days for this to become actionable. */
  watch: string;
  /** Consumer product content: scored, but never seated on the board. */
  suppressed: boolean;
}

export interface ScoutQuestion {
  question: string;
  /** The answer, written from the evidence below it. */
  answer: string;
  evidence: { id: string; title: string; sourceLabel: string }[];
  /** Set on the third question: how many stories were kept off the board. */
  skippedByDeletion?: number;
}

export interface SkippedItem {
  title: string;
  sourceLabel: string;
  reason: string;
}

export interface ScoutReport {
  generatedAt: number;
  questions: ScoutQuestion[];
  signals: ScoutSignal[];
  /** Events folded into a signal because another outlet carried them too. */
  clusters: { title: string; sources: string[] }[];
  skipped: SkippedItem[];
  coverage: {
    considered: number;
    onTheBoard: number;
    skipped: number;
    clustered: number;
    /** Consumer product content, scored but never seated. */
    suppressed: number;
    sources: number;
  };
}

/** The three questions the brief commits to answering, in order. */
export const SCOUT_QUESTIONS = [
  "What moved today that changes what we can build?",
  "What could become a material risk within 90 days?",
  "What did we decide to ignore, and why?",
] as const;

/**
 * The falsifier per desk: the one artefact that would turn a headline into
 * something a founder can act on.
 *
 * The plan asks every signal for a "watch metric or one-week spike". Where the
 * model wrote us a real `whatToWatch`, that is used verbatim. Where it did
 * not, we do not manufacture a metric — a templated question on an unrelated
 * story is exactly the hollow prompt the audit flagged. Instead we state the
 * evidence gap, keyed to the desk, so the reader knows what they are waiting
 * for rather than being handed a question nobody can answer yet.
 */
const DESK_FALSIFIER: Partial<Record<NewsCategory, string>> = {
  AI: "a model card, benchmark result or price change that confirms the claim",
  "Software & Dev": "a release, changelog or repository activity that confirms it",
  "Robotics & Makers": "a shipping product, spec sheet or pilot announcement",
  Cybersecurity: "a CVE ID, vendor advisory or patch note",
  "Biotech & Health": "a trial registration, regulator action or peer-reviewed result",
  "Climate & Energy": "a capacity, permitting or procurement filing",
  Space: "a launch manifest, licence or contract award",
  "Startups & Products": "a funding filing or a second outlet confirming the round",
  "Business & Finance": "a filing or a second outlet confirming the number",
  "Web3 & Crypto": "an on-chain figure or a regulator filing",
  Research: "the paper itself, or a replication by a second group",
  Politics: "the published text of the rule or a docket entry",
  "US Domestic": "an official statement or a second desk confirming it",
  "State Domestic": "an official statement or a second desk confirming it",
  International: "an official statement or a second desk in the originating country",
  "Top News": "a second outlet carrying the same event",
};

/**
 * Risk answer priority. Ordered, not a set: "what could hurt us in 90 days"
 * should answer with the unpatched remote code execution before it answers
 * with a funding round, even when the funding round scores higher — the
 * question is about exposure, and capital is upside.
 */
const RISK_PRIORITY: NewsCategory[] = [
  "Cybersecurity",
  "Biotech & Health",
  "Climate & Energy",
  "International",
  "US Domestic",
  "Politics",
  "AI",
  "Space",
];

function signalFor(
  event: ReportEvent,
  cluster: { sources: SourceId[] },
  now: number,
): ScoutSignal {
  const alsoOn = cluster.sources
    .filter((s) => s !== event.source)
    .map((s) => SOURCES[s]?.label ?? s);
  const relevance = founderRelevance(
    {
      title: event.title,
      excerpt: event.excerpt,
      source: event.source,
      publishedAt: event.publishedAt,
      score: event.score,
      contentBasis: event.contentBasis,
      alsoOn: cluster.sources.filter((s) => s !== event.source),
    },
    now,
  );
  // The fallback is retried, but until it succeeds it must not print as our
  // reading: the story page asks the same question and reaches the same answer.
  const assessment = isRealAssessment(event.enrichment) ? event.enrichment : null;
  const category = primaryCategory(event.categories);
  const significance =
    assessment && assessment.significance.length > 0 ? assessment.significance : null;
  const { confidence, confidenceReason } = confidenceFor(
    event.contentBasis,
    alsoOn.length,
    assessment?.confidence,
  );
  return {
    id: event.id,
    title: event.title,
    url: event.url,
    source: event.source,
    sourceLabel: SOURCES[event.source]?.label ?? event.source,
    publishedAt: event.publishedAt,
    category,
    relevance: relevance.score,
    reasons: relevance.reasons,
    alsoOn,
    basis: event.contentBasis,
    why: significance,
    confidence,
    confidenceReason,
    watch: watchFor(assessment?.whatToWatch, alsoOn.length, category),
    suppressed: relevance.suppressed,
  };
}

/**
 * How much weight the evidence carries.
 *
 * An assessment's own `confidence` is a claim about how much article the model
 * had to read, so it is kept as-is when we have one. What we cannot get from
 * the model is how many *independent* desks agree, so that goes in the reason
 * verbatim — a reader deciding what to do with a "high" line needs to know it
 * is one desk's read, not three. Without an assessment we fall back to the two
 * things we can see for ourselves: the basis, and the corroboration.
 */
function confidenceFor(
  basis: ContentBasis,
  alsoOnCount: number,
  assessment: "high" | "medium" | "low" | undefined,
): { confidence: SignalConfidence; confidenceReason: string } {
  const desks = 1 + alsoOnCount;
  const corroboration =
    desks > 1 ? `${desks} desks carry it` : "a single desk, uncorroborated";

  // A headline-only story is thin whatever the model says: there is no body
  // for the assessment to stand on, so it cannot carry weight.
  if (basis === "title-only") {
    return {
      confidence: "low",
      confidenceReason: `headline only, and ${corroboration}`,
    };
  }
  if (assessment) {
    return {
      confidence: assessment,
      confidenceReason: `assessed on the publisher's ${basisWord(basis)}; ${corroboration}`,
    };
  }
  return {
    confidence: desks >= 2 ? "medium" : "low",
    confidenceReason: `not assessed by us; ${corroboration}`,
  };
}

/**
 * A model-written watch line when there is one, otherwise the evidence gap.
 * Never a template on a story the model never read.
 */
function watchFor(
  fromModel: string[] | undefined,
  alsoOnCount: number,
  category: NewsCategory,
): string {
  const written = (fromModel ?? []).map((s) => s.trim()).filter(Boolean)[0];
  if (written) return written;
  const falsifier =
    DESK_FALSIFIER[category] ?? "a second outlet carrying the same event";
  return alsoOnCount > 0
    ? `Check within 7 days for ${falsifier}. ${1 + alsoOnCount} desks have the headline; none has more yet.`
    : `Check within 7 days for ${falsifier}. One desk only, so it is a lead rather than a trend.`;
}

function joinTitles(signals: ScoutSignal[], max = 3): string {
  const titles = signals.slice(0, max).map((s) => `“${s.title}”`);
  if (titles.length <= 1) return titles[0] ?? "";
  return `${titles.slice(0, -1).join(", ")} and ${titles[titles.length - 1]}`;
}

/**
 * Build today's brief. `limit` is the size of the board; everything else is
 * counted, so the ignore list is a real number rather than a claim.
 */
export function buildScoutReport(
  events: readonly ReportEvent[],
  now = Date.now(),
  limit = 7,
): ScoutReport {
  const clusters = clusterStories(
    events.map((e) => ({
      id: e.id,
      title: e.title,
      source: e.source,
      publishedAt: e.publishedAt,
      alsoOn: e.alsoOn ?? null,
    })),
  );
  const byId = new Map(events.map((e) => [e.id, e]));

  // Cluster the whole set, then score the survivors: ranking twenty copies of
  // one story would let a single event fill the board.
  const scored = clusters
    .map((cluster) => {
      const event = byId.get(cluster.primary.id);
      if (!event) return null;
      return signalFor(event, cluster, now);
    })
    .filter((s): s is ScoutSignal => s !== null)
    .sort((a, b) => b.relevance - a.relevance);

  // The board seats only stories that earned a place: suppression is the same
  // answer the home river gets, so the two surfaces cannot disagree about what
  // belongs on a founder's morning.
  const eligible = scored.filter((s) => !s.suppressed);
  const signals = eligible.slice(0, limit);

  const buildSignals = signals.slice(0, 3);
  const buildAnswer =
    signals.length === 0
      ? "Nothing cleared the bar this cycle. The feeds were read; nothing earned a line."
      : (() => {
          const lead = buildSignals[0];
          const corroboration = lead.alsoOn.length
            ? ` — carried by ${[lead.sourceLabel, ...lead.alsoOn].join(", ")}`
            : ` — ${lead.sourceLabel} only, so treat it as one desk's read`;
          const rest = buildSignals.slice(1);
          return (
            `Top signal: ${lead.title}${corroboration}.` +
            (rest.length > 0 ? ` Also on the board: ${joinTitles(rest, 2)}.` : "") +
            (lead.why ? ` Why it matters: ${lead.why}` : "")
          );
        })();

  // First risk desk with a story wins; within a desk, the strongest story.
  const risk =
    RISK_PRIORITY.map((category) => signals.find((s) => s.category === category)).find(
      (s): s is ScoutSignal => Boolean(s),
    ) ?? null;
  const riskAnswer = risk
    ? `${risk.title} (${risk.sourceLabel}). ` +
      (risk.why
        ? `Our read: ${risk.why}`
        : `We hold only the publisher's ${basisWord(risk.basis)} here, so the link is the story — we have not assessed it ourselves.`)
    : "Nothing on today's board sits in a risk desk. That is a statement about the feeds, not about the world.";

  const hiddenEvents = events.filter((e) => !signals.some((s) => s.id === e.id));
  const skipped: SkippedItem[] = hiddenEvents
    .map((e) => ({ e, reason: skipReason(e, now) }))
    .filter((entry): entry is { e: ReportEvent; reason: string } => entry.reason !== null)
    .slice(0, 6)
    .map(({ e, reason }) => ({
      title: e.title,
      sourceLabel: SOURCES[e.source]?.label ?? e.source,
      reason,
    }));
  const suppressedCount = scored.filter((s) => s.suppressed).length;
  const hiddenCount = hiddenEvents.filter((e) => skipReason(e, now) !== null).length;

  const questions: ScoutQuestion[] = [
    {
      question: SCOUT_QUESTIONS[0],
      answer: buildAnswer,
      evidence: buildSignals.map((s) => ({ id: s.id, title: s.title, sourceLabel: s.sourceLabel })),
    },
    {
      question: SCOUT_QUESTIONS[1],
      answer: riskAnswer,
      evidence: risk ? [{ id: risk.id, title: risk.title, sourceLabel: risk.sourceLabel }] : [],
    },
    {
      question: SCOUT_QUESTIONS[2],
      answer:
        hiddenCount === 0
          ? "Nothing was suppressed this cycle — every ingested story either made the board or sits below the bar on relevance alone."
          : `${hiddenCount} of ${events.length} ingested stories were kept off the board: ${skipped
              .slice(0, 3)
              .map((s) => s.title)
              .join("; ")}${hiddenCount > 3 ? `, and ${hiddenCount - 3} more` : ""}.`,
      skippedByDeletion: hiddenCount,
      evidence: skipped.slice(0, 3).map((s) => ({ id: "", title: s.title, sourceLabel: s.sourceLabel })),
    },
  ];

  return {
    generatedAt: now,
    questions,
    signals,
    clusters: clusters
      .filter((c) => otherSourcesInCluster(c).length > 0)
      .map((c) => ({
        title: c.primary.title,
        sources: c.sources.map((s) => SOURCES[s]?.label ?? s),
      })),
    skipped,
    coverage: {
      considered: events.length,
      onTheBoard: signals.length,
      skipped: hiddenCount,
      clustered: events.length - clusters.length,
      suppressed: suppressedCount,
      sources: new Set(events.map((e) => e.source)).size,
    },
  };
}

function basisWord(basis: ContentBasis): string {
  switch (basis) {
    case "rss-excerpt":
      return "excerpt";
    case "api-metadata":
      return "API metadata";
    default:
      return "headline";
  }
}

/** Why a story that did not make the board did not make the board. */
function skipReason(event: ReportEvent, now: number): string | null {
  if (isConsumerFluff(event.title, event.excerpt)) {
    return "consumer product content — not founder signal";
  }
  if (event.contentBasis === "title-only" && founderRelevance(event, now).score < 45) {
    return "headline only, with nothing in it to rank";
  }
  return null;
}
