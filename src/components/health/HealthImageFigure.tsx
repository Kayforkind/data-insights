"use client";

import { useState } from "react";
import type { HealthVisualAsset } from "@/lib/health/types";

/**
 * High-reliability visual plate for Health & Mind Atlas photography:
 * - Loads open public CDNs (Wikimedia Commons, YouTube thumbnails) directly
 *   from the reader's browser (`referrerPolicy="no-referrer"`) so multi-image
 *   galleries never trigger datacenter IP rate limits on `/api/img`.
 * - Falls back automatically to `/api/img?u=...` on primary load error, then
 *   to an editorial plate if both fail.
 */
export function HealthImageFigure({
  asset,
  aspectClass = "aspect-[16/10]",
  priority = false,
}: {
  asset: HealthVisualAsset;
  aspectClass?: string;
  priority?: boolean;
}) {
  const [stage, setStage] = useState<"direct" | "proxy" | "fallback">("direct");

  const isLocalStatic = asset.url.startsWith("/");
  const resolvedSrc =
    stage === "direct"
      ? asset.url
      : stage === "proxy" && !isLocalStatic
        ? `/api/img?u=${encodeURIComponent(asset.url)}`
        : null;

  return (
    <figure className="group flex flex-col overflow-hidden rounded-lg border border-rule bg-surface">
      <div className={`relative w-full overflow-hidden bg-[#0b1324] ${aspectClass}`}>
        {resolvedSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={resolvedSrc}
            alt={asset.alt}
            loading={priority ? "eager" : "lazy"}
            referrerPolicy="no-referrer"
            onError={() =>
              setStage((prev) =>
                prev === "direct" && !isLocalStatic ? "proxy" : "fallback",
              )
            }
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between bg-gradient-to-br from-[#13223d] to-[#080f1d] p-4 text-white">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-gold">
              Visual Reference Plate
            </span>
            <p className="font-serif-display text-sm font-medium text-white/90">{asset.alt}</p>
            <span className="text-[10.5px] text-white/55">{asset.credit}</span>
          </div>
        )}
      </div>
      <figcaption className="flex flex-1 flex-col justify-between gap-1.5 border-t border-rule bg-surface-2/40 p-3 text-xs">
        <p className="leading-5 text-ink-soft">{asset.caption}</p>
        <div className="flex items-center justify-between gap-2 text-[10.5px] text-muted">
          <span className="truncate">{asset.credit}</span>
          <a
            href={asset.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="shrink-0 font-medium text-gold hover:underline"
          >
            Source ↗
          </a>
        </div>
      </figcaption>
    </figure>
  );
}
