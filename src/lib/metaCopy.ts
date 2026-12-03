import type { ContentBasis } from "./types";

/**
 * What a stranger reads before they ever visit: the search result, the social
 * card, the RSS line.
 *
 * Those surfaces used to inherit `ReportEvent.summary`, which the classifier
 * built as `Our take: Developer Tools — ai. From Hacker News. Headline only; not
 * an article body.` — so our social cards advertised the *absence* of the
 * article and claimed an editorial judgment we had not made. A disclaimer
 * belongs in the interface, next to the thing it qualifies, in small type. It
 * must never be the sentence we choose to represent a story to the world.
 *
 * This module is the single decider for that copy, and it is deliberately pure
 * so it can be tested against the exact strings that were shipping.
 */

/**
 * Phrases that must never appear in metadata, a social card, or a feed.
 *
 * These are honest sentences — printed in the wrong place. `isLegacyDek`
 * detects them so the ~2,000 stories already archived with one are repaired on
 * read rather than waiting for a re-synthesis that will never come.
 */
const SELF_INCRIMINATING: RegExp[] = [
  /our take:/i,
  /not an article body/i,
  /feed teaser only/i,
  /public api metadata/i,
  /outbound link only/i,
  /no licensed full text/i,
  /basis:\s*(title-only|rss-excerpt|api-metadata)/i,
  /signal\(s\) detected from/i,
  /^\s*headline only\b/i,
];

/** True when a string is (or contains) one of those self-defeating lines. */
export function containsThinnessDisclaimer(text: string | null | undefined): boolean {
  if (!text) return false;
  return SELF_INCRIMINATING.some((re) => re.test(text));
}

/** Same test, named for the archive case: a dek written by the old classifier. */
export function isLegacyDek(text: string | null | undefined): boolean {
  return containsThinnessDisclaimer(text);
}

function collapse(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** A candidate one-liner, or undefined when it is empty or self-defeating. */
function cleanLine(text: string | null | undefined, min = 40): string | undefined {
  if (!text) return undefined;
  const clean = collapse(text);
  if (clean.length < min) return undefined;
  if (containsThinnessDisclaimer(clean)) return undefined;
  return clean;
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trim()}…`;
}

/** How much text we actually had. Drives the badges, never the marketing. */
export function basisLabel(basis: ContentBasis): string {
  switch (basis) {
    case "rss-excerpt":
      return "Publisher excerpt";
    case "api-metadata":
      return "Publisher metadata";
    default:
      return "Headline only";
  }
}

/**
 * Whether the story had enough text for our own judgment to mean anything.
 * Callers use this to gate "why it matters", 5W1H prose, and prompts — the
 * audit's "Why: ai, ev signal(s) detected…" was this gate never existing.
 */
export function basisSupportsAssessment(basis: ContentBasis): boolean {
  return basis === "rss-excerpt";
}

export interface StoryMetaInput {
  title: string;
  sourceLabel: string;
  publishedAt: number;
  /** Feed teaser, capped by the rights model. */
  excerpt?: string | null;
  /** The model's summary — pass it ONLY when `isRealAssessment()` is true. */
  assessmentSummary?: string | null;
  /** True when we hold a real (non-deterministic) assessment. */
  hasAssessment: boolean;
}

/** `<title>` for a story page. The headline carries, nothing else competes. */
export function storyMetaTitle(title: string): string {
  return `${collapse(title)} — Navigators Insights`;
}

/**
 * Meta description: our assessment if we genuinely have one, else the
 * publisher's own teaser, else a neutral dateline. Never a disclaimer, never
 * raw tag soup.
 */
export function storyMetaDescription(input: StoryMetaInput): string {
  if (input.hasAssessment) {
    const ours = cleanLine(input.assessmentSummary, 60);
    if (ours) return truncate(ours, 300);
  }
  const teaser = cleanLine(input.excerpt, 40);
  if (teaser) return truncate(teaser, 300);
  const dated = new Date(input.publishedAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  return `Signal from ${input.sourceLabel}, ${dated} — read the original story.`;
}

/** The label a card shows under a headline when we have no excerpt at all. */
export function signalDek(input: {
  sourceLabel: string;
  topics?: string[];
  signals?: string[];
}): string {
  const facets = [...(input.topics ?? []), ...(input.signals ?? [])]
    .map((s) => collapse(s))
    .filter(Boolean)
    .slice(0, 3);
  const where = `reported by ${input.sourceLabel}`;
  return facets.length > 0 ? `${facets.join(" · ")} — ${where}.` : `A signal ${where}.`;
}
