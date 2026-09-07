"use client";

import { useState, type ReactNode } from "react";

/**
 * The brass switch (visual plan component kit #7) — Engine/Control room flavor.
 *
 * A 200ms press with spring-back; the active label lights gold. Consumes the
 * existing `.brass-switch` styles from globals.css (introduced with the
 * Observatory toggle in Phase 5) so every switch in the building is one
 * object. This generic version takes children and an onSwitch callback so
 * rooms can define what "switching" means (refresh machinery, restart
 * pipeline, toggle views).
 */

type Props = {
  /** Accessible label for the switch */
  label: string;
  /** Called on press; if it returns a promise, the switch shows a "working" state */
  onSwitch: () => void | Promise<void>;
  /** Currently active/lit position (for toggles) */
  active?: boolean;
  children: ReactNode;
  /** Extra classes for layout */
  className?: string;
};

export function BrassSwitch({ label, onSwitch, active = false, children, className = "" }: Props) {
  const [busy, setBusy] = useState(false);

  async function handlePress() {
    if (busy) return;
    setBusy(true);
    try {
      await onSwitch();
    } finally {
      // Spring-back happens on the control clock (200ms) even if the action
      // finished faster — the switch must feel mechanical, not instant.
      setTimeout(() => setBusy(false), 200);
    }
  }

  return (
    <span className={`brass-switch ${className}`}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        disabled={busy}
        onClick={handlePress}
      >
        {children}
      </button>
    </span>
  );
}
