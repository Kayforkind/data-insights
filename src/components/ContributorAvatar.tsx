"use client";

import { useState } from "react";
import type { Contributor } from "@/lib/contributors";

/**
 * Contributor portrait. Serves the generated editorial portrait photo from
 * public/avatars/{id}.jpg (see `npm run avatars`); if the image is missing or
 * fails to load, it falls back to the original locally-drawn SVG art so the
 * site never shows a broken avatar. To use your own images (Grok Imagine,
 * Google Flow, etc.), drop them at public/avatars/{id}.jpg — same filenames,
 * zero code changes.
 */
export function ContributorAvatar({ contributor, size = 64 }: { contributor: Contributor; size?: number }) {
  const [failed, setFailed] = useState(false);

  if (!failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- local static jpg; onError-driven SVG fallback needs a plain img
      <img
        src={`/avatars/${contributor.id}.jpg?v=2`}
        width={size}
        height={size}
        alt={`Portrait of ${contributor.name}`}
        loading="lazy"
        onError={() => setFailed(true)}
        className="shrink-0 rounded-full border-2 border-white/30 object-cover object-top shadow-lg"
      />
    );
  }

  return <SvgAvatar contributor={contributor} size={size} />;
}

/** Original local portrait art — intentionally illustrated, not a real person's likeness. */
function SvgAvatar({ contributor, size }: { contributor: Contributor; size: number }) {
  const skin = ["#f2c7a5", "#d99b72", "#b97854", "#efb58e"][contributor.avatarSeed % 4];
  const hair = ["#172033", "#3b241b", "#51351f", "#202020"][Math.floor(contributor.avatarSeed / 4) % 4];
  const tilt = contributor.avatarSeed % 7 - 3;
  const uid = contributor.id.replace(/[^a-z0-9]/gi, "");

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      role="img"
      aria-label={`Illustrated portrait of ${contributor.name}`}
      className="shrink-0 overflow-hidden rounded-full border-2 border-white/30 shadow-lg"
    >
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={contributor.secondary} />
          <stop offset="1" stopColor={contributor.accent} />
        </linearGradient>
        <linearGradient id={`shirt-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={contributor.accent} />
          <stop offset="1" stopColor={contributor.secondary} />
        </linearGradient>
      </defs>
      <rect width="100" height="100" fill={`url(#bg-${uid})`} />
      <circle cx="79" cy="18" r="22" fill="white" opacity="0.1" />
      <circle cx="16" cy="84" r="30" fill="black" opacity="0.12" />
      <g transform={`rotate(${tilt} 50 54)`}>
        <path d="M17 101 Q19 71 50 68 Q81 71 84 101Z" fill={`url(#shirt-${uid})`} />
        <path d="M39 70 L50 83 L61 70 L58 64 L42 64Z" fill={skin} opacity="0.95" />
        <ellipse cx="50" cy="48" rx="22" ry="27" fill={skin} />
        <path d="M28 48 Q24 17 51 17 Q78 16 73 50 Q67 34 57 32 Q44 39 29 35Z" fill={hair} />
        <path d="M30 40 Q27 26 40 20" stroke={hair} strokeWidth="7" fill="none" strokeLinecap="round" />
        <circle cx="42" cy="49" r="2" fill="#172033" />
        <circle cx="59" cy="49" r="2" fill="#172033" />
        <path d="M44 61 Q50 64 56 61" stroke="#8b4d3a" strokeWidth="2" fill="none" strokeLinecap="round" />
        <path d="M28 43 Q20 44 28 54" fill={skin} />
        <path d="M72 43 Q80 44 72 54" fill={skin} />
        {contributor.avatarSeed % 3 === 0 ? <path d="M38 53 Q50 59 62 53" stroke={hair} strokeWidth="2" fill="none" /> : null}
        {contributor.avatarSeed % 5 === 0 ? <path d="M39 48 L45 48 M55 48 L61 48" stroke="#172033" strokeWidth="2" /> : null}
      </g>
    </svg>
  );
}