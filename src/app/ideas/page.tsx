import Link from "next/link";
import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { JsonLd } from "@/components/JsonLd";
import { CategoryBackdrop } from "@/components/category/CategoryBackdrop";
import { IdeaExplorer } from "@/components/ideas/IdeaExplorer";
import { GoogleAdSlot } from "@/components/ads/GoogleAdSlot";
import { readAdSenseConfig } from "@/lib/adsense";
import { NEWS_CATEGORIES } from "@/lib/categories";
import { ensureCategoryIdeaCoverage } from "@/lib/ideaEngine";
import { ideaConvictionScore } from "@/lib/ideaQuality";
import { ideaPath } from "@/lib/ideaSlug";
import { readAllIdeas } from "@/lib/ideaStore";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";
import { absUrl } from "@/lib/siteUrl";
import type { NewsCategory } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = buildPageMetadata({
  title: "Idea Engine & Venture Blueprints — Navigators Insights",
  description:
    "Problem-first startup, safety, industry, and creator opportunities dissected from live global signals — with MVP specs, buyer ICPs, and 7-day tests.",
  path: "/ideas",
});

const STEPS = [
  {
    n: "01",
    title: "Signal in",
    body: "The autonomous loop pulls signals across multiple live government, financial, crypto, commodity, demographic, job, and science sources into a permanent zero-roll-off vault.",
  },
  {
    n: "02",
    title: "Evidence & Assessment",
    body: "The engine evaluates concrete figures, corroboration, impact, and 90-day risk/opportunity wedges without storing publisher bodies.",
  },
  {
    n: "03",
    title: "Venture Dossier Out",
    body: "Commercializable stories are distilled into problem-first blueprints with What We Looked At, Why It Can Succeed, Incumbent Gaps, and 1-click build specs.",
  },
];

/**
 * How many ideas the first HTML response carries. The page used to render the
 * whole archive — ~13.5 MB on the live data — so the reader paid for every idea
 * to read the first screen. The header counts still describe the whole archive;
 * the board loads the rest on request (see IdeaExplorer).
 */
const FIRST_PAGE = 24;

export default async function IdeasPage() {
  try {
    await ensureCategoryIdeaCoverage(2);
  } catch {
    // Non-fatal: continue rendering whatever ideas are currently stored.
  }
  const [ideas, adSense] = await Promise.all([readAllIdeas(), readAdSenseConfig()]);

  const topConvictionIdeas = [...ideas].sort((a, b) => {
    const diff = ideaConvictionScore(b) - ideaConvictionScore(a);
    return diff !== 0 ? diff : b.generatedAt - a.generatedAt;
  });

  const storiesCovered = new Set(ideas.map((i) => i.storyId)).size;
  const avgNovelty = ideas.length
    ? Math.round(ideas.reduce((n, i) => n + i.novelty, 0) / ideas.length)
    : 0;
  const byEngine = ideas.filter((i) => i.model !== "deterministic").length;
  const validCategories = new Set<NewsCategory>(
    NEWS_CATEGORIES.filter((c) => c.id !== "Top News").map((c) => c.id),
  );
  const catMap = new Map<NewsCategory, number>();
  for (const idea of ideas) {
    for (const c of new Set(idea.categories ?? [])) {
      if (c && validCategories.has(c)) {
        catMap.set(c, (catMap.get(c) ?? 0) + 1);
      }
    }
  }
  const categoriesTouched = catMap.size;
  const categoryCounts = [...catMap.entries()].sort((a, b) => b[1] - a[1]);

  const ideasLd = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "Idea Engine & Venture Blueprints — Navigators Insights",
      url: absUrl("/ideas"),
      description:
        "Dissected startup, safety, industry, and creator opportunity blueprints grounded in live global stories.",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: topConvictionIdeas.length,
        itemListElement: topConvictionIdeas.slice(0, 20).map((idea, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: idea.title,
          url: absUrl(ideaPath(idea)),
        })),
      },
    },
    buildBreadcrumbLd([
      { name: "Home", path: "/" },
      { name: "Idea Engine", path: "/ideas" },
    ]),
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={ideasLd} />
      <SiteNav />

      {/* Themed hero */}
      <header className="relative overflow-hidden text-white" style={{ background: "linear-gradient(135deg, #3a2a08 0%, #b8860b 60%, #e2bd6f 100%)" }}>
        <CategoryBackdrop category="Top News" />
        <div className="relative mx-auto max-w-7xl px-5 pb-14 pt-12 sm:px-8">
          <div className="flex items-start gap-4">
            <span
              aria-hidden
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-md border border-white/25 bg-black/25 text-3xl backdrop-blur-sm"
            >
              💡
            </span>
            <div>
              <div className="text-[11px] uppercase tracking-[0.3em] text-white/70">
                Idea engine · inspired by the signal
              </div>
              <h1 className="mt-2 font-serif-display text-4xl font-semibold tracking-tight sm:text-6xl">
                Where problems meet possibility
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-white/80 sm:text-base">
                Every idea below is sparked by a real story, led by the problem it solves, and
                grounded in the publisher text the engine actually held — never generic trends.
              </p>
            </div>
          </div>

          {/* Engine stats */}
          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Ideas sparked"
              value={ideas.length.toLocaleString("en-US")}
              sub={`${byEngine.toLocaleString("en-US")} by LLM engine · uncapped vault`}
            />
            <StatCard
              label="Stories mined"
              value={storiesCovered.toLocaleString("en-US")}
              sub="each linked to its source"
            />
            <StatCard
              label="Categories covered"
              value={`${categoriesTouched}/${validCategories.size}`}
              sub="ideas mined from every active desk"
            />
            <StatCard label="Avg novelty" value={`${avgNovelty}/100`} meter={avgNovelty} />
          </div>
        </div>
      </header>

      {/* How ideas are made */}
      <section className="mx-auto max-w-7xl px-5 pt-10 sm:px-8">
        <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
          <span className="h-px w-8 bg-gold" />
          How ideas are made
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="paper-card p-4">
              <div className="font-serif-display text-2xl text-gold tnum">{s.n}</div>
              <h2 className="mt-1 font-serif-display text-lg font-semibold text-ink">{s.title}</h2>
              <p className="mt-1 text-[12.5px] leading-5 text-muted">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Explorer */}
      <section className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
        {adSense.enabled && adSense.clientId && adSense.slots.inFeed ? (
          <GoogleAdSlot
            clientId={adSense.clientId}
            slotId={adSense.slots.inFeed}
            format="auto"
            className="mb-8 mt-0"
          />
        ) : null}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-[11px] uppercase tracking-[0.24em] text-gold">
            <span className="h-px w-8 bg-gold" />
            The idea board — {ideas.length.toLocaleString("en-US")} sparked · ranked by conviction
          </div>
          <Link
            href="/categories"
            className="text-xs font-semibold text-gold-ink transition hover:text-ink"
          >
            Browse all story categories →
          </Link>
        </div>
        <IdeaExplorer
          ideas={topConvictionIdeas.slice(0, FIRST_PAGE)}
          total={ideas.length}
          categoryCounts={categoryCounts}
        />
      </section>
    </main>
  );
}

function StatCard({ label, value, sub, meter }: { label: string; value: string; sub?: string; meter?: number }) {
  return (
    <div className="rounded-md border border-white/20 bg-black/25 p-4 backdrop-blur-sm">
      <div className="text-[10px] uppercase tracking-[0.16em] text-white/60">{label}</div>
      <div className="mt-1 font-serif-display text-2xl text-white tnum">{value}</div>
      {meter != null ? (
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-gold" style={{ width: `${meter}%` }} />
        </div>
      ) : sub ? (
        <div className="mt-1 text-[10.5px] text-white/55">{sub}</div>
      ) : null}
    </div>
  );
}
