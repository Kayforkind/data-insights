import Link from "next/link";
import type { ElevatedQuote } from "@/lib/weeklyPerspectives";
import type { ElevatedTrendQuote } from "@/lib/trendCrossLinks";
import { quoteProvenance } from "@/lib/weeklyPerspectives";
import { trendQuoteProvenance } from "@/lib/trendCrossLinks";

/**
 * "What the world said this week" — the weekly review's elevated quotes
 * (roadmap: strongest perspective quotes lifted into the weekly review).
 *
 * Every quote keeps its museum label: stance lens, language (with translation
 * note when machine-translated), the cluster summary it belongs to, and the
 * provenance line for the section. Renders nothing when there are no quotes —
 * no fake furniture, per house rules.
 */

const STANCE_STYLES: Record<string, string> = {
  supportive: "bg-emerald-50 text-emerald-700",
  skeptical: "bg-amber-50 text-amber-700",
  critical: "bg-rose-50 text-rose-700",
  "regional-lens": "bg-indigo-50 text-indigo-700",
  correction: "bg-sky-50 text-sky-700",
  humor: "bg-amber-50 text-amber-800",
};

const LANG_LABELS: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  ur: "Urdu",
  es: "Spanish",
  ar: "Arabic",
  zh: "Chinese",
  de: "German",
  fr: "French",
  ru: "Russian",
};

/** One voice card — a story quote or a trend quote, rendered identically. */
export type VoiceCard =
  | ({ kind: "story" } & ElevatedQuote)
  | ({ kind: "trend" } & ElevatedTrendQuote);

export function WeeklyVoices({
  quotes,
  trendQuotes = [],
  sectionNumber = 3,
}: {
  quotes: ElevatedQuote[];
  trendQuotes?: ElevatedTrendQuote[];
  sectionNumber?: number;
}) {
  if (quotes.length === 0 && trendQuotes.length === 0) return null;
  const provenance = quoteProvenance(quotes);
  const trendProv = trendQuoteProvenance(trendQuotes);
  const num = String(sectionNumber).padStart(2, "0");

  return (
    <section className="section-wash border-b border-rule">
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
        <div className="max-w-2xl">
          <div className="text-[11px] uppercase tracking-[0.24em] text-gold">{num} / Voices</div>
          <h2 className="mt-3 font-serif-display text-4xl font-semibold leading-tight text-ink md:text-5xl">
            What the world said this week
          </h2>
          <p className="mt-3 text-[15px] leading-6 text-ink-soft">
            The strongest public commentary lifted from this week&apos;s coverage — labeled
            by stance and language, quoted within fair-use limits, and linked back to its
            source story.
          </p>
          {provenance ? (
            <p className="mt-2 text-[11px] uppercase tracking-[0.14em] text-muted">{provenance}</p>
          ) : null}
          {trendProv ? (
            <p className="mt-1 text-[11px] uppercase tracking-[0.14em] text-muted">The Wire: {trendProv}</p>
          ) : null}
        </div>

        <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {trendQuotes.map((q) => (
            <article key={q.recordId + q.commentId} className="paper-card paper-card-hover flex flex-col p-5">
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-full px-2 py-1 text-[10px] uppercase tracking-[0.12em] ${STANCE_STYLES[q.stance] ?? "bg-surface-2 text-muted"}`}>
                  {q.stance}
                </span>
                <span className="text-[10px] uppercase tracking-[0.12em] text-muted">
                  {LANG_LABELS[q.language] ?? q.language}
                  {q.translated ? " · translated" : ""}
                </span>
              </div>
              <blockquote className="mt-4 flex-1 font-serif-display text-[17px] leading-relaxed text-ink">
                &ldquo;{q.text}&rdquo;
              </blockquote>
              {q.clusterSummary ? (
                <p className="mt-3 border-l-2 border-rule pl-3 text-[12px] leading-5 text-ink-soft">
                  {q.clusterSummary}
                </p>
              ) : null}
              <div className="mt-4 border-t border-rule pt-3 text-[11px] text-muted">
                <div className="truncate">
                  — {q.author}
                  {q.likes > 0 ? <span className="ml-2">· {q.likes} likes</span> : null}
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="truncate font-semibold uppercase tracking-[0.1em] text-gold">{q.title}</span>
                  <Link
                    href={`/trends/${encodeURIComponent(q.key)}?geo=${q.edition}`}
                    className="shrink-0 text-gold-soft underline decoration-gold underline-offset-4 hover:text-gold"
                  >
                    The room →
                  </Link>
                </div>
              </div>
            </article>
          ))}
          {quotes.map((q) => (
            <article key={q.storyId + q.commentId} className="paper-card paper-card-hover flex flex-col p-5">
              <div className="flex items-center justify-between gap-2">
                <span className={`rounded-full px-2 py-1 text-[10px] uppercase tracking-[0.12em] ${STANCE_STYLES[q.stance] ?? "bg-surface-2 text-muted"}`}>
                  {q.stance}
                </span>
                <span className="text-[10px] uppercase tracking-[0.12em] text-muted">
                  {LANG_LABELS[q.language] ?? q.language}
                  {q.translated ? " · translated" : ""}
                </span>
              </div>
              <blockquote className="mt-4 flex-1 font-serif-display text-[17px] leading-relaxed text-ink">
                &ldquo;{q.text}&rdquo;
              </blockquote>
              {q.clusterSummary ? (
                <p className="mt-3 border-l-2 border-rule pl-3 text-[12px] leading-5 text-ink-soft">
                  {q.clusterSummary}
                </p>
              ) : null}
              <div className="mt-4 border-t border-rule pt-3 text-[11px] text-muted">
                <div className="truncate">
                  — {q.author}
                  {q.likes > 0 ? <span className="ml-2">· {q.likes} likes</span> : null}
                </div>
                <Link href={`/story/${q.storyId}`} className="mt-1 inline-block truncate text-gold-soft underline decoration-gold underline-offset-4 hover:text-gold">
                  {q.storyTitle} →
                </Link>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
