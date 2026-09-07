import type { ReactNode } from "react";

/**
 * The brass plaque (visual plan Phase 2 — the Atrium; component kit #1).
 *
 * The atrium's stats mounted on the wall: a flat, engraved plate — double
 * hairline gold frame, serif tabular numeral, the museum label beneath.
 * Plaques don't float and don't lift; the room's numbers are architecture,
 * not cards. Numbers are set in serif with tabular figures because they are
 * exhibit facts (visual plan Part II, typography rule).
 */
export function BrassPlaque({
  value,
  label,
  sub,
}: {
  value: ReactNode;
  label: string;
  sub?: string;
}) {
  return (
    <div className="brass-plaque px-4 py-3.5">
      <div className="font-serif-display text-[26px] font-semibold leading-none tracking-tight text-ink tnum">
        {value}
      </div>
      <div className="museum-label mt-2">{label}</div>
      {sub ? <div className="mt-0.5 text-[11px] text-muted">{sub}</div> : null}
    </div>
  );
}
