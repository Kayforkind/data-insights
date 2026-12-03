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
  const rawDisplay = proxiedSrc(src);
  const display = rawDisplay && rawDisplay.trim().length > 0 ? rawDisplay : undefined;
  const [status, setStatus] = useState<{ src?: string; loaded: boolean; failed: boolean }>({
    loaded: false,
    failed: false,
  });
  const loaded = Boolean(display) && status.src === display && status.loaded;
  const failed = Boolean(display) && status.src === display && status.failed;
  const showFallback = !display || failed || !loaded;
  const plateHeadline = alt.trim().length > 8 ? alt.trim() : null;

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
          aria-label={alt || fallbackLabel}
          className="absolute inset-0 flex flex-col justify-between p-4"
          style={{
            background: `linear-gradient(145deg, #121f38 0%, #0b1426 68%, #080f1d 100%)`,
            borderTop: `3px solid ${fallbackAccent}`,
          }}
        >
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(circle at 86% 14%, ${fallbackAccent}33, transparent 48%), linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)`,
              backgroundSize: "100% 100%, 24px 24px, 24px 24px",
            }}
          />
          <div className="relative flex items-center justify-between gap-2">
            <span
              className="inline-flex max-w-[75%] items-center gap-1.5 truncate rounded-sm border px-2 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.16em]"
              style={{
                color: fallbackAccent,
                borderColor: `${fallbackAccent}55`,
                background: `${fallbackAccent}18`,
              }}
            >
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: fallbackAccent }} />
              <span className="truncate">{fallbackLabel}</span>
            </span>
            <span
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm border font-serif-display text-xs font-semibold"
              style={{
                color: fallbackAccent,
                borderColor: `${fallbackAccent}55`,
                background: `${fallbackAccent}14`,
              }}
            >
              {monogramOf(fallbackLabel)}
            </span>
          </div>
          {plateHeadline ? (
            <p className="relative line-clamp-3 font-serif-display text-[13.5px] font-medium leading-snug text-white/85">
              {plateHeadline}
            </p>
          ) : (
            <div className="relative flex flex-1 items-center justify-center">
              <span
                className="text-[10px] font-semibold uppercase tracking-[0.22em] opacity-70"
                style={{ color: fallbackAccent }}
              >
                {fallbackLabel}
              </span>
            </div>
          )}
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
