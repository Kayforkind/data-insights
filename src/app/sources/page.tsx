import Link from "next/link";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { TrustPage, TrustSection } from "@/components/trust/TrustPage";
import { summarizeSourceAudit } from "@/lib/adminProcessAudit";
import { readIngestionRuns } from "@/lib/rawLog";
import { sourceTier, TIER_LABEL } from "@/lib/relevance";
import { readArchiveStories } from "@/lib/storyArchive";
import { SOURCES, type SourceId } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "All 50 Global & Local Sources — Navigators Insights",
  description:
    "Complete live directory of all 50 international, regional, IEEE/science innovation, AI lab, security, and US policy feeds powering Navigators Insights, plus our candidate coverage matrix.",
  alternates: { canonical: "/sources" },
};

interface SourceGroup {
  id: string;
  title: string;
  regionTag: string;
  subtitle: string;
  sources: SourceId[];
}

const SOURCE_GROUPS: readonly SourceGroup[] = [
  {
    id: "global-news",
    title: "International News & Global Tech Desks",
    regionTag: "Europe · UK · APAC · China · ASEAN · MENA · LatAm · Africa",
    subtitle:
      "Real international broadcasters and non-US startup/business bureaus so global regulatory, trade, and emerging-market ideas surface alongside US news.",
    sources: [
      "bbc-world",
      "dw-world",
      "france24",
      "aljazeera",
      "scmp",
      "cna-asia",
      "nikkei-asia",
      "rest-of-world",
      "sifted",
    ],
  },
  {
    id: "science-innovation",
    title: "Deep Science, IEEE & Engineering Innovation",
    regionTag: "Global R&D · Peer-Reviewed · Preprints · Product Design",
    subtitle:
      "Engineering journals, university R&D wires, and frontier research feeds where next-decade hardware, quantum, materials, and robotics ideas originate.",
    sources: [
      "ieee-spectrum",
      "mit-tech-review",
      "nature-news",
      "quanta",
      "phys-org",
      "arxiv-ai",
      "arxiv-robotics",
      "fast-company",
    ],
  },
  {
    id: "ai-dev",
    title: "Frontier AI Labs, Cloud & Developer Systems",
    regionTag: "Global Open Source & Engineering",
    subtitle:
      "First-party AI labs, cloud infrastructure engineering blogs, and high-signal developer communities.",
    sources: [
      "openai-news",
      "deepmind-blog",
      "huggingface-blog",
      "hackernews",
      "github",
      "lobsters",
      "simon-willison",
      "cloudflare-blog",
      "github-blog",
      "arstechnica",
    ],
  },
  {
    id: "security",
    title: "Cybersecurity & Vulnerability Intelligence",
    regionTag: "US CISA + Global Threat Research",
    subtitle:
      "Primary federal exploited-vulnerability advisories and independent investigative security desks.",
    sources: ["cisa-kev", "krebs-security", "thehackernews", "bleepingcomputer"],
  },
  {
    id: "verticals",
    title: "Biotech, Climate, Space & Web3 Verticals",
    regionTag: "Global Sector Specialists",
    subtitle:
      "Domain-specific trade desks covering clinical trials, decarbonization grids, orbital launch, and on-chain finance.",
    sources: [
      "stat-news",
      "endpoints",
      "gen-biotech",
      "canary-media",
      "carbon-brief",
      "spacenews",
      "defiant",
    ],
  },
  {
    id: "us-policy-community",
    title: "US Policy, Startups & Community Pulse",
    regionTag: "US National · Silicon Valley · Aggregators",
    subtitle:
      "Washington legislation, federal enforcement, startup launches, and cross-outlet community velocity.",
    sources: [
      "politico",
      "thehill",
      "npr-politics",
      "ftc-press",
      "techcrunch",
      "producthunt",
      "digg",
      "verge",
      "engadget",
      "youtube",
      "reddit",
      "instagram",
    ],
  },
];

const NEXT_WAVE_CANDIDATES: readonly {
  region: string;
  source: string;
  domain: string;
  access: string;
  status: string;
}[] = [
  {
    region: "Australia / Oceania",
    source: "ABC News Australia",
    domain: "Regional Policy, Trade & Energy",
    access: "$0 Public RSS (HTTP 200 verified)",
    status: "Ready for Wave 2",
  },
  {
    region: "Africa",
    source: "TechCabal / Disrupt Africa",
    domain: "African Fintech, Mobility & Startups",
    access: "$0 Public RSS",
    status: "Ready for Wave 2",
  },
  {
    region: "Latin America",
    source: "Contxto / LatamList",
    domain: "LatAm Venture, Fintech & AI",
    access: "$0 Public RSS",
    status: "Ready for Wave 2",
  },
  {
    region: "India / South Asia",
    source: "The Hindu Tech / Inc42",
    domain: "India SaaS, DPI, Chips & Policy",
    access: "$0 Public RSS",
    status: "Ready for Wave 2",
  },
  {
    region: "EU / Deep R&D",
    source: "EU CORDIS & CERN News",
    domain: "Horizon Europe Grants, Physics & Labs",
    access: "$0 Public RSS",
    status: "Ready for Wave 2",
  },
  {
    region: "US Federal R&D & Patents",
    source: "DARPA / ARPA-E / USPTO Bulk",
    domain: "Defense Tech, Grid Moonshots & Patents",
    access: "$0 Public RSS / Open Data",
    status: "Ready for Wave 2",
  },
  {
    region: "Global Wire & Markets",
    source: "Reuters / Bloomberg / Financial Times / The Economist",
    domain: "Institutional Markets, M&A & Geopolitics",
    access: "Commercial Enterprise License / Paywalled",
    status: "Excluded (paid / paywalled)",
  },
  {
    region: "US Local / Municipal",
    source: "StateScoop / Route Fifty / GovTech",
    domain: "US State & City Infrastructure Tech",
    access: "$0 Public RSS",
    status: "Ready for Wave 2",
  },
];

export default async function SourcesPage() {
  const [stories, runs] = await Promise.all([readArchiveStories(), readIngestionRuns()]);
  const audit = summarizeSourceAudit(runs);
  const auditById = new Map(audit.rows.map((r) => [r.id, r]));

  const storyCountBySource = new Map<SourceId, number>();
  for (const s of stories) {
    storyCountBySource.set(s.source, (storyCountBySource.get(s.source) ?? 0) + 1);
  }

  const totalConfigured = Object.keys(SOURCES).length;

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <TrustPage
        eyebrow={`Global Intelligence Registry · ${totalConfigured} Sources`}
        title="Local, International & Innovation Sources"
        standfirst="Ideas come from everywhere — Tokyo chip fabs, European startups, IEEE labs, Nature journals, Singapore trade corridors, Washington hearings, and Silicon Valley commits. Click any source below to inspect its archived stories."
        updated="December 2026"
      >
        <TrustSection title="Live Pipeline Snapshot">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="paper-card p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                Active Sources
              </div>
              <div className="mt-1 font-serif-display text-2xl font-bold text-ink tnum">
                {totalConfigured}
              </div>
              <div className="text-[11px] text-muted">9 international · 8 IEEE/science</div>
            </div>
            <div className="paper-card p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                Healthy / Checked
              </div>
              <div className="mt-1 font-serif-display text-2xl font-bold text-emerald-700 tnum">
                {audit.healthyCount}/{totalConfigured}
              </div>
              <div className="text-[11px] text-muted">
                {audit.runsAnalyzed} persisted KV runs analyzed
              </div>
            </div>
            <div className="paper-card p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                Hot Archive Stories
              </div>
              <div className="mt-1 font-serif-display text-2xl font-bold text-ink tnum">
                {stories.length.toLocaleString("en-US")}
              </div>
              <div className="text-[11px] text-muted">Across all 18 intelligence desks</div>
            </div>
            <div className="paper-card p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                Explore Desks
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                <Link href="/categories" className="text-gold-ink hover:underline">
                  All 18 Categories →
                </Link>
                <Link href="/ideas" className="text-indigo hover:underline">
                  18/18 Ideas →
                </Link>
              </div>
            </div>
          </div>
        </TrustSection>

        {SOURCE_GROUPS.map((group) => (
          <TrustSection key={group.id} title={`${group.title} (${group.sources.length})`}>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-gold-ink">
              {group.regionTag}
            </p>
            <p className="mb-4 text-[13.5px] leading-6 text-ink-soft">{group.subtitle}</p>
            <ul className="divide-y divide-rule border-y border-rule">
              {group.sources.map((id) => {
                const meta = SOURCES[id];
                const row = auditById.get(id);
                const tier = sourceTier(id);
                const archived = storyCountBySource.get(id) ?? 0;
                const statusBadge =
                  row?.status === "healthy"
                    ? "bg-emerald-500/10 text-emerald-800 border-emerald-500/30"
                    : row?.status === "degraded"
                      ? "bg-amber-500/10 text-amber-800 border-amber-500/30"
                      : row?.status === "failing"
                        ? "bg-rose-500/10 text-rose-800 border-rose-500/30"
                        : "bg-surface-2 text-muted border-rule";
                return (
                  <li key={id} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          aria-hidden
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: meta.accent }}
                        />
                        <Link
                          href={`/sources/${id}`}
                          className="font-semibold text-ink transition hover:text-gold-ink hover:underline"
                        >
                          {meta.label}
                        </Link>
                        <span className="rounded-full border border-rule px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">
                          Tier {TIER_LABEL[tier]}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] ${statusBadge}`}
                        >
                          {row?.status ?? "pending"}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 text-[12px] text-muted tnum">
                        <span>{archived} stories</span>
                        {row && row.runsChecked > 0 ? (
                          <span>{row.successPct ?? 0}% ok</span>
                        ) : (
                          <span>syncs next cycle</span>
                        )}
                        <Link
                          href={`/sources/${id}`}
                          className="font-semibold text-gold-ink hover:underline"
                        >
                          View feed →
                        </Link>
                      </div>
                    </div>
                    {row?.description ? (
                      <p className="mt-1 pl-5 text-[12.5px] leading-5 text-muted">
                        {row.description}
                      </p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </TrustSection>
        ))}

        <TrustSection title="Next-Wave Global & Local Candidates (What Else We Could Add)">
          <p className="mb-4 text-[13.5px] leading-6 text-ink-soft">
            Comparison of high-signal regional, patent, and institutional sources outside our
            current 50 active feeds, separating free public RSS/open-data feeds from paid wire
            licenses.
          </p>
          <div className="overflow-x-auto rounded-sm border border-rule">
            <table className="w-full border-collapse text-left text-[12.5px]">
              <thead className="bg-surface-2 text-[10px] uppercase tracking-[0.14em] text-muted">
                <tr>
                  <th className="border-b border-rule px-3 py-2.5">Region / Scope</th>
                  <th className="border-b border-rule px-3 py-2.5">Candidate Source(s)</th>
                  <th className="border-b border-rule px-3 py-2.5">Core Signal</th>
                  <th className="border-b border-rule px-3 py-2.5">Access Model</th>
                  <th className="border-b border-rule px-3 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule">
                {NEXT_WAVE_CANDIDATES.map((c) => (
                  <tr key={c.source} className="bg-surface/40">
                    <td className="px-3 py-2.5 font-medium text-ink">{c.region}</td>
                    <td className="px-3 py-2.5 font-semibold text-ink">{c.source}</td>
                    <td className="px-3 py-2.5 text-ink-soft">{c.domain}</td>
                    <td className="px-3 py-2.5 text-muted">{c.access}</td>
                    <td className="px-3 py-2.5 font-medium text-gold-ink">{c.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </TrustSection>

        <TrustSection title="What we do not read">
          <p>
            We never scrape paywalled article bodies, we never store or republish full publisher
            text, and every brief links straight back to the originating publisher.
          </p>
        </TrustSection>
      </TrustPage>
    </main>
  );
}
