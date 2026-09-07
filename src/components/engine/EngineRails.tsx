"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * The Engine Room machinery (visual plan Phase 6 — the Engine Room).
 *
 * Agents as stations along labeled rails — the SVG fallback the plan
 * explicitly prefers ("the SVG version can be labeled, which may make it
 * better"). Each rail is a colored stream; while a station's desk is
 * active (hover/focus), its stream brightens and its dashes flow. No GL:
 * this room is pure SVG + CSS on the room clock, and the door-wipe handles
 * navigation so stations use the router, not hard redirects.
 *
 * Honesty rule: the machinery visualizes the *desk structure* (which agent
 * covers which category rail). It does not fake runtime activity — there is
 * no agent process to observe, so nothing pretends to run.
 */

export type RailStation = {
  id: string;
  name: string;
  role: string;
  href: string;
  accent: string;
  category: string;
};

type Props = {
  stations: RailStation[];
};

export function EngineRails({ stations }: Props) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const router = useRouter();

  const railCount = stations.length;
  const height = Math.max(railCount * 78 + 90, 200);

  return (
    <div className="engine-rails" role="img" aria-label="Agent desks as stations along category rails">
      <svg
        viewBox={`0 0 1000 ${height}`}
        preserveAspectRatio="xMidYMid meet"
        className="engine-rails-svg"
      >
        {/* Main feeder rail */}
        <line x1="0" y1="45" x2="1000" y2="45" className="engine-rail-feeder" />
        <text x="8" y="30" className="engine-rail-label">SIGNAL FEED</text>

        {stations.map((station, i) => {
          const y = 90 + i * 78;
          const isActive = activeId === station.id;
          return (
            <g
              key={station.id}
              className={`engine-station ${isActive ? "engine-station-active" : ""}`}
              onMouseEnter={() => setActiveId(station.id)}
              onMouseLeave={() => setActiveId(null)}
              onFocus={() => setActiveId(station.id)}
              onBlur={() => setActiveId(null)}
              tabIndex={0}
              role="link"
              aria-label={`${station.name} — ${station.role} (${station.category})`}
              onClick={() => router.push(station.href)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  router.push(station.href);
                }
              }}
            >
              {/* Branch from feeder */}
              <line x1="30" y1="45" x2="30" y2={y} stroke={station.accent} strokeWidth="1" opacity="0.35" />
              {/* The rail stream */}
              <line
                x1="30"
                y1={y}
                x2="960"
                y2={y}
                stroke={station.accent}
                strokeWidth={isActive ? 2.5 : 1.5}
                strokeDasharray="10 6"
                className="engine-rail-stream"
                opacity={isActive ? 0.95 : 0.5}
              />
              {/* The station: a labeled node */}
              <circle cx="30" cy={y} r="7" fill={station.accent} className="engine-station-node" />
              <circle cx="30" cy={y} r="11" fill="none" stroke={station.accent} strokeWidth="1" opacity="0.4" />
              <text x="52" y={y - 4} className="engine-station-name">
                {station.name}
              </text>
              <text x="52" y={y + 14} className="engine-station-role">
                {station.role} · {station.category}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
