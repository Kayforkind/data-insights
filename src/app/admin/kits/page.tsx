import type { Metadata } from "next";
import Link from "next/link";
import { isAdminSession } from "@/lib/adminAuth";
import { AdminGate } from "@/components/admin/AdminGate";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { listExecutionKits, UPCOMING_KIT_QUEUE } from "@/lib/kits/registry";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Execution Operating Kits Lab (Admin Review) — Navigators Insights",
  description:
    "Private admin review hub for Execution Operating Kits prototypes, downloadable simulators, and the recorded v3 Master Plan.",
  robots: { index: false, follow: false },
};

const VALUE_STACK_ROWS = [
  {
    num: "01",
    deliverable: "Interactive P&L & 180-Day Cash-Trough Simulator",
    value: "$25",
    format: "Web sliders + 4-sheet OpenXML .xlsx with real Excel formulas",
  },
  {
    num: "02",
    deliverable: "HTTP-Verified Ecosystem Directory + Outreach Scripts",
    value: "$20",
    format: "22 live-checked entities (.csv + .xlsx tab) + 3 pitch scripts",
  },
  {
    num: "03",
    deliverable: '"Anti-Trap" Contract Redlines & Deal Shield',
    value: "$20",
    format: "7 protective clauses (.md + deal-memo integration)",
  },
  {
    num: "04",
    deliverable: "Internet-Challenged Master Dossier + Country Structural Matrix",
    value: "$15",
    format: "World Bank 2025 + SBP/FBR alignment + ?t= source verification",
  },
  {
    num: "05",
    deliverable: "Creator & Presenter Media Pack",
    value: "$15",
    format: "2 broadcast SVG charts + 8 viral hooks + 6-act script outline",
  },
  {
    num: "06",
    deliverable: "Drop-In Personal Domain Advisor AI Pack",
    value: "$15",
    format: "SKILL.md advisor pack for Claude, ChatGPT, Cursor & Antigravity",
  },
  {
    num: "07",
    deliverable: '"Stress-Test My Plan" API + Clean-Room .jsonl Evals + Live Deltas',
    value: "$15",
    format: "Live scenario verdict engine + 16 clean-room .jsonl eval items",
  },
] as const;

const PIPELINE_STAGES = [
  {
    stage: "Stage 1",
    title: "Lossless Claim Decomposition",
    detail:
      "Extract 50–100 granular numeric, operational, and contractual claims per practitioner interview (with local CUDA faster-whisper fallback for code-switched audio); discard raw transcripts immediately.",
  },
  {
    stage: "Stage 2",
    title: "Country / State Structural Matrix",
    detail:
      "Anchor every domain to World Bank, FRED/Central Bank, tax, FX, and payment-rail baselines so insider anecdotes map cleanly to jurisdiction reality.",
  },
  {
    stage: "Stage 3",
    title: "Open-Internet Adversarial Challenge",
    detail:
      "Run Corroboration, Counter-Evidence, and Gap-Hunter passes across external sources ($0 via Oracle VM SearXNG + FreeLLMAPI) grading every claim Verified, Insider Benchmark, or Contested.",
  },
  {
    stage: "Stage 4",
    title: ">= 85/100 Completeness & Clean-Room Gate",
    detail:
      "Compile functional deliverables (.xlsx, .csv, redlines, SVG charts, SKILL.md, .jsonl) only when multi-source verification and working calculators pass quality gates.",
  },
  {
    stage: "Stage 5",
    title: "Living News Delta Watch",
    detail:
      "Auto-attach fresh stories from our 30-minute global ingest pipeline so regulatory, FX, and platform shifts keep every kit alive.",
  },
] as const;

export default async function AdminExecutionKitsPage() {
  if (!(await isAdminSession())) {
    return (
      <AdminGate
        nextPath="/admin/kits"
        title="Execution Operating Kits Lab"
        message="Sign in with your admin token to review Flagship Kit #1, interactive simulators, downloadable .xlsx/.zip bundles, and the recorded v3 Master Plan."
      />
    );
  }

  const kits = listExecutionKits();

  return (
    <main className="min-h-screen bg-background">
      <SiteNav />

      <header className="hero-grid border-b border-white/10 text-white">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-white/70">
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/admin" className="text-gold-soft hover:underline">
                ← Operator Desk (/admin)
              </Link>
              <span aria-hidden>·</span>
              <Link href="/admin/manager" className="text-white/75 hover:text-gold-soft hover:underline">
                Site Manager
              </Link>
              <span aria-hidden>·</span>
              <span className="uppercase tracking-[0.18em] text-gold-soft">
                Admin Prototype Review
              </span>
            </div>
            <span className="rounded border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-200">
              Private · Not Indexed / Not Public
            </span>
          </div>

          <h1 className="mt-4 max-w-4xl font-serif-display text-4xl font-semibold tracking-tight sm:text-5xl">
            Execution Operating Kits Lab (v3)
          </h1>
          <p className="mt-3 max-w-3xl text-[15px] leading-7 text-white/75">
            Private operator staging room for all{" "}
            <strong className="text-white">{kits.length} live Execution Operating Kits</strong>{" "}
            (Flagship #1 + Batch #1 of 5), downloadable Excel &amp; ZIP bundles, and the recorded{" "}
            <code className="text-gold-soft">v1 → v3</code> Master Plan. Public{" "}
            <code className="text-gold-soft">/kits</code> URLs redirect here and all{" "}
            <code className="text-gold-soft">/api/kits/*</code> endpoints enforce admin auth until
            you approve public launch. Batch #2 is paused awaiting your go-ahead.
          </p>

          <div className="mt-7 grid max-w-3xl grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-white/15 bg-white/5 p-3.5">
              <div className="text-[10.5px] uppercase tracking-[0.16em] text-white/55">Live Review Kits</div>
              <div className="mt-1 font-serif-display text-2xl font-semibold text-gold">{kits.length} Kits</div>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 p-3.5">
              <div className="text-[10.5px] uppercase tracking-[0.16em] text-white/55">Value Stack</div>
              <div className="mt-1 font-serif-display text-2xl font-semibold">$125+ → $19</div>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 p-3.5">
              <div className="text-[10.5px] uppercase tracking-[0.16em] text-white/55">Clean-Room Evals</div>
              <div className="mt-1 font-serif-display text-2xl font-semibold">
                {kits.reduce((acc, k) => acc + k.evalScenarios.length, 0)} JSONL
              </div>
            </div>
            <div className="rounded-lg border border-white/15 bg-white/5 p-3.5">
              <div className="text-[10.5px] uppercase tracking-[0.16em] text-white/55">Quality Gate</div>
              <div className="mt-1 font-serif-display text-2xl font-semibold">&ge; 90 / 100</div>
            </div>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-12 px-5 py-10 sm:px-8">
        {/* Live Flagship + Batch #1 Prototypes */}
        <section>
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
            01 / Ready for Review · Flagship #1 + Batch #1 (5 New Verticals)
          </div>
          <h2 className="mt-1 font-serif-display text-3xl font-semibold text-ink">
            Explore, Simulate &amp; Download All {kits.length} Live Kits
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
                  <Link href={`/admin/kits/${kit.slug}`} className="transition hover:text-gold">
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
                    href={`/admin/kits/${kit.slug}`}
                    className="gold-gradient rounded-md px-5 py-2.5 text-sm font-semibold text-navy-deep shadow transition hover:brightness-105"
                  >
                    Open Interactive Kit (Unlocked Admin View) →
                  </Link>
                  <Link
                    href={`/admin/kits/${kit.slug}#simulator`}
                    className="rounded-md border border-rule px-4 py-2.5 text-xs font-semibold text-ink transition hover:border-gold hover:text-gold"
                  >
                    Jump to 180-Day Cash-Trough Simulator
                  </Link>
                  <a
                    href={`/api/kits/${kit.slug}/download?artifact=xlsx`}
                    className="rounded-md border border-rule px-4 py-2.5 text-xs font-semibold text-ink-soft transition hover:border-gold hover:text-gold"
                  >
                    Download Formula .xlsx ↓
                  </a>
                  <a
                    href={`/api/kits/${kit.slug}/download?artifact=bundle`}
                    className="rounded-md border border-gold/50 bg-gold/10 px-4 py-2.5 text-xs font-semibold text-gold transition hover:bg-gold/20"
                  >
                    Download Full 7-Folder .zip ↓
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Recorded Master Plan Review Panel */}
        <section>
          <details open className="paper-card overflow-hidden p-6 sm:p-8">
            <summary className="cursor-pointer list-none">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
                    02 / Recorded Strategy · Saved in docs/ &amp; Obsidian Vault
                  </div>
                  <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink sm:text-3xl">
                    Recorded Master Plan (v1 → v3 Value-Stack Architecture)
                  </h2>
                </div>
                <span className="rounded border border-rule bg-surface-2 px-3 py-1 text-[11px] font-medium text-muted">
                  docs/EXECUTION-KITS-MASTER-PLAN.md
                </span>
              </div>
            </summary>

            <div className="mt-6 space-y-8 border-t border-rule pt-6">
              <div>
                <h3 className="font-serif-display text-lg font-semibold text-ink">
                  A. 7-Part Consumer Value Stack ($125 Perceived Value → $19 Launch Price)
                </h3>
                <p className="mt-1 text-xs text-ink-soft">
                  Designed around three buyer personas (Founder/Producer, Content Creator, AI
                  Developer) with a Free Proof Layer for SEO/trust and gated functional leverage.
                </p>
                <div className="mt-3 overflow-x-auto rounded-lg border border-rule">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-rule bg-surface-2 text-[10.5px] uppercase tracking-[0.14em] text-muted">
                      <tr>
                        <th className="px-3.5 py-2.5">#</th>
                        <th className="px-3.5 py-2.5">Deliverable</th>
                        <th className="px-3.5 py-2.5">Standalone Value</th>
                        <th className="px-3.5 py-2.5">Artifact Format</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {VALUE_STACK_ROWS.map((row) => (
                        <tr key={row.num}>
                          <td className="px-3.5 py-2.5 font-mono text-gold">{row.num}</td>
                          <td className="px-3.5 py-2.5 font-semibold text-ink">{row.deliverable}</td>
                          <td className="px-3.5 py-2.5 font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                            {row.value}
                          </td>
                          <td className="px-3.5 py-2.5 text-ink-soft">{row.format}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div>
                <h3 className="font-serif-display text-lg font-semibold text-ink">
                  B. 5-Stage Open-Internet Adversarial Synthesis Pipeline ($0 Marginal Cost)
                </h3>
                <div className="mt-3 grid gap-3 md:grid-cols-5">
                  {PIPELINE_STAGES.map((st) => (
                    <div key={st.stage} className="rounded-lg border border-rule bg-surface-2 p-3.5">
                      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
                        {st.stage}
                      </div>
                      <div className="mt-1 text-xs font-semibold text-ink">{st.title}</div>
                      <p className="mt-1.5 text-[11.5px] leading-5 text-ink-soft">{st.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-rule bg-surface-2 p-4">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-gold">
                    Five-Stream Monetization Architecture
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs leading-5 text-ink-soft">
                    <li>1. Single Execution Kit Unlock ($19 one-off via Stripe)</li>
                    <li>2. Navigators Pro &amp; Creator All-Access Pass ($29/mo)</li>
                    <li>3. Developer &amp; AI Agent API / Hosted MCP ($49–$199/mo)</li>
                    <li>4. AI Answer-Engine Metering (HTTP 402 Pay-Per-Crawl / TollBit)</li>
                    <li>5. Clean-Room Domain Reasoning &amp; Eval Packs (.jsonl, $99–$999)</li>
                  </ul>
                </div>

                <div className="rounded-lg border border-rule bg-surface-2 p-4">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.16em] text-gold">
                    Infrastructure &amp; Rollout Roadmap
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs leading-5 text-ink-soft">
                    <li>
                      <strong className="text-ink">Hosting Baseline:</strong> ~$5.31/mo Cloudflare
                      Workers Paid + $0 Oracle Always Free ARM VM (10 TB/mo egress) + local CUDA
                      Whisper.
                    </li>
                    <li>
                      <strong className="text-ink">Phase 1 (Live in Admin):</strong> Flagship Kit
                      #1 prototype, OpenXML formula .xlsx, 7-folder ZIP, stress-test API.
                    </li>
                    <li>
                      <strong className="text-ink">Phase 2:</strong> Oracle SearXNG harvester +
                      Cloudflare D1/R2 + Kits #2–#10.
                    </li>
                    <li>
                      <strong className="text-ink">Phase 3–4:</strong> Stripe checkout, metered
                      agent API, and /datasets storefront.
                    </li>
                  </ul>
                </div>
              </div>
            </div>
          </details>
        </section>

        {/* Upcoming Synthesis Queue */}
        <section>
          <div className="text-[11px] font-semibold uppercase tracking-[0.22em] text-gold">
            03 / Batch #2 Candidate Queue (Paused — Awaiting Your Go-Ahead)
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
            Next 5 Kits Queued After You Review Batch #1
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Per your 5-at-a-time rule, Batch #2 will not start until you review these 6 kits and
            confirm which 5 verticals (or custom YouTube interviews) to run next.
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
                  <span className="text-muted">Planned Queue</span>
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
