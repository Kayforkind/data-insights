import Link from "next/link";
import type { DailyReport } from "@/lib/types";
import { buildScoutReport } from "@/lib/scoutReport";
import { distillStoryBrief } from "@/lib/storyBrief";
import { basisLabel } from "@/lib/metaCopy";

/**
 * The Scout Brief — the report answering its own questions.
 *
 * Everything here comes from `buildScoutReport`, which is deterministic and
 * printed nowhere it cannot justify: each answer sits directly above the
 * stories it was written from, and the skip list is a real count of what the
 * ranker refused rather than a promise that filtering happened.
 */
export function ScoutBrief({ report }: { report: DailyReport }) {
  const brief = buildScoutReport(report.events, report.generatedAt);
  const { coverage } = brief;
  const eventById = new Map(report.events.map((e) => [e.id, e]));

  return (
    <section id="scout" className="border-t border-rule bg-surface-2">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="text-[11px] uppercase tracking-[0.24em] text-gold">01 / The scout brief</div>
            <h2 className="mt-2 font-serif-display text-3xl font-semibold text-ink sm:text-4xl">
              Three questions, answered
            </h2>
          </div>
          <p className="max-w-md text-[12.5px] leading-5 text-muted">
            {coverage.considered} stories were considered, {coverage.suppressed} of them consumer
            product content, {coverage.clustered} folded into a cluster.{" "}
            {coverage.onTheBoard} earned a seat.
          </p>
        </div>

        {/* The three answers */}
        <div className="mt-8 grid gap-5 lg:grid-cols-3">
          {brief.questions.map((q, i) => (
            <article key={q.question} className="paper-card flex flex-col p-5">
              <div className="text-[10px] uppercase tracking-[0.16em] text-muted">
                Question {String(i + 1).padStart(2, "0")}
              </div>
              <h3 className="mt-1.5 font-serif-display text-[19px] font-semibold leading-snug text-ink text-balance">
                {q.question}
              </h3>
              <p className="mt-3 flex-1 text-[13.5px] leading-6 text-ink-soft">{q.answer}</p>
              {q.evidence.length > 0 ? (
                <ul className="mt-4 space-y-1.5 border-t border-rule pt-3">
                  {q.evidence.map((e, j) =>
                    e.id ? (
                      <li key={`${e.id}-${j}`} className="text-[12.5px] leading-5">
                        <Link
                          href={`/story/${e.id}`}
                          className="text-ink-soft underline decoration-gold/50 underline-offset-4 transition hover:text-gold"
                        >
                          {e.title}
                        </Link>
                        <span className="text-muted"> · {e.sourceLabel}</span>
                      </li>
                    ) : (
                      <li key={`${e.title}-${j}`} className="text-[12.5px] leading-5 text-muted">
                        {e.title} · {e.sourceLabel}
                      </li>
                    ),
                  )}
                </ul>
              ) : null}
            </article>
          ))}
        </div>

        {/* The board */}
        <div className="mt-12">
          <div className="flex items-baseline justify-between border-b border-rule pb-2">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
              On the board
            </h3>
            <span className="text-[11px] text-muted">ranked by founder relevance, not by arrival</span>
          </div>
          <ol className="mt-4 space-y-3">
            {brief.signals.map((signal, i) => (
              <li key={signal.id} className="paper-card p-4">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="tnum font-serif-display text-lg text-gold">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <Link
                    href={`/story/${signal.id}`}
                    className="font-serif-display text-[17px] font-semibold leading-snug text-ink transition hover:text-gold"
                  >
                    {signal.title}
                  </Link>
                  <span className="tnum ml-auto shrink-0 text-[11px] text-muted">
                    relevance {signal.relevance}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-[10.5px] uppercase tracking-[0.12em] text-muted">
                  <span className="rounded-full border border-rule px-2 py-0.5">
                    {signal.category}
                  </span>
                  <span>{signal.sourceLabel}</span>
                  <span className="rounded-full border border-rule px-2 py-0.5">
                    {basisLabel(signal.basis)}
                  </span>
                  {/* Confidence is the evidence, said out loud: a reader can
                      check the reason, which is the point of printing it. */}
                  <span
                    className="rounded-full border border-rule px-2 py-0.5"
                    title={signal.confidenceReason}
                  >
                    {signal.confidence} confidence
                  </span>
                  {signal.alsoOn.length > 0 ? <span>also on {signal.alsoOn.join(", ")}</span> : null}
                </div>
                {(() => {
                  const sourceEvent = eventById.get(signal.id);
                  const distilled = sourceEvent ? distillStoryBrief(sourceEvent) : null;
                  if (signal.why) {
                    return (
                      <p className="mt-2 text-[13px] leading-6 text-ink-soft">
                        {signal.why}
                      </p>
                    );
                  }
                  if (distilled) {
                    return (
                      <div className="mt-2 space-y-1.5 text-[13px] leading-6 text-ink-soft">
                        <p className="text-ink">{distilled.storySummary}</p>
                        <p className="border-l-2 border-gold/60 pl-3 text-[12.5px] text-ink-soft">
                          <span className="mr-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-gold">
                            Desk signal lens
                          </span>
                          {distilled.whyItMatters}
                        </p>
                      </div>
                    );
                  }
                  return null;
                })()}
                {signal.reasons.length > 0 ? (
                  <p className="mt-2 text-[11px] leading-5 text-muted">
                    Why it ranks here: {signal.reasons.join(" · ")}
                  </p>
                ) : null}
                <p className="mt-2 border-t border-rule pt-2 text-[11.5px] leading-5 text-muted">
                  <span className="font-semibold uppercase tracking-[0.12em]">Next check</span>{" "}
                  {signal.watch}
                  <span className="block">Confidence: {signal.confidenceReason}.</span>
                </p>
              </li>
            ))}
          </ol>
          {brief.signals.length === 0 ? (
            <p className="mt-4 text-[13.5px] leading-6 text-ink-soft">
              Nothing cleared the bar this cycle.
            </p>
          ) : null}
        </div>

        {/* The ignore list & cross-source clusters — collapse cleanly when empty */}
        {brief.skipped.length === 0 && brief.clusters.length === 0 ? (
          <div className="mt-10 flex flex-wrap items-center justify-between gap-3 rounded-sm border border-rule bg-surface px-5 py-3.5 text-[12.5px] text-muted">
            <span>
              No consumer noise required suppression and no duplicate cross-source clusters appeared in this cycle.
            </span>
            <span className="shrink-0">
              <Link href="/methodology" className="underline decoration-gold/60 underline-offset-4 hover:text-gold">
                Methodology
              </Link>{" "}
              ·{" "}
              <Link href="/sources" className="underline decoration-gold/60 underline-offset-4 hover:text-gold">
                Source registry
              </Link>
            </span>
          </div>
        ) : (
          <div className={`mt-10 grid gap-6 ${brief.skipped.length > 0 && brief.clusters.length > 0 ? "md:grid-cols-2" : ""}`}>
            {brief.skipped.length > 0 ? (
              <div className="paper-card p-5">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
                  Noise we skipped ({brief.skipped.length})
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {brief.skipped.map((item, i) => (
                    <li key={`${item.title}-${i}`} className="text-[13px] leading-5 text-ink-soft">
                      <span className="text-ink">{item.title}</span>
                      <span className="text-muted"> · {item.sourceLabel}</span>
                      <span className="block text-[11.5px] text-muted">{item.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {brief.clusters.length > 0 ? (
              <div className="paper-card p-5">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">
                  Same story, several desks ({brief.clusters.length})
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {brief.clusters.slice(0, 5).map((cluster, i) => (
                    <li key={`${cluster.title}-${i}`} className="text-[13px] leading-5 text-ink-soft">
                      <span className="text-ink">{cluster.title}</span>
                      <span className="block text-[11.5px] text-muted">
                        {cluster.sources.join(" · ")} — counted once
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-4 border-t border-rule pt-3 text-[11.5px] leading-5 text-muted">
                  How the ranking, the basis labels and the model disclosure work:{" "}
                  <Link href="/methodology" className="underline decoration-gold/60 underline-offset-4 hover:text-gold">
                    methodology
                  </Link>{" "}
                  ·{" "}
                  <Link href="/sources" className="underline decoration-gold/60 underline-offset-4 hover:text-gold">
                    the source registry
                  </Link>
                </p>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}
