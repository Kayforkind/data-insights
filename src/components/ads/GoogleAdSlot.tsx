"use client";

import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

export interface GoogleAdSlotProps {
  clientId: string;
  slotId?: string;
  format?: "auto" | "fluid" | "rectangle";
  className?: string;
}

/**
 * Policy-compliant Google AdSense display unit.
 *
 * - Renders `null` (zero empty boxes or layout shift) when AdSense is disabled
 *   or when no explicit `slotId` is configured (Auto Ads operate automatically
 *   from the `<head>` script without needing manual `<ins>` containers).
 * - Uses strictly `"Advertisement"` as the subtle heading (permitted by Google
 *   AdSense labeling guidelines).
 */
export function GoogleAdSlot({
  clientId,
  slotId,
  format = "auto",
  className = "",
}: GoogleAdSlotProps) {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!clientId || !slotId || pushedRef.current) return;
    pushedRef.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blocker or script still hydrating — never break the page.
    }
  }, [clientId, slotId]);

  if (!clientId || !slotId) return null;

  return (
    <aside
      aria-label="Advertisement"
      className={`my-6 rounded-md border border-rule/80 bg-surface/60 px-4 py-3 text-center ${className}`}
    >
      <div className="mb-2 text-[9.5px] font-medium uppercase tracking-[0.2em] text-muted">
        Advertisement
      </div>
      <div className="min-h-[90px] overflow-hidden">
        <ins
          className="adsbygoogle"
          style={{ display: "block" }}
          data-ad-client={clientId}
          data-ad-slot={slotId}
          data-ad-format={format}
          data-full-width-responsive="true"
        />
      </div>
    </aside>
  );
}
