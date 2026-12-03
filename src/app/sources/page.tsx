import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { TrustPage, TrustSection } from "@/components/trust/TrustPage";
import { getSourceHealthAll, sourceHealthSummary } from "@/lib/sourceHealth";
import { SOURCES } from "@/lib/types";
import { sourceTier, TIER_LABEL } from "@/lib/relevance";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Sources — Navigators Insights",
  description:
    "The live registry of every feed Navigators Insights reads, what tier each one carries in the relevance score, and its real fetch health.",
  alternates: { canonical: "/sources" },
};

function relative(at: number | null): string {
  if (!at) return "no data";
  const mins = Math.round((Date.now() - at) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default function SourcesPage() {
  const health = new Map(getSourceHealthAll().map((rec) => [rec.id, rec]));
  const summary = sourceHealthSummary();
  const ids = Object.keys(SOURCES) as (keyof typeof SOURCES)[];

  // Ordered by tier, then label: the strongest sources are the ones a reader
  // should know about first.
  const ordered = [...ids].sort((a, b) => {
    const t = sourceTier(a) - sourceTier(b);
    return t !== 0 ? t : SOURCES[a].label.localeCompare(SOURCES[b].label);
  });

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <TrustPage
        eyebrow="Sources"
        title="What we read, and how well it is behaving"
        standfirst="Every feed this brief is assembled from, with the tier it carries in the relevance score and the real state of its last fetches. Nothing here is seeded or estimated."
        updated="September 2026"
      >
        <TrustSection title="Right now">
          <p>
            {summary.attempts > 0 ? (
              <>
                {summary.attempts} fetch attempt(s) recorded this process, {summary.failures} failed
                {summary.failingSources.length > 0
                  ? `, currently failing: ${summary.failingSources.join(", ")}`
                  : ". No source is failing right now."}
              </>
            ) : (
              <>
                No fetch attempts recorded in this process yet — the numbers below fill in as the
                ingest loop runs.
              </>
            )}
          </p>
        </TrustSection>

        <TrustSection title="The registry">
          <ul className="divide-y divide-rule border-y border-rule">
            {ordered.map((id) => {
              const meta = SOURCES[id];
              const rec = health.get(id);
              const tier = sourceTier(id);
              return (
                <li key={id} className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-3">
                  <span
                    aria-hidden
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ background: meta.accent }}
                  />
                  <span className="min-w-[10rem] font-medium text-ink">{meta.label}</span>
                  <span className="rounded-full border border-rule px-2 py-0.5 text-[10px] uppercase tracking-[0.12em] text-muted">
                    Tier {TIER_LABEL[tier]}
                  </span>
                  <span className="text-[12.5px] text-muted">
                    {rec && rec.attempts > 0
                      ? `${rec.attempts} tries · ${rec.failures} failed · last success ${relative(rec.lastSuccessAt)}` +
                        (rec.avgLatencyMs != null ? ` · ~${rec.avgLatencyMs}ms` : "")
                      : "no attempts recorded"}
                  </span>
                  {rec?.lastError && rec.consecutiveFailures > 0 ? (
                    <span
                      className="w-full text-[12px] text-red-700/80"
                      title={rec.lastError}
                    >
                      last error: {rec.lastError.slice(0, 140)}
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </TrustSection>

        <TrustSection title="What we do not read">
          <p>
            We do not scrape paywalled article bodies, we do not use feeds&apos; full-text fields,
            and we do not take ArXiv abstracts. Where a source gives us only a headline, the story
            is labelled as such rather than padded out.
          </p>
        </TrustSection>
      </TrustPage>
    </main>
  );
}
