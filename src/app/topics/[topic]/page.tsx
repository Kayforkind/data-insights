import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { TOPICS } from "@/lib/types";
import type { Topic } from "@/lib/types";
import { TOPIC_TAXONOMY } from "@/lib/sourceAssessments";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { topicColor } from "@/components/report/TopicBadge";
import { LaidOutStories } from "@/components/news/LaidOutStories";
import { readArchiveStories } from "@/lib/storyArchive";
import { isRealAssessment } from "@/lib/rights";
import { readLikes } from "@/lib/likes";
import { groupByPrimaryDesk, storiesOnTopic } from "@/lib/archiveQuery";
import { categorySlug } from "@/lib/themes";
import { layoutFromSearchParam } from "@/lib/prefs";
import { JsonLd } from "@/components/JsonLd";
import { absUrl } from "@/lib/siteUrl";
import { buildPageMetadata } from "@/lib/seoMeta";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Topic-specific analysis questions (extends the brainstormer).
const TOPIC_QUESTIONS: Record<Topic, string[]> = {
  "Artificial Intelligence": [
    "Which sub-domain (vision, NLP, agents) is seeing the most method-level breakthroughs this cycle?",
    "Where is the inference-cost curve heading, and what does that unlock for real-time features?",
    "Which open-weights release narrows the gap to frontier proprietary models?",
  ],
  Robotics: [
    "Which environment (warehouse, outdoor, surgical) is seeing the fastest deployment velocity?",
    "Are hardware costs or software robustness the current bottleneck to commercialization?",
    "Which sim-to-real technique is gaining the most traction?",
  ],
  "Open Source": [
    "Which trending project has the maintainer health to sustain long-term adoption?",
    "Is there a commercial-services opportunity (hosting, support, security) around this project?",
    "Which license change or governance shift affects the ecosystem risk profile?",
  ],
  "Developer Tools": [
    "Which tool is being absorbed into a platform's native offering, and what does that mean for independents?",
    "What's the build-time or DX improvement that would make this a must-adopt?",
    "Which AI-powered DevEx tool is genuinely reducing cycle time vs. adding noise?",
  ],
  Cybersecurity: [
    "Which CVE or threat pattern should trigger a control review this week?",
    "Is there a defensive technique (detection, deception, hardening) worth adopting from the threat side?",
    "Which supply-chain or identity signal indicates a shift in the attack surface?",
  ],
  "Hardware & Chips": [
    "Which price/performance shift makes a workload newly viable (on-device, edge, training)?",
    "What geopolitical or export-control signal affects your hardware dependency?",
    "Is there a co-design opportunity (custom silicon + software) that creates a moat?",
  ],
  "Startups & Funding": [
    "Which funded category signals a market opening for a fast-follower or picks-and-shovels play?",
    "What hiring or acqui-hire pattern indicates where talent is consolidating?",
    "Which valuation trend suggests a bubble vs. durable value creation?",
  ],
  Research: [
    "Which result, if it generalizes, changes a product roadmap decision in your domain?",
    "Is there an open dataset or benchmark here you could use to build a defensible evaluation?",
    "Which technique is closest to being adopted by a product team or startup?",
  ],
  "Consumer Tech": [
    "Which behavior shift hints at a feature expectation your users will soon have?",
    "Is there a form-factor or interaction pattern worth prototyping before competitors?",
    "What platform-policy risk should inform a build-vs. dependency decision?",
  ],
  "Climate Tech": [
    "Which policy or subsidy change (IRA, EU Green Deal) creates a market-creation signal?",
    "Is there an MRV (monitoring, reporting, verification) angle where your data adds defensible value?",
    "Which cost-curve milestone (solar, storage, hydrogen) makes a previously-marginal tech viable?",
  ],
  "Biotech & Health": [
    "Which clinical-trial milestone or FDA decision opens or closes a product pathway?",
    "Is there a non-therapeutic application (wellness, performance, ag) with faster time-to-market?",
    "Which data-advantage (proprietary dataset, patient cohort) creates a moat?",
  ],
  "Web3 & Crypto": [
    "Which protocol or stablecoin signal indicates organic adoption vs. speculation?",
    "Is there a token-incentive or governance model repurposable for a non-crypto marketplace?",
    "Which regulatory enforcement (SEC, MiCA) reshapes the market structure?",
  ],
  "Space Tech": [
    "Which launch-cost or cadence milestone makes a downstream product viable?",
    "Is there an earth-observation or comms data layer worth productizing for a terrestrial use case?",
    "Which regulatory (spectrum, orbital-slot) decision affects the competitive landscape?",
  ],
  "Quantum Computing": [
    "Which qubit-count or error-correction milestone narrows the timeline to quantum advantage?",
    "Should you start building post-quantum crypto migration as a service now?",
    "Which optimization workload is the first to benefit from near-term NISQ devices?",
  ],
  EdTech: [
    "Which AI-tutoring or personalization signal suggests a feature expectation from your users?",
    "Is there a credentialing or skills-verification layer employers would pay for?",
    "Which institutional-adoption signal indicates scale vs. consumer-only reach?",
  ],
  "Stocks & Equities": [
    "Which earnings guidance shift or Treasury yield move is repricing sector multiples right now?",
    "Where are institutional ETF inflows diverging from retail sentiment?",
    "Which regulatory or central bank catalyst changes capital cost over the next quarter?",
  ],
  "Commodities & Macro": [
    "Which physical supply bottleneck (oil, copper, lithium, LNG, bullion) is feeding directly into input costs?",
    "How do EIA or OPEC shifts alter energy, freight, or manufacturing unit economics?",
    "Which commodity repricing creates a hedging or logistics software wedge?",
  ],
  "Money Flows & Capital": [
    "Where are institutional, sovereign, federal-grant, and on-chain flows concentrating this week?",
    "Which tariff, subsidy, or capex shift redirects budget away from legacy vendors?",
    "What second-order picks-and-shovels business benefits from this capital rotation?",
  ],
  "Data & Analytics": [
    "What empirical denominator or benchmark in this dataset contradicts prevailing narratives?",
    "How can teams turn this Census, FRED, BLS, or Pew trend into a concrete product or market forecast?",
    "Which recurring federal or statistical release unlocks an automated analytics product?",
  ],
  "Jobs & Labor": [
    "Which technical or domain roles are seeing the steepest hiring velocity right now?",
    "What wage, remote-work, or JOLTS shift signals an emerging talent bottleneck?",
    "Which skill transition gives professionals the highest leverage over the next 12 months?",
  ],
  "Demographics & Immigration": [
    "How do skilled-visa policy changes (US, Canada IRCC, UK, EU) redirect global founder and engineering talent?",
    "Which aging, fertility, or urbanization trend creates durable 5-year demand?",
    "Where do population dynamics open underserved housing, healthcare, or fintech markets?",
  ],
  "Motivation & Leadership": [
    "Which evidence-backed mental model here directly improves decision quality under uncertainty?",
    "How can founders and creators design sustainable focus systems that outlast burnout?",
    "What leadership or behavioral shift separates compounding teams from stalled ones?",
  ],
  "Religion & Faith Events": [
    "How are major religious holidays, pilgrimages, and interfaith gatherings reshaping travel, charity, and community logistics?",
    "Which congregation, nonprofit, or diaspora workflow is still stuck on fragmented spreadsheets?",
    "What demographic and generational shifts are changing how faith communities connect globally?",
  ],
  "Stars, Galaxies & Cosmos": [
    "Which James Webb, Hubble, or ground-observatory discovery rewrites our view of star formation, galaxies, or exoplanets?",
    "How can open astronomy catalogs and sky-event timelines power educational, creator, or citizen-science products?",
    "Which space-science instrument or imaging breakthrough transfers cleanly into Earth industries?",
  ],
  "Cybercrime, Fraud & Safety": [
    "Which new scam, voice-cloning, phishing, or payment-fraud tactic is hitting families and SMBs hardest right now?",
    "What lightweight verification, alert, or recall-monitoring layer closes the safety gap immediately?",
    "Which DOJ/FTC enforcement wave creates urgent compliance demand for platforms and financial firms?",
  ],
  "Insurance & Risk": [
    "Where are catastrophe, climate, or cyber losses pushing insurers to reprice or exit whole markets?",
    "What underwriting data, claims-fraud check, or parametric product solves a painful coverage gap?",
    "How can homeowners and SMBs document mitigation to cut rising premiums?",
  ],
  "Supply Chain & Industries": [
    "Which physical bottleneck across freight, factories, retail, hospitals, or housing is squeezing margins this quarter?",
    "What focused vertical workflow software eliminates manual exceptions across real-world operations?",
    "Where are reshoring, automation, and regulatory rules creating newly funded industry budgets?",
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ topic: string }>;
}): Promise<Metadata> {
  const { topic: slug } = await params;
  const topic = TOPICS.find(
    (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-") === slug,
  );
  if (!topic) return { title: "Topic not found — Navigators Insights" };
  return buildPageMetadata({
    title: `${topic} Signals & Analysis — Navigators Insights`,
    description: `Latest ${topic} stories, dissected risk/opportunity briefs, and startup ideas archived and updated daily on Navigators Insights.`,
    path: `/topics/${slug}`,
  });
}

export default async function TopicDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ topic: string }>;
  searchParams: Promise<{ layout?: string | string[] }>;
}) {
  const { topic: slug } = await params;
  const initialLayout = layoutFromSearchParam((await searchParams).layout);
  const topic = TOPICS.find(
    (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, "-") === slug
  );
  if (!topic) notFound();

  const tax = TOPIC_TAXONOMY.find((t) => t.topic === topic)!;
  const color = topicColor(topic);
  const [allStories, likes] = await Promise.all([readArchiveStories(), readLikes()]);
  const rawTopicEvents = storiesOnTopic(allStories, topic);
  // Deduplicate by normalized headline and prioritize AI-assessed stories first.
  const seenTitles = new Set<string>();
  const topicEvents = [...rawTopicEvents]
    .sort((a, b) => {
      const aReal = isRealAssessment(a.enrichment) ? 1 : 0;
      const bReal = isRealAssessment(b.enrichment) ? 1 : 0;
      if (aReal !== bReal) return bReal - aReal;
      return b.publishedAt - a.publishedAt;
    })
    .filter((ev) => {
      const key = ev.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (seenTitles.has(key)) return false;
      seenTitles.add(key);
      return true;
    });
  const assessedCount = topicEvents.filter((s) => isRealAssessment(s.enrichment)).length;
  const desks = groupByPrimaryDesk(topicEvents);
  const questions = TOPIC_QUESTIONS[topic] ?? [];

  const topicUrl = absUrl(`/topics/${slug}`);
  const topicLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${topic} — Navigators Insights`,
      description: tax.description,
      url: topicUrl,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: topicEvents.length,
        itemListElement: topicEvents.slice(0, 16).map((e, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: e.title,
          url: absUrl(`/story/${e.id}`),
        })),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: topic, item: topicUrl },
      ],
    },
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={topicLd} />
      <SiteNav />
      {/* Topic hero */}
      <header
        className="hero-grid border-b border-white/10 text-white"
        style={{
          background: `linear-gradient(135deg, ${color}, ${color}cc 50%, #15202e)`,
        }}
      >
        <div className="mx-auto max-w-5xl px-6 py-10">
          <div className="text-xs uppercase tracking-[0.24em] text-gold-soft">
            Focus Topic
          </div>
          <h1 className="mt-3 font-serif-display text-4xl font-semibold md:text-5xl">
            {topic}
          </h1>
          <p className="mt-3 max-w-2xl text-[14px] leading-relaxed text-white/65">
            {tax.description}
          </p>
          <div className="mt-5 flex flex-wrap gap-4 text-sm">
            <span className="text-white/60">
              Sub-themes:{" "}
              <span className="font-semibold text-gold-soft tnum">
                {tax.subThemes.length}
              </span>
            </span>
            <span className="text-white/60">
              On this desk:{" "}
              <span className="font-semibold text-gold-soft tnum">
                {topicEvents.length}
              </span>
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl px-6 py-10">
        {/* Sub-themes */}
        <section>
          <h2 className="font-serif-display text-2xl font-semibold text-ink">
            Sub-themes
          </h2>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {tax.subThemes.map((st, i) => (
              <div
                key={st}
                className="paper-card paper-card-hover p-4"
              >
                <div className="flex items-center gap-2">
                  <span
                    className="font-serif-display text-sm tnum"
                    style={{ color }}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="text-sm font-medium text-ink/85">{st}</span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {desks.length > 0 ? (
          <section className="mt-10">
            <h2 className="font-serif-display text-2xl font-semibold text-ink">
              Filed on our desks
            </h2>
            <div className="mt-4 flex flex-wrap gap-2">
              {desks.map((group) => (
                <Link
                  key={group.desk}
                  href={`/category/${categorySlug(group.desk)}`}
                  className="rounded-full border border-rule bg-surface px-3.5 py-2 text-[13px] font-medium text-ink transition hover:border-gold/60"
                >
                  {group.desk}
                  <span className="ml-2 text-[11px] text-muted tnum">{group.stories.length}</span>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {/* Topic-specific questions */}
        <section className="paper-card mt-10 bg-surface-2 p-6">
          <h2 className="font-serif-display text-2xl font-semibold text-ink">
            Topic-specific analysis questions
          </h2>
          <ol className="mt-4 space-y-3">
            {questions.map((q, i) => (
              <li
                key={i}
                className="flex gap-3 text-[14px] leading-snug text-ink-soft"
              >
                <span
                  className="font-serif-display tnum"
                  style={{ color }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span>{q}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-10">
          <LaidOutStories
            events={topicEvents.slice(0, 16)}
            likes={likes}
            initialLayout={initialLayout}
            heading={
              <div className="flex flex-wrap items-baseline gap-3">
                <h2 className="font-serif-display text-2xl font-semibold text-ink">
                  Stories &amp; insights on {topic}
                </h2>
                <span className="rounded-full border border-rule bg-surface px-2.5 py-0.5 text-[11px] text-muted tnum">
                  {assessedCount} AI-assessed · {topicEvents.length} total
                </span>
              </div>
            }
            empty={
              <p className="text-[15px] leading-7 text-ink-soft">
                No assessed stories on this theme yet.{" "}
                <Link href="/" className="text-indigo underline decoration-gold decoration-2 underline-offset-2">
                  Open the river
                </Link>
                .
              </p>
            }
          />
        </section>

        <div className="mt-10">
          <Link
            href="/"
            className="text-sm font-medium text-indigo underline decoration-gold decoration-2 underline-offset-2 hover:text-gold"
          >
            ← Back to dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
