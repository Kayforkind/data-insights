import type { ContentBasis, DailyReport, ReportEvent, SocialPulse, SourceId } from "./types";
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

export function formatOurDek(input: {
  sourceLabel: string;
  topics: string[];
  signals: string[];
  basis: ContentBasis;
}): string {
  const topic = input.topics[0] ?? "Technology";
  const sig = input.signals.slice(0, 2).join(", ");
  const basisNote =
    input.basis === "rss-excerpt"
      ? "Feed teaser only; not the article."
      : input.basis === "api-metadata"
        ? "Public API metadata; not an article body."
        : "Headline only; not an article body.";
  return `Our take: ${topic}${sig ? ` — ${sig}` : ""}. From ${input.sourceLabel}. ${basisNote}`;
}

export function assertNoFullText(report: DailyReport): void {
  for (const event of report.events) {
    if ((event.excerpt?.length ?? 0) > MAX_EXCERPT_CHARS + 1) {
      throw new Error(`excerpt over cap for ${event.id}`);
    }
  }
}

export function portalCard(event: ReportEvent) {
  return {
    id: event.id,
    source: event.source,
    title: event.title,
    url: event.url,
    publishedAt: event.publishedAt,
    dek: event.summary,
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
    source === "youtube" || source === "instagram" ? source : "reddit";
  return { platform, reactions: [] };
}
