"use client";

import Link from "next/link";
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { categoryColor, primaryCategory } from "@/lib/categories";
import { storyPath } from "@/lib/storySlug";
import type { DailyReport, ImpactDimension } from "@/lib/types";
import { IMPACT_DIMENSIONS } from "@/lib/types";

const IMPACT_COLOR: Record<ImpactDimension, string> = {
  "Information Security": "#b3122d",
  Technology: "#3b82f6",
  Innovation: "#d4a64a",
  "Lifestyle & Hacks": "#2e7d5b",
};

export function ReportCharts({ report }: { report: DailyReport }) {
  const impactData = IMPACT_DIMENSIONS.map((d) => ({
    name: d,
    count: report.events.filter((e) => e.impacts.includes(d)).length,
    color: IMPACT_COLOR[d],
  })).filter((d) => d.count > 0);

  const topStories = [...report.events]
    .sort(
      (a, b) =>
        (b.enrichment?.impactScore ?? 55) +
        (b.alsoOn?.length ?? 0) * 8 -
        ((a.enrichment?.impactScore ?? 55) + (a.alsoOn?.length ?? 0) * 8),
    )
    .slice(0, 5)
    .map((story) => {
      const desk = primaryCategory(story.categories);
      return {
        id: story.id,
        title: story.title,
        href: storyPath(story),
        desk,
        color: categoryColor(desk),
        impactScore: story.enrichment?.impactScore ?? 60,
        corroboration: 1 + (story.alsoOn?.length ?? 0),
      };
    });

  return (
    <section className="border-b border-rule bg-surface-2">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-5 py-10 sm:px-8 md:grid-cols-2">
        <div>
          <h3 className="text-[11px] uppercase tracking-[0.24em] text-gold">
            Signals by impact dimension
          </h3>
          <div className="mt-4 h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={impactData} margin={{ left: -10, right: 8, top: 8 }}>
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 11, fill: "#7a8499" }}
                  interval={0}
                  angle={-12}
                  textAnchor="end"
                  height={56}
                />
                <YAxis tick={{ fontSize: 11, fill: "#7a8499" }} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  contentStyle={{
                    fontSize: 12,
                    borderRadius: 6,
                    border: "1px solid rgba(255,255,255,0.10)",
                    background: "#161e30",
                    color: "#e8eaf0",
                  }}
                />
                <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                  {impactData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="text-[11px] uppercase tracking-[0.24em] text-gold">
              Highest-impact storylines in this briefing
            </h3>
            <Link href="/analytics" className="text-[11px] font-semibold text-gold-ink hover:underline">
              Full Data &amp; Money Flows →
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {topStories.map((st) => (
              <Link
                key={st.id}
                href={st.href}
                className="block rounded-sm border border-rule bg-surface p-3 transition hover:border-gold"
              >
                <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.12em]">
                  <span className="font-semibold" style={{ color: st.color }}>
                    {st.desk}
                  </span>
                  <span className="font-semibold text-gold-ink tnum">
                    Impact {st.impactScore}/100
                    {st.corroboration > 1 ? ` · ${st.corroboration} outlets` : ""}
                  </span>
                </div>
                <div className="mt-1 line-clamp-1 text-[13px] font-medium text-ink">{st.title}</div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-surface-3">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${Math.min(100, st.impactScore)}%`, background: st.color }}
                  />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
