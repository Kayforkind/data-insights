"use client";

import dynamic from "next/dynamic";
import { themeFor } from "@/lib/themes";
import type { NewsCategory } from "@/lib/types";
import type { BackdropPattern } from "@/lib/themes";

const ThemeScene = dynamic(() => import("./ThemeScene"), { ssr: false });

/**
 * Living backdrop for a category: an animated SVG scene (or a Three.js canvas
 * for Gaming/Space) rendered behind the hero. Pure CSS animations, paused for
 * reduced-motion users.
 */
export function CategoryBackdrop({ category }: { category: NewsCategory }) {
  const theme = themeFor(category);
  const accent = theme.gradient[1];

  return (
    <div className="backdrop-host absolute inset-0 overflow-hidden" aria-hidden>
      {theme.pattern === "scene3d" && theme.scene3d ? (
        <ThemeScene scene={theme.scene3d} />
      ) : (
        <Pattern pattern={theme.pattern} accent={accent} />
      )}
      {/* Legibility gradient for whatever sits on top */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
    </div>
  );
}

function Pattern({ pattern, accent }: { pattern: BackdropPattern; accent: string }) {
  switch (pattern) {
    case "neural":
      return <Neural accent={accent} />;
    case "circuit":
      return <Circuit accent={accent} />;
    case "waves":
      return <Waves accent={accent} />;
    case "globe":
      return <Globe accent={accent} />;
    case "helix":
      return <Helix accent={accent} />;
    case "bars":
      return <Bars accent={accent} />;
    case "molecules":
      return <Molecules accent={accent} />;
    case "stripes":
      return <Stripes accent={accent} />;
    case "pulse":
      return <Pulse accent={accent} />;
    default:
      return <Dots accent={accent} />;
  }
}

const W = 800;
const H = 400;

function Neural({ accent }: { accent: string }) {
  const nodes = Array.from({ length: 14 }, (_, i) => ({
    x: 60 + (i % 7) * 115,
    y: 70 + Math.floor(i / 7) * 190 + (i % 3) * 26,
  }));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="backdrop-svg" preserveAspectRatio="xMidYMid slice">
      {nodes.slice(0, -1).map((n, i) => {
        const m = nodes[(i * 3 + 5) % nodes.length];
        return (
          <line key={i} x1={n.x} y1={n.y} x2={m.x} y2={m.y} stroke={accent} strokeWidth="1.4" opacity="0.4" className="bd-dash" style={{ animationDelay: `${i * 0.35}s` }} />
        );
      })}
      {nodes.map((n, i) => (
        <circle key={i} cx={n.x} cy={n.y} r="5" fill={accent} opacity="0.75" className="bd-blink" style={{ animationDelay: `${i * 0.3}s` }} />
      ))}
    </svg>
  );
}

function Circuit({ accent }: { accent: string }) {
  const rows = [70, 160, 250, 330];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="backdrop-svg" preserveAspectRatio="xMidYMid slice">
      {rows.map((y, r) => (
        <g key={r}>
          <line x1="0" y1={y} x2={W} y2={y} stroke={accent} strokeWidth="1.2" opacity="0.3" />
          {Array.from({ length: 6 }, (_, i) => {
            const x = 70 + i * 130 + r * 17;
            return (
              <g key={i}>
                <rect x={x} y={y - 7} width="14" height="14" fill="none" stroke={accent} strokeWidth="1.4" opacity="0.6" />
                <circle cx={x + 60} cy={y} r="3" fill={accent} className="bd-blink" style={{ animationDelay: `${(r + i) * 0.28}s` }} />
                <line x1={x + 14} y1={y} x2={x + 57} y2={y} stroke={accent} strokeWidth="1.2" opacity="0.35" className="bd-dash" style={{ animationDelay: `${i * 0.2 + r * 0.1}s` }} />
              </g>
            );
          })}
        </g>
      ))}
    </svg>
  );
}

function Waves({ accent }: { accent: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="backdrop-svg" preserveAspectRatio="xMidYMid slice">
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d={`M-100 ${140 + i * 90} Q 100 ${90 + i * 90}, 300 ${140 + i * 90} T 700 ${140 + i * 90} T 1100 ${140 + i * 90}`}
          fill="none"
          stroke={accent}
          strokeWidth={2.2 - i * 0.5}
          opacity={0.5 - i * 0.12}
          className="bd-drift"
          style={{ animationDuration: `${9 + i * 4}s`, animationDelay: `${i * -3}s` }}
        />
      ))}
    </svg>
  );
}

function Globe({ accent }: { accent: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="backdrop-svg" preserveAspectRatio="xMidYMid slice">
      <g transform="translate(400 200)" stroke={accent} fill="none" strokeWidth="1.3" opacity="0.55">
        <circle r="150" />
        <ellipse rx="150" ry="58" />
        <ellipse rx="150" ry="105" />
        <ellipse rx="58" ry="150" />
        <ellipse rx="105" ry="150" />
        <line x1="-150" x2="150" y1="0" y2="0" />
        <g className="bd-spin-slow">
          <line x1="-150" x2="150" y1="0" y2="0" opacity="0.8" strokeWidth="2" />
        </g>
      </g>
    </svg>
  );
}

function Helix({ accent }: { accent: string }) {
  const rungs = Array.from({ length: 11 }, (_, i) => i);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="backdrop-svg" preserveAspectRatio="xMidYMid slice">
      {rungs.map((i) => {
        const x = 70 + i * 66;
        const yA = 200 + Math.sin(i * 0.62) * 120;
        const yB = 200 - Math.sin(i * 0.62) * 120;
        return (
          <g key={i}>
            <line x1={x} y1={yA} x2={x} y2={yB} stroke={accent} strokeWidth="1.2" opacity="0.35" />
            <circle cx={x} cy={yA} r="6" fill={accent} opacity="0.8" className="bd-blink" style={{ animationDelay: `${i * 0.22}s` }} />
            <circle cx={x} cy={yB} r="6" fill={accent} opacity="0.5" className="bd-blink" style={{ animationDelay: `${i * 0.22 + 0.4}s` }} />
          </g>
        );
      })}
      <path d={`M70 80 ${rungs.map((i) => `L${70 + i * 66} ${200 + Math.sin(i * 0.62) * 120}`).join(" ")}`} fill="none" stroke={accent} strokeWidth="2" opacity="0.5" />
      <path d={`M70 320 ${rungs.map((i) => `L${70 + i * 66} ${200 - Math.sin(i * 0.62) * 120}`).join(" ")}`} fill="none" stroke={accent} strokeWidth="2" opacity="0.5" />
    </svg>
  );
}

function Bars({ accent }: { accent: string }) {
  const bars = [90, 150, 120, 200, 170, 250, 220, 300];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="backdrop-svg" preserveAspectRatio="xMidYMid slice">
      {bars.map((h, i) => (
        <rect
          key={i}
          x={60 + i * 90}
          y={360 - h}
          width="46"
          height={h}
          fill={accent}
          opacity="0.28"
          className="bd-grow"
          style={{ animationDelay: `${i * 0.18}s`, transformOrigin: `center ${360}px` }}
        />
      ))}
      <polyline
        points={bars.map((h, i) => `${83 + i * 90},${360 - h - 18}`).join(" ")}
        fill="none"
        stroke={accent}
        strokeWidth="2.5"
        opacity="0.85"
        className="bd-dash"
      />
    </svg>
  );
}

function Molecules({ accent }: { accent: string }) {
  const mols = [
    { x: 140, y: 120 }, { x: 300, y: 260 }, { x: 520, y: 110 }, { x: 660, y: 270 },
  ];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="backdrop-svg" preserveAspectRatio="xMidYMid slice">
      {mols.map((m, i) => (
        <g key={i} className="bd-float" style={{ animationDelay: `${i * 1.1}s` }}>
          <circle cx={m.x} cy={m.y} r="26" fill="none" stroke={accent} strokeWidth="1.6" opacity="0.7" />
          <circle cx={m.x + 44} cy={m.y + 30} r="13" fill="none" stroke={accent} strokeWidth="1.4" opacity="0.55" />
          <line x1={m.x + 18} y1={m.y + 12} x2={m.x + 36} y2={m.y + 24} stroke={accent} strokeWidth="1.4" opacity="0.5" />
          <circle cx={m.x} cy={m.y} r="5" fill={accent} opacity="0.9" className="bd-blink" style={{ animationDelay: `${i * 0.4}s` }} />
        </g>
      ))}
    </svg>
  );
}

function Stripes({ accent }: { accent: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="backdrop-svg" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="bd-stripes" width="46" height="46" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
          <rect width="18" height="46" fill={accent} opacity="0.16" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#bd-stripes)" className="bd-slide" />
    </svg>
  );
}

function Pulse({ accent }: { accent: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="backdrop-svg" preserveAspectRatio="xMidYMid slice">
      {[0, 1, 2].map((i) => (
        <circle key={i} cx={W / 2} cy={H / 2} r={40 + i * 26} fill="none" stroke={accent} strokeWidth="1.6" opacity="0.5" className="bd-ping" style={{ animationDelay: `${i * 1.1}s` }} />
      ))}
      <circle cx={W / 2} cy={H / 2} r="7" fill={accent} />
    </svg>
  );
}

function Dots({ accent }: { accent: string }) {
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="backdrop-svg" preserveAspectRatio="xMidYMid slice">
      <defs>
        <pattern id="bd-dots" width="34" height="34" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="2.4" fill={accent} opacity="0.4" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill="url(#bd-dots)" className="bd-breathe" />
    </svg>
  );
}
