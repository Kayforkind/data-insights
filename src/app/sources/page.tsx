import Link from "next/link";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { JsonLd } from "@/components/JsonLd";
import { TrustPage, TrustSection } from "@/components/trust/TrustPage";
import { summarizeSourceAudit } from "@/lib/adminProcessAudit";
import { readIngestionRuns } from "@/lib/rawLog";
import { sourceTier, TIER_LABEL } from "@/lib/relevance";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";
import { absUrl } from "@/lib/siteUrl";
import { readArchiveStories } from "@/lib/storyArchive";
import { SOURCES, type SourceId } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = buildPageMetadata({
  title: "Global, Government & Market Sources — Navigators Insights",
  description:
    "Explore the multiple verified government, central bank, market, crypto, fraud-safety, insurance, cosmos, faith, and science feeds behind Navigators Insights.",
  path: "/sources",
});

interface SourceGroup {
  id: string;
  title: string;
  regionTag: string;
  subtitle: string;
  sources: SourceId[];
}

const SOURCE_GROUPS: readonly SourceGroup[] = [
  {
    id: "gov-central-banks",
    title: "US, State & International Government, Central Banks & Regulatory Agencies",
    regionTag: "US Federal & State · UK GOV · EU Commission & Parliament · Fed · ECB · RBA · RBI · UN · World Bank",
    subtitle:
      "Primary public-sector rules, state and municipal IT procurement, central bank rate decisions, federal & EU grants, security advisories, and multilateral economic releases.",
    sources: [
      "federal-register",
      "sec-press",
      "fed-press",
      "ecb-press",
      "ec-press",
      "rba-au",
      "rbi-press",
      "uk-gov",
      "eu-parliament",
      "un-news",
      "worldbank-news",
      "fda-press",
      "ftc-press",
      "cisa-kev",
      "nist-news",
      "nsf-news",
      "energy-gov",
      "gao-reports",
      "eia-energy",
      "statescoop",
      "routefifty",
    ],
  },
  {
    id: "markets-crypto-commodities",
    title: "Stocks, Financial Hub, Crypto & Commodities (Money Flows)",
    regionTag: "Equities · Bonds · Digital Assets · Gold · Oil · Energy & Metals",
    subtitle:
      "Capital allocation signals across Wall Street equities, institutional crypto ETFs & on-chain liquidity, crude oil, bullion, and critical minerals.",
    sources: [
      "cnbc-finance",
      "marketwatch",
      "seeking-alpha",
      "coindesk",
      "cointelegraph",
      "decrypt",
      "defiant",
      "investing-comm",
      "oilprice",
    ],
  },
  {
    id: "data-demographics-jobs",
    title: "Data Analytics, Demographics, Immigration, Jobs & Opportunities",
    regionTag: "Empirical Surveys · Census · BLS · FRED · Visas · Hiring · Mindset",
    subtitle:
      "Hard statistical releases, human population dynamics, skilled immigration policy, live startup hiring, SBA business opportunities, and behavioral psychology.",
    sources: [
      "pew-research",
      "ourworldindata",
      "census-gov",
      "bls-latest",
      "fred-blog",
      "canada-ircc",
      "prb-pop",
      "hn-jobs",
      "sba-fedreg",
      "entrepreneur",
      "psyche-aeon",
    ],
  },
  {
    id: "global-news",
    title: "International News & Regional Tech Desks",
    regionTag: "Europe · UK · APAC · Oceania · India · China · ASEAN · MENA · LatAm · Africa",
    subtitle:
      "International broadcasters and regional startup/business bureaus across every continent so global regulatory, trade, and emerging-market ideas surface alongside US news.",
    sources: [
      "bbc-world",
      "dw-world",
      "france24",
      "aljazeera",
      "abc-au",
      "scmp",
      "cna-asia",
      "nikkei-asia",
      "thehindu-tech",
      "inc42",
      "rest-of-world",
      "sifted",
      "disrupt-africa",
      "african-biz",
      "latamlist",
      "mercopress",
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
      "cern-courier",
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
    id: "security-verticals",
    title: "Cybersecurity, Biotech, Climate & Space Specialists",
    regionTag: "Global Sector Specialists",
    subtitle:
      "Domain-specific investigative and trade desks covering zero-days, clinical trials, decarbonization grids, and orbital launch.",
    sources: [
      "krebs-security",
      "thehackernews",
      "bleepingcomputer",
      "dark-reading",
      "stat-news",
      "endpoints",
      "gen-biotech",
      "healthcare-dive",
      "canary-media",
      "carbon-brief",
      "spacenews",
    ],
  },
  {
    id: "fraud-safety-insurance-industries",
    title: "Cybercrime, Fraud, User Safety, Insurance & Real-World Industries",
    regionTag: "FTC · DOJ · CPSC · InsurTech · Logistics · Manufacturing · Retail · Housing",
    subtitle:
      "Consumer scam & recall alerts, cybercrime enforcement, catastrophe & P&C underwriting, and physical-economy industry operations.",
    sources: [
      "ftc-scams",
      "doj-press",
      "malwarebytes",
      "cpsc-recalls",
      "insurance-jrnl",
      "artemis-ins",
      "supplychain-dive",
      "mfg-dive",
      "retail-dive",
      "housingwire",
    ],
  },
  {
    id: "cosmos-discoveries-religion",
    title: "Stars, Galaxies, Discoveries & World Religions / Cultural Events",
    regionTag: "NASA · Astrophysics · Natural Discoveries · World Faiths & Interfaith",
    subtitle:
      "Deep-space astronomy, exoplanets, Earth & history discoveries, and nonsectarian coverage of world religions, holidays, and pilgrimages.",
    sources: [
      "nasa-universe",
      "nasa-breaking",
      "eso-space",
      "universe-today",
      "earthsky",
      "sciencedaily-sp",
      "sciencedaily-top",
      "smithsonian-sci",
      "religion-news",
      "pew-religion",
      "vatican-news",
      "conv-religion",
    ],
  },
  {
    id: "us-policy-community",
    title: "US Politics, Startups & Community Pulse",
    regionTag: "Washington · Silicon Valley · Multi-Source Aggregators",
    subtitle:
      "Congressional policy, startup launches, and cross-outlet community velocity.",
    sources: [
      "politico",
      "thehill",
      "npr-politics",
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
    source: "ABC News Australia & Reserve Bank of Australia (RBA)",
    domain: "APAC Policy, Trade, Minerals & Central Bank",
    access: "$0 Public RSS",
    status: "Shipped & Live",
  },
  {
    region: "Africa",
    source: "Disrupt Africa & African Business",
    domain: "African Fintech, Trade, Demographics & Startups",
    access: "$0 Public RSS",
    status: "Shipped & Live",
  },
  {
    region: "Latin America",
    source: "LatamList & MercoPress LatAm",
    domain: "LatAm Venture, Commodities, Trade & Fintech",
    access: "$0 Public RSS",
    status: "Shipped & Live",
  },
  {
    region: "India / South Asia",
    source: "The Hindu Tech, Inc42 & Reserve Bank of India (RBI)",
    domain: "India SaaS, DPI, Central Bank & Markets",
    access: "$0 Public RSS",
    status: "Shipped & Live",
  },
  {
    region: "EU Deep R&D & Observatories",
    source: "European Commission, CERN Courier & ESO Observatory",
    domain: "EU Grants, Particle Physics & Deep-Space Astronomy",
    access: "$0 Public RSS",
    status: "Shipped & Live",
  },
  {
    region: "US Municipal & State",
    source: "StateScoop & Route Fifty",
    domain: "State & City Infrastructure Tech, Budgets & RFPs",
    access: "$0 Public RSS",
    status: "Shipped & Live",
  },
  {
    region: "Global Wire & Institutional",
    source: "Reuters / Bloomberg / Financial Times / The Economist",
    domain: "Institutional Markets, M&A & Geopolitics",
    access: "Commercial Enterprise License / Paywalled",
    status: "Excluded (paid / paywalled)",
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

  const sourcesLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Global, Government & Market Sources — Navigators Insights",
      url: absUrl("/sources"),
      description:
        "Directory of multiple verified public government, financial, safety, insurance, science, cosmos, religion, and global news feeds.",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: Object.keys(SOURCES).length,
        itemListElement: Object.entries(SOURCES)
          .slice(0, 30)
          .map(([id, meta], idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: meta.label,
            url: absUrl(`/sources/${id}`),
          })),
      },
    },
    buildBreadcrumbLd([
      { name: "Home", path: "/" },
      { name: "Sources", path: "/sources" },
    ]),
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={sourcesLd} />
      <SiteNav />
      <TrustPage
        eyebrow="Global & Public Intelligence Registry · Multiple Verified Sources"
        title="Multiple Global, Government, Market & Research Sources"
        standfirst="Ideas and opportunities come from everywhere — central banks, federal registries, stock and commodity desks, crypto liquidity, demographic surveys, labor statistics, IEEE labs, international newsrooms, and open-source commits. Click any source below to inspect its archived signals."
        updated="December 2026"
      >
        <TrustSection title="Multi-Source Intake Overview">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="paper-card p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                Source Intake
              </div>
              <div className="mt-1 font-serif-display text-2xl font-bold text-ink">
                Multiple Sources
              </div>
              <div className="text-[11px] text-muted">
                Gov, central banks, markets, data &amp; R&amp;D
              </div>
            </div>
            <div className="paper-card p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                Pipeline Health
              </div>
              <div className="mt-1 font-serif-display text-2xl font-bold text-emerald-700">
                Live Monitored
              </div>
              <div className="text-[11px] text-muted">
                {audit.runsAnalyzed} persisted intake cycles audited
              </div>
            </div>
            <div className="paper-card p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                Archived Stories
              </div>
              <div className="mt-1 font-serif-display text-2xl font-bold text-ink tnum">
                {stories.length.toLocaleString("en-US")}
              </div>
              <div className="text-[11px] text-muted">Zero-roll-off permanent vault</div>
            </div>
            <div className="paper-card p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted">
                One-Stop Rooms
              </div>
              <div className="mt-2 flex flex-wrap gap-2 text-xs font-semibold">
                <Link href="/analytics" className="text-gold-ink hover:underline">
                  Analytics &amp; Flows →
                </Link>
                <Link href="/creators" className="text-indigo hover:underline">
                  Creator Studio →
                </Link>
                <Link href="/ideas" className="text-emerald-700 hover:underline">
                  Ideas →
                </Link>
              </div>
            </div>
          </div>
        </TrustSection>

        {SOURCE_GROUPS.map((group) => (
          <TrustSection key={group.id} title={group.title}>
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
                          {row?.status ?? "active"}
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

        <TrustSection title="Next-Wave Regional & Specialist Candidates">
          <p className="mb-4 text-[13.5px] leading-6 text-ink-soft">
            Comparison of additional regional, municipal, and institutional sources evaluated
            alongside our active multi-source registry, separating free public RSS/open-data feeds
            from commercial wire licenses.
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
