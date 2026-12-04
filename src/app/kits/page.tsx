import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { listExecutionKits, UPCOMING_KIT_QUEUE } from "@/lib/kits/registry";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";
import { absUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Execution Operating Kits — Playbooks, Models & Evals | Navigators Insights",
  description:
    "Internet-challenged Execution Operating Kits combining real-formula Excel simulators, HTTP-verified buyer directories, contract redlines, creator charts, and AI agent packs.",
  path: "/kits",
  keywords: [
    "Execution Operating Kits",
    "Unit Economics Financial Model",
    "Industry Playbooks",
    "AI Agent Skill Packs",
    "Domain Eval Datasets",
  ],
});

export default function ExecutionKitsHubPage() {
  const kits = listExecutionKits();

  const itemListLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "NavigatorsLab Execution Operating Kits",
    url: absUrl("/kits"),
    description:
      "Done-for-you Execution Operating Kits uniting insider practitioner benchmarks, country structural alignment, interactive Excel simulators, contract redlines, and AI agent skill packs.",
    mainEntity: {
      "@type": "ItemList",
      itemListElement: kits.map((kit, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: absUrl(`/kits/${kit.slug}`),
        name: kit.title,
      })),
    },
  };

  return (
    <main className="min-h-screen bg-background">
      <JsonLd
        data={[
          buildBreadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Execution Kits", path: "/kits" },
          ]),
          itemListLd,
        ]}
      />
      <SiteNav />

      <header className="hero-grid border-b border-white/10 text-white">
        <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8">
          <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.26em] text-gold-soft">
            <span className="h-px w-9 bg-gold" />
            NavigatorsLab Execution Operating Kits · v3
          </div>
          <h1 className="mt-4 max-w-4xl font-serif-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Stop reading generic AI summaries. Ship with Internet-challenged Execution Kits.
          </h1>
          <p className="mt-4 max-w-3xl text-[15px] leading-7 text-white/75">
            Every kit decomposes deep practitioner interviews, challenges every number against live
            macro, tax, and regulatory sources, and compiles 7 functional deliverables: real-formula
            Excel simulators, HTTP-verified buyer/regulator directories, anti-trap contract
            redlines, broadcast creator charts, drop-in <code className="text-gold-soft">SKILL.md</code>{" "}
            agent advisors, and clean-room <code className="text-gold-soft">.jsonl</code> AI evals.
          </p>
          <div className="mt-8 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-white/15 bg-white/5 p-3.5">
              <div className="text-[10.5px] uppercase tracking-[0.16em] text-white/55">Value Stack</div>
              <div className="mt-1 font-serif-display text-2xl font-semibold text-gold">$125 → $19</div>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 p-3.5">
              <div className="text-[10.5px] uppercase tracking-[0.16em] text-white/55">Deliverables</div>
              <div className="mt-1 font-serif-display text-2xl font-semibold">7-Part ZIP</div>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 p-3.5">
              <div className="text-[10.5px] uppercase tracking-[0.16em] text-white/55">Buyer Lenses</div>
              <div className="mt-1 font-serif-display text-2xl font-semibold">3 Views</div>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 p-3.5">
              <div className="text-[10.5px] uppercase tracking-[0.16em] text-white/55">Quality Gate</div>
              <div className="mt-1 font-serif-display text-2xl font-semibold">&ge; 85 / 100</div>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-12 px-5 py-12 sm:px-8">
        {/* Live Flagship Kits */}
        <section>
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
            01 / Live Interactive Kits
          </div>
          <h2 className="mt-1 font-serif-display text-3xl font-semibold text-ink">
            Ready to Explore, Simulate &amp; Download
          </h2>

          <div className="mt-6 grid gap-6">
            {kits.map((kit) => (
              <article
                key={kit.slug}
                className="paper-card overflow-hidden border-t-4 border-t-gold p-6 sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.16em]">
                    <span className="rounded bg-gold/15 px-2.5 py-1 text-gold">{kit.badge}</span>
                    <span className="text-muted">{kit.sector}</span>
                    <span aria-hidden className="text-muted">·</span>
                    <span className="text-muted">{kit.jurisdiction}</span>
                  </div>
                  <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    Completeness {kit.completenessScore}/100 · ${kit.standaloneValueUsd} Value → ${kit.launchPriceUsd}
                  </div>
                </div>

                <h3 className="mt-3 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
                  <Link href={`/kits/${kit.slug}`} className="transition hover:text-gold">
                    {kit.title}
                  </Link>
                </h3>
                <p className="mt-2 max-w-4xl text-sm leading-6 text-ink-soft">{kit.heroThesis}</p>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <MiniMetric label="Challenged Claims" value={`${kit.challengedClaims.length} Verified`} />
                  <MiniMetric label="Live Directory" value={`${kit.directory.length} Entities`} />
                  <MiniMetric label="Contract Redlines" value={`${kit.contractRedlines.length} Clauses`} />
                  <MiniMetric label="AI Eval Scenarios" value={`${kit.evalScenarios.length} JSONL`} />
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link
                    href={`/kits/${kit.slug}`}
                    className="gold-gradient rounded-md px-5 py-2.5 text-sm font-semibold text-navy-deep shadow transition hover:brightness-105"
                  >
                    Open Interactive Kit &amp; Simulator →
                  </Link>
                  <Link
                    href={`/kits/${kit.slug}#simulator`}
                    className="rounded-md border border-rule px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-gold hover:text-gold"
                  >
                    Try Live 180-Day Cash-Trough Model
                  </Link>
                  <a
                    href={`/api/kits/${kit.slug}/download?artifact=xlsx`}
                    className="rounded-md border border-rule px-4 py-2.5 text-xs font-semibold text-ink-soft transition hover:border-gold hover:text-gold"
                  >
                    Sample Formula .xlsx ↓
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Upcoming Synthesis Queue */}
        <section>
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
            02 / Open-Internet Synthesis Queue
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
            Next Flagship Kits Under Adversarial Research
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Every upcoming kit must pass our 85/100 multi-source verification and working-calculator gate before publishing.
          </p>

          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {UPCOMING_KIT_QUEUE.map((item) => (
              <div key={item.slug} className="paper-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-[0.14em] text-muted">
                    <span>{item.sector}</span>
                    <span className="rounded bg-surface-2 px-2 py-0.5 text-gold">In Queue</span>
                  </div>
                  <h3 className="mt-2 font-serif-display text-xl font-semibold text-ink">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-[11px] text-muted">{item.jurisdiction}</p>
                  <p className="mt-2 text-xs leading-5 text-ink-soft">{item.summary}</p>
                  <ul className="mt-3 space-y-1 text-xs text-ink-soft">
                    {item.plannedDeliverables.map((d) => (
                      <li key={d}>• {d}</li>
                    ))}
                  </ul>
                </div>
                <div className="mt-5 flex items-center justify-between border-t border-rule pt-3 text-xs">
                  <span className="font-semibold text-gold">
                    ${item.standaloneValueUsd} Value → ${item.targetPriceUsd}
                  </span>
                  <Link href="/contact" className="font-semibold text-indigo underline">
                    Request Priority →
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

function MiniMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-rule bg-surface-2 px-3.5 py-2.5">
      <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted">{label}</div>
      <div className="mt-0.5 font-serif-display text-lg font-semibold text-ink">{value}</div>
    </div>
  );
}
