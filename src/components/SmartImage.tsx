"use client";

import { useState } from "react";
import { normalizeImageUrl } from "@/lib/imageUrl";

function monogramOf(label: string): string {
  const words = label.split(/\s+/).filter(Boolean);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return (label[0] ?? "?").toUpperCase();
}

function proxiedSrc(src?: string): string | undefined {
  // Same-origin assets (generated portraits under /api/…) need no proxy.
  if (src?.startsWith("/") && !src.startsWith("//")) return src;
  const url = normalizeImageUrl(src);
  if (!url) return undefined;
  return `/api/img?u=${encodeURIComponent(url)}`;
}

/**
 * Publisher thumbnail via same-origin proxy, with a designed fallback.
 * Cached images often skip onLoad — we also read img.complete so a cache
 * hit still reveals the photo instead of leaving the fallback up.
 */
export function SmartImage({
  src,
  alt,
  className,
  fallbackLabel,
  fallbackAccent = "#394f7d",
}: {
  src?: string;
  alt: string;
  className: string;
  fallbackLabel: string;
  fallbackAccent?: string;
}) {
  const display = proxiedSrc(src);
  const [status, setStatus] = useState<{ src?: string; loaded: boolean; failed: boolean }>({
    loaded: false,
    failed: false,
  });
  const loaded = Boolean(display) && status.src === display && status.loaded;
  const failed = Boolean(display) && status.src === display && status.failed;
  const showFallback = !display || failed || !loaded;

  const syncFromImg = (el: HTMLImageElement | null) => {
    if (!el || !display) return;
    if (el.complete && el.naturalWidth > 0) {
      setStatus((prev) =>
        prev.src === display && prev.loaded && !prev.failed
          ? prev
          : { src: display, loaded: true, failed: false },
      );
      return;
    }
    if (el.complete && el.naturalWidth === 0) {
      setStatus((prev) =>
        prev.src === display && prev.failed
          ? prev
          : { src: display, loaded: false, failed: true },
      );
    }
  };

  return (
    <div className={`relative overflow-hidden ${className}`}>
      {showFallback ? (
        <div
          role="img"
          aria-label={alt}
          className="absolute inset-0 flex items-center justify-center"
          style={{
            background: `linear-gradient(135deg, ${fallbackAccent}2e 0%, ${fallbackAccent}14 55%, #0c172b0d 100%)`,
          }}
        >
          <div
            aria-hidden
            className="absolute inset-0 opacity-40"
            style={{
              backgroundImage:
                "radial-gradient(circle at 85% 15%, rgba(255,255,255,0.20), transparent 34%), radial-gradient(circle at 12% 88%, rgba(12,23,43,0.16), transparent 40%)",
            }}
          />
          {/* w-full matters: without it this column is shrink-to-fit, so the
              label's max-width resolves against its own text and a short
              word truncates to "ENGAD…" even with the room to show it. */}
          <div className="relative flex w-full flex-col items-center gap-2 px-4 text-center">
            <span
              className="flex h-12 w-12 items-center justify-center rounded-sm border font-serif-display text-lg font-semibold"
              style={{
                color: fallbackAccent,
                borderColor: `${fallbackAccent}66`,
                background: `${fallbackAccent}14`,
              }}
            >
              {monogramOf(fallbackLabel)}
            </span>
            <span
              className="max-w-full truncate text-[10px] font-semibold uppercase tracking-[0.18em]"
              style={{ color: fallbackAccent }}
            >
              {fallbackLabel}
            </span>
          </div>
        </div>
      ) : null}
      {display && !failed ? (
        // Feed/API thumbnail from an unknown CDN, proxied same-origin.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={display}
          src={display}
          alt={loaded ? alt : ""}
          className={`absolute inset-0 h-full w-full object-cover ${loaded ? "opacity-100" : "opacity-0"}`}
          loading="lazy"
          ref={syncFromImg}
          onLoad={() =>
            setStatus((prev) =>
              prev.src === display && prev.loaded ? prev : { src: display, loaded: true, failed: false },
            )
          }
          onError={() =>
            setStatus((prev) =>
              prev.src === display && prev.failed ? prev : { src: display, loaded: false, failed: true },
            )
          }
        />
      ) : null}
    </div>
  );
}
