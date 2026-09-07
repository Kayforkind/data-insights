"use client";

import { useState, type ReactNode } from "react";
import { Constellation, type ConstellationStar } from "./Constellation";

/**
 * The Observatory's view toggle (visual plan Phase 5).
 *
 * "Instruments" is the default: the momentum list, where every number is
 * written out. "Constellation" is the same data drawn as the sky — the
 * toggle exists because the plan forbids making visitors decode a shader
 * to learn what's accelerating. The switch is kit #7: a 200ms press with a
 * spring-back; the view you're in is the label lit gold.
 */
export function ObservatoryToggle({
  list,
  stars,
  edges,
}: {
  list: ReactNode;
  stars: ConstellationStar[];
  edges: [number, number][];
}) {
  const [view, setView] = useState<"instruments" | "constellation">("instruments");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="brass-switch" role="group" aria-label="Observatory view">
          <button type="button" aria-pressed={view === "instruments"} onClick={() => setView("instruments")}>
            Instruments
          </button>
          <button type="button" aria-pressed={view === "constellation"} onClick={() => setView("constellation")}>
            Constellation
          </button>
        </div>
        <p className="w-full text-[11px] text-muted sm:w-auto">
          {view === "instruments"
            ? "Every number written out."
            : "The same data as the sky — brightness is momentum, lines are shared stories."}
        </p>
      </div>

      <div className="mt-4">
        {view === "instruments" ? (
          list
        ) : (
          <figure className="instrument-frame">
            <figcaption className="museum-label absolute left-4 top-2.5">
              The sky of topics · positions seeded, never random
            </figcaption>
            <Constellation stars={stars} edges={edges} />
            <figcaption className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-rule px-4 py-3">
              {stars.map((s) => (
                <span key={s.topic} className="inline-flex items-center gap-1.5 text-[11px] text-ink-soft">
                  <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                  {s.topic}
                  <span className="tnum text-muted">{s.momentum.toFixed(1)}×</span>
                </span>
              ))}
            </figcaption>
          </figure>
        )}
      </div>
    </div>
  );
}
