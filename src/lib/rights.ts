import type {
  ContentBasis,
  DailyReport,
  ReportEvent,
  SocialPulse,
  SourceId,
  StoryEnrichment,
} from "./types";
import { classifyCategories } from "./categories";

export type { ContentBasis };

/**
 * What this app may produce without a publisher license.
 * Titles, URLs, dates, and short feed teasers are aggregator-normal.
 * Full article HTML, `content:encoded`, and ArXiv abstracts are not.
 * Thumbnails are allowed only when the publisher put them in the feed or a public API.
 */
export const MAX_EXCERPT_CHARS = 280;
export const UNLICENSED_SURFACE = {
  licensedFullText: false,
  storesArticleHtml: false,
  usesContentEncoded: false,
  usesFeedThumbnails: true,
  scrapesArticleImages: false,
  maxExcerptChars: MAX_EXCERPT_CHARS,
  notice:
    "No licensed republication. Cards show the publisher headline, a feed thumbnail when the source provided one, an optional short teaser, and a link to the original.",
} as const;

/** ArXiv RSS description is usually the full abstract — skip it without a license. */
const TITLE_ONLY_SOURCES = new Set<SourceId>(["arxiv-ai", "arxiv-robotics"]);

export function feedText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (typeof value === "object" && "#text" in value) {
    return String((value as { "#text"?: unknown })["#text"] ?? "");
  }
  return "";
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  mdash: "—", ndash: "–", hellip: "…", rsquo: "’", lsquo: "‘",
  rdquo: "”", ldquo: "“", eacute: "é", egrave: "è", ccedil: "ç",
  uuml: "ü", ouml: "ö", auml: "ä", deg: "°", plusmn: "±",
};

/** Decode HTML entities (&#8216;, &amp;, &hellip;) that feeds leave inside text nodes. */
export function decodeEntities(input: string): string {
  let out = input;
  // Two passes handle double-encoded feeds (&amp;#8216;).
  for (let pass = 0; pass < 2; pass++) {
    out = out.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]*);/g, (match, body: string) => {
      if (body.startsWith("#")) {
        const code =
          body[1] === "x" || body[1] === "X"
            ? parseInt(body.slice(2), 16)
            : parseInt(body.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      return NAMED_ENTITIES[body.toLowerCase()] ?? match;
    });
  }
  return out;
}

function stripHtml(s: string): string {
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function capExcerpt(text: string): string | undefined {
  const clean = stripHtml(text);
  if (clean.length < 40) return undefined;
  if (clean.length <= MAX_EXCERPT_CHARS) return clean;
  const cut = clean.slice(0, MAX_EXCERPT_CHARS);
  const lastSpace = cut.lastIndexOf(" ");
  const trimmed = (lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trim();
  return `${trimmed}…`;
}

/**
 * Teaser from RSS/Atom item. Never reads `content:encoded` or Atom `content`
 * (those fields are often the full article).
 */
export function excerptFromFeedItem(
  source: SourceId,
  item: Record<string, unknown>,
): string | undefined {
  if (TITLE_ONLY_SOURCES.has(source)) return undefined;
  const raw = feedText(item.description) || feedText(item.summary);
  if (!raw) return undefined;
  return capExcerpt(raw);
}

export function contentBasisFor(
  source: SourceId,
  excerpt: string | undefined,
  kind: "feed" | "api" | "title",
): ContentBasis {
  if (TITLE_ONLY_SOURCES.has(source) || kind === "title" || !excerpt) {
    return "title-only";
  }
  if (kind === "api") return "api-metadata";
  return "rss-excerpt";
}

/**
 * Whether an assessment is a finding or a placeholder.
 *
 * The deterministic fallback exists so a caller always gets an object back,
 * but its fields are not findings: the "summary" is the publisher's teaser,
 * the "key points" are templated prompts, and "significance" is the
 * classifier's `why` placeholder ("ai, ev signal(s) detected from…").
 * Anything that prints analysis to a reader must ask this first, or it will
 * present a placeholder as our own judgment.
 *
 * It lives here, beside the other "what may we actually print" rules, so the
 * story page and the scout report cannot disagree about it — and so callers
 * that cannot import the analysis engine (which needs the archive) still can.
 */
/**
 * Meta-refusal / scraper-boilerplate phrases that indicate the model analyzed a
 * cookie wall, navigation shell, or missing article rather than real reporting.
 */
export const BOILERPLATE_ASSESSMENT_RE =
  /website code|navigation menus|cookie consent|html\/javascript boilerplate|input consists of html|article text is unavailable|provided text contains only|no article text|cannot summarize|insufficient text to|enable javascript|enable cookies|verify you are human/i;

/** True when a stored or freshly returned enrichment describes scraped HTML/paywall failure. */
export function isBoilerplateAssessment(
  e: Partial<StoryEnrichment> | undefined | null,
): boolean {
  if (!e) return false;
  const parts: string[] = [];
  if (typeof e.summary === "string") parts.push(e.summary);
  if (typeof e.significance === "string") parts.push(e.significance);
  if (Array.isArray(e.keyPoints)) {
    for (const kp of e.keyPoints) {
      if (typeof kp === "string") parts.push(kp);
    }
  }
  return parts.some((line) => BOILERPLATE_ASSESSMENT_RE.test(line));
}

export function isRealAssessment(e: StoryEnrichment | undefined | null): boolean {
  return Boolean(e && e.model && e.model !== "deterministic" && !isBoilerplateAssessment(e));
}

// The dek builder used to live here and produced
// `Our take: {topic} — {tags}. From {source}. Headline only; not an article
// body.` — which then became the meta description and the social card, so we
// advertised the absence of the article and claimed a judgment we had not
// made. It now lives in `metaCopy.signalDek`, which cannot write a disclaimer
// into reader-facing copy. The honest version of that sentence is a badge next
// to the story, not the sentence we choose to represent it.

export function assertNoFullText(report: DailyReport): void {
  for (const event of report.events) {
    if ((event.excerpt?.length ?? 0) > MAX_EXCERPT_CHARS + 1) {
      throw new Error(`excerpt over cap for ${event.id}`);
    }
  }
}

export function portalCard(event: ReportEvent) {
  const real = isRealAssessment(event.enrichment) ? event.enrichment! : null;
  return {
    id: event.id,
    source: event.source,
    title: event.title,
    url: event.url,
    publishedAt: event.publishedAt,
    dek: real?.summary || event.excerpt || event.summary,
    insight: real?.significance || null,
    impactScore: real ? real.impactScore : null,
    hasAssessment: Boolean(real),
    excerpt: event.excerpt ?? null,
    imageUrl: event.imageUrl ?? null,
    contentBasis: event.contentBasis,
    topics: event.topics,
    impacts: event.impacts,
    categories: event.categories ?? classifyCategories(event.title, event.excerpt, event.source),
    alsoOn: event.alsoOn ?? null,
    score: event.score ?? null,
    updatedAt: event.updatedAt ?? null,
    revisionCount: event.revisions?.length ?? 0,
    winning: Boolean(event.socialPulse),
  };
}

export type PortalCardData = ReturnType<typeof portalCard>;

/** Compact card payload back into the shape PortalCard expects. */
export function eventFromPortalCard(card: PortalCardData): ReportEvent {
  return {
    id: card.id,
    source: card.source,
    title: card.title,
    url: card.url,
    publishedAt: card.publishedAt,
    score: card.score ?? undefined,
    who: "",
    what: card.title,
    when: "",
    where: "",
    why: "",
    how: "",
    summary: card.dek,
    excerpt: card.excerpt ?? undefined,
    imageUrl: card.imageUrl ?? undefined,
    contentBasis: card.contentBasis,
    impacts: card.impacts,
    signals: [],
    ideasWorthExploring: [],
    whatToWatch: [],
    topics: card.topics,
    categories: card.categories,
    alsoOn: card.alsoOn ?? undefined,
    updatedAt: card.updatedAt ?? undefined,
    revisions:
      card.revisionCount > 0
        ? [
            {
              previousTitle: "",
              newTitle: card.title,
              notedAt: card.updatedAt ?? card.publishedAt,
            },
          ]
        : undefined,
    socialPulse: winningPulseFromCard(card),
  };
}

export function winningPulseFromCard(card: PortalCardData): SocialPulse | undefined {
  if (!card.winning) return undefined;
  const source = card.source;
  const platform: SocialPulse["platform"] =
    source === "youtube" || source === "instagram" || source === "digg" ? source : "reddit";
  return { platform, reactions: [] };
}
