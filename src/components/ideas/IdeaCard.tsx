import Link from "next/link";
import { categoryColor } from "@/lib/categories";
import type { GeneratedIdea } from "@/lib/types";
import { PostedDate } from "@/components/PostedDate";

function Meter({ label, value }: { label: string; value: number }) {
  return (
    <span className="inline-flex items-center gap-1.5" title={`${label}: ${value}/100`}>
      <span className="text-[9.5px] uppercase tracking-[0.12em] text-muted">{label}</span>
      <span className="h-1 w-10 overflow-hidden rounded-full bg-surface-3">
        <span
          className="block h-full rounded-full bg-gradient-to-r from-indigo to-gold"
          style={{ width: `${value}%` }}
        />
      </span>
      <span className="text-[10px] font-semibold text-ink-soft tnum">{value}</span>
    </span>
  );
}

export function IdeaCard({ idea }: { idea: GeneratedIdea }) {
  const primary = idea.categories[0];
  const color = primary ? categoryColor(primary) : "#758093";

  return (
    <article className="paper-card paper-card-hover flex h-full flex-col p-5">
      {/* Chips + meters */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        {primary ? (
          <span
            className="inline-flex items-center rounded-sm px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-white"
            style={{ background: color }}
          >
            {primary}
          </span>
        ) : (
          <span />
        )}
        <span className="flex items-center gap-3">
          <Meter label="Novelty" value={idea.novelty} />
          <Meter label="Build" value={idea.feasibility} />
        </span>
      </div>

      {/* Title */}
      <h3 className="mt-3 font-serif-display text-xl font-semibold leading-snug text-ink">
        {idea.title}
      </h3>

      {/* Problem — always the lead */}
      <div className="mt-3 rounded-sm border-l-2 bg-surface-2/60 px-3 py-2.5" style={{ borderColor: color }}>
        <div className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-muted">
          Problem it solves
        </div>
        <p className="mt-1 text-[13.5px] font-medium leading-6 text-ink">{idea.problem}</p>
      </div>

      {/* The spark — inspiration, traced to the story */}
      <Link
        href={`/story/${idea.storyId}`}
        className="group mt-3 flex w-full items-start gap-2 text-[12.5px] leading-5 text-ink-soft transition hover:text-gold"
      >
        <span aria-hidden className="mt-0.5 text-[11px]">💡</span>
        <span className="min-w-0">
          <span className="font-semibold text-gold">The spark: </span>
          {idea.inspiration}
          <span className="mt-1 block truncate text-[11px] text-muted group-hover:text-gold">
            From: {idea.storyTitle} ↗
          </span>
        </span>
      </Link>

      {/* High-level description */}
      <p className="mt-3 flex-1 text-[13px] leading-6 text-ink-soft">{idea.description}</p>

      {/* Validation plan — how to test this before building it */}
      {idea.validation ? (
        <details className="mt-3 rounded-sm border border-indigo/40 bg-indigo/[0.05] px-3 py-2.5">
          <summary className="cursor-pointer list-none text-[10px] font-semibold uppercase tracking-[0.16em] text-indigo">
            <span aria-hidden>⚗ </span>How to validate this first
          </summary>
          <div className="mt-2 space-y-2 text-[12.5px] leading-5 text-ink">
            <p>
              <span className="font-semibold text-ink-soft">Bet: </span>
              {idea.validation.hypothesis}
            </p>
            <p>
              <span className="font-semibold text-ink-soft">First test: </span>
              {idea.validation.firstExperiment}
            </p>
            <p>
              <span className="font-semibold text-ink-soft">Prove/kill metric: </span>
              {idea.validation.successMetric}
            </p>
            {idea.validation.weekOne.length > 0 ? (
              <ol className="space-y-1">
                {idea.validation.weekOne.map((step, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="tnum text-indigo">{i + 1}.</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            ) : null}
            <p className="text-[11px] uppercase tracking-[0.1em] text-muted">
              Cost: {idea.validation.costEstimate}
            </p>
          </div>
        </details>
      ) : null}

      {/* Meta rows */}
      <div className="mt-4 space-y-1.5 border-t border-rule pt-3 text-[11.5px] leading-5 text-muted">
        {idea.audience ? (
          <p>
            <span className="font-semibold text-ink-soft">For: </span>
            {idea.audience}
          </p>
        ) : null}
        {idea.whyNow ? (
          <p>
            <span className="font-semibold text-ink-soft">Why now: </span>
            {idea.whyNow}
          </p>
        ) : null}
        {idea.approach ? (
          <p>
            <span className="font-semibold text-ink-soft">MVP: </span>
            {idea.approach.replace(/^(?:mvp\s*:\s*|mvp\s+is\s+)/i, (m) =>
              m.toLowerCase().includes("is") ? "A " : "",
            ).replace(/^A a\s+/i, "A ").replace(/^A an\s+/i, "An ")}
          </p>
        ) : null}
      </div>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between text-[10px] uppercase tracking-[0.12em] text-muted">
        <span>Market signal · {idea.marketSignal}/100</span>
        <PostedDate at={idea.generatedAt} className="normal-case tracking-normal" />
      </div>
    </article>
  );
}
