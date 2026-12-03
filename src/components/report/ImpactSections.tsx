import type { DailyReport, ImpactDimension, ReportEvent } from "@/lib/types";
import { buildScoutReport } from "@/lib/scoutReport";
import { EventCard } from "./EventCard";

const DIM_BLURB: Record<ImpactDimension, string> = {
  "Information Security":
    "Threats, vulnerabilities, breaches, and compliance signals that may shift your risk posture.",
  Technology:
    "Platform, infra, and ecosystem shifts that could reshape build vs. buy decisions.",
  Innovation:
    "Funding, research, and product signals indicating where the frontier is moving.",
  "Lifestyle & Hacks":
    "Behavior, workflow, and consumer-trend signals that hint at demand shifts.",
};

/**
 * Impact sections: each story is assigned at most once across the entire
 * exhibit grid (and avoids repeating top signals already expanded in the
 * Scout Brief above when additional signals are available).
 */
export function ImpactSections({ report }: { report: DailyReport }) {
  const scout = buildScoutReport(report.events, report.generatedAt);
  const scoutSignalIds = new Set(scout.signals.map((s) => s.id));
  const nonScoutCount = report.events.filter((e) => !scoutSignalIds.has(e.id)).length;

  // Exclude already-expanded Scout Brief stories when enough remaining signals exist,
  // and strictly deduplicate across impact dimensions so zero EventCards duplicate.
  const seenIds = new Set<string>(nonScoutCount >= 4 ? scoutSignalIds : []);
  const activeSections: { dimension: ImpactDimension; events: ReportEvent[] }[] = [];

  for (const section of report.byImpact) {
    const unique: ReportEvent[] = [];
    for (const event of section.events) {
      if (seenIds.has(event.id)) continue;
      seenIds.add(event.id);
      unique.push(event);
    }
    if (unique.length > 0) {
      activeSections.push({ dimension: section.dimension, events: unique });
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
      {activeSections.map((section, i) => {
        const initial = section.events.slice(0, 6);
        const overflow = section.events.slice(6);
        return (
          <section key={section.dimension} className="mt-10 first:mt-0">
            <div className="flex items-baseline justify-between border-b border-rule pb-3">
              <div className="flex items-baseline gap-3">
                <span className="shrink-0 font-serif-display text-sm text-gold tnum">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h2 className="font-serif-display text-2xl font-semibold text-ink">
                  {section.dimension}
                </h2>
              </div>
              <span className="tnum text-xs text-muted">
                {section.events.length} signal{section.events.length === 1 ? "" : "s"}
              </span>
            </div>
            <p className="mt-3 max-w-3xl text-[13px] leading-relaxed text-ink-soft">
              {DIM_BLURB[section.dimension]}
            </p>

            <div className="mt-5 grid grid-cols-1 gap-5 md:grid-cols-2">
              {initial.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>

            {overflow.length > 0 ? (
              <details className="mt-4">
                <summary className="cursor-pointer list-none rounded-sm border border-rule bg-surface px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.14em] text-gold transition hover:border-gold">
                  Show {overflow.length} more {section.dimension} signal{overflow.length === 1 ? "" : "s"} ↓
                </summary>
                <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2">
                  {overflow.map((e) => (
                    <EventCard key={e.id} event={e} />
                  ))}
                </div>
              </details>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
