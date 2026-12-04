import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { PostedDate } from "@/components/PostedDate";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { SmartImage } from "@/components/SmartImage";
import { IdeaBlueprintActions } from "@/components/ideas/IdeaBlueprintActions";
import { categoryColor, primaryCategory } from "@/lib/categories";
import { ideaConvictionScore } from "@/lib/ideaQuality";
import { buildIdeaSlug, cleanMvpText, ideaPath } from "@/lib/ideaSlug";
import { readIdeaById, readIdeas } from "@/lib/ideaStore";
import { absUrl } from "@/lib/siteUrl";
import { readArchiveStories, readStory } from "@/lib/storyArchive";
import { isWeakStoryImage } from "@/lib/storyImageQuality";
import { storyPath } from "@/lib/storySlug";
import { categorySlug } from "@/lib/themes";
import { SOURCES } from "@/lib/types";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ slug: string }> };

function clampDescription(text: string, max = 160): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const idea = await readIdeaById(slug);
  if (!idea) return { title: "Opportunity not found — Navigators Insights" };

  const primaryDesk = primaryCategory(idea.categories);
  const canonicalPath = ideaPath(idea);
  const pageTitle = `${idea.title} — ${primaryDesk} Startup & Business Opportunity | Navigators Insights`;
  const description = clampDescription(
    `${idea.problem} ${idea.whyItCanSucceed ?? idea.whyNow ?? idea.description}`,
  );
  const originStory = await readStory(idea.storyId).catch(() => null);
  const previewImg =
    originStory?.imageUrl && !isWeakStoryImage(originStory.imageUrl)
      ? originStory.imageUrl
      : undefined;

  return {
    title: pageTitle,
    description,
    keywords: [
      idea.title,
      primaryDesk,
      idea.format ?? "Startup Opportunity",
      "Business Opportunity Blueprint",
      ...(idea.topics ?? []),
    ],
    alternates: { canonical: canonicalPath },
    openGraph: {
      type: "article",
      url: canonicalPath,
      siteName: "Navigators Insights",
      title: pageTitle,
      description,
      publishedTime: new Date(idea.generatedAt).toISOString(),
      ...(previewImg ? { images: [{ url: `/api/img?u=${encodeURIComponent(previewImg)}` }] } : {}),
    },
    twitter: {
      card: previewImg ? "summary_large_image" : "summary",
      title: pageTitle,
      description,
      ...(previewImg ? { images: [`/api/img?u=${encodeURIComponent(previewImg)}`] } : {}),
    },
  };
}

export default async function IdeaDetailPage({ params }: Props) {
  const { slug } = await params;
  const idea = await readIdeaById(slug);
  if (!idea) notFound();

  const expectedSlug = buildIdeaSlug(idea);
  if (slug !== expectedSlug) {
    permanentRedirect(`/ideas/${expectedSlug}`);
  }

  const [originStory, allStories, allIdeas] = await Promise.all([
    readStory(idea.storyId).catch(() => null),
    readArchiveStories(),
    readIdeas(),
  ]);

  const primaryDesk = primaryCategory(idea.categories);
  const deskColor = categoryColor(primaryDesk);
  const conviction = ideaConvictionScore(idea);
  const canonicalUrl = absUrl(ideaPath(idea));
  const mvpText = cleanMvpText(idea.approach);
  const originHero =
    originStory?.imageUrl && !isWeakStoryImage(originStory.imageUrl)
      ? originStory.imageUrl
      : undefined;
  const originSourceLabel = originStory
    ? SOURCES[originStory.source]?.label ?? originStory.source
    : "Primary Signal";

  const ideaCategories = new Set(idea.categories ?? []);
  const ideaTopics = new Set(idea.topics ?? []);

  const corroboratingStories = allStories
    .filter((s) => s.id !== idea.storyId)
    .map((s) => {
      let score = 0;
      for (const c of s.categories ?? []) if (ideaCategories.has(c)) score += 2;
      for (const t of s.topics ?? []) if (ideaTopics.has(t)) score += 3;
      return { story: s, score };
    })
    .filter((row) => row.score >= 3)
    .sort((a, b) => b.score - a.score || b.story.publishedAt - a.story.publishedAt)
    .slice(0, 4)
    .map((row) => row.story);

  const relatedIdeas = allIdeas
    .filter((other) => other.id !== idea.id)
    .map((other) => {
      let score = 0;
      for (const c of other.categories ?? []) if (ideaCategories.has(c)) score += 2;
      for (const t of other.topics ?? []) if (ideaTopics.has(t)) score += 3;
      return { other, score };
    })
    .filter((row) => row.score >= 2)
    .sort((a, b) => b.score - a.score || ideaConvictionScore(b.other) - ideaConvictionScore(a.other))
    .slice(0, 4)
    .map((row) => row.other);

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: `${idea.title} — ${primaryDesk} Startup & Business Opportunity Blueprint`,
      description: clampDescription(`${idea.problem} ${idea.description}`, 200),
      url: canonicalUrl,
      mainEntityOfPage: { "@type": "WebPage", "@id": canonicalUrl },
      datePublished: new Date(idea.generatedAt).toISOString(),
      articleSection: primaryDesk,
      keywords: [primaryDesk, idea.format ?? "Business Opportunity", ...(idea.topics ?? [])].join(", "),
      author: { "@type": "Organization", name: "Navigators Insights Idea Engine" },
      publisher: { "@type": "Organization", name: "Navigators Insights", url: absUrl("/") },
      ...(originHero ? { image: [absUrl(`/api/img?u=${encodeURIComponent(originHero)}`)] } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
        { "@type": "ListItem", position: 2, name: "Ideas", item: absUrl("/ideas") },
        {
          "@type": "ListItem",
          position: 3,
          name: primaryDesk,
          item: absUrl(`/category/${categorySlug(primaryDesk)}`),
        },
        { "@type": "ListItem", position: 4, name: idea.title, item: canonicalUrl },
      ],
    },
  ];

  const metrics = [
    { label: "Composite Conviction", value: conviction, note: "Weighted signal, depth & buildability" },
    { label: "Market Signal", value: idea.marketSignal, note: "Strength of originating market catalyst" },
    { label: "Buildability", value: idea.feasibility, note: "Speed to 2-week MVP for a lean team" },
    { label: "Novelty & Edge", value: idea.novelty, note: "Differentiation vs crowded defaults" },
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={ld} />
      <SiteNav />

      {/* Header Dossier Banner */}
      <header className="ink-gradient border-b border-gold/30 text-white">
        <div className="mx-auto max-w-5xl px-5 pb-10 pt-9 sm:px-8">
          <nav
            aria-label="Breadcrumb"
            className="mb-4 flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-white/60"
          >
            <Link href="/" className="transition hover:text-gold-soft">Home</Link>
            <span aria-hidden>›</span>
            <Link href="/ideas" className="transition hover:text-gold-soft">Ideas</Link>
            <span aria-hidden>›</span>
            <Link
              href={`/category/${categorySlug(primaryDesk)}`}
              className="transition hover:text-gold-soft"
            >
              {primaryDesk}
            </Link>
            <span aria-hidden>›</span>
            <span className="truncate text-gold-soft">{idea.title}</span>
          </nav>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className="rounded-sm px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-white"
              style={{ background: deskColor }}
            >
              {primaryDesk}
            </span>
            {idea.format ? (
              <span className="rounded-sm border border-white/25 bg-white/10 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-white/90">
                {idea.format}
              </span>
            ) : null}
            <span className="rounded-sm border border-emerald-400/40 bg-emerald-400/15 px-2.5 py-0.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-emerald-200 tnum">
              Conviction {conviction}/100
            </span>
            <span className="ml-auto text-[11px] text-white/60">
              Sparked <PostedDate at={idea.generatedAt} />
            </span>
          </div>

          <h1 className="mt-4 font-serif-display text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            {idea.title}
          </h1>
          <p className="mt-3 max-w-3xl text-[15.5px] leading-7 text-white/80">
            {idea.problem}
          </p>

          {/* 4-Metric Quantitative Opportunity Scorecard */}
          <div className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {metrics.map((m) => (
              <div
                key={m.label}
                className="rounded-sm border border-white/15 bg-black/25 p-3.5 backdrop-blur-sm"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/65">
                    {m.label}
                  </span>
                  <span className="font-serif-display text-xl font-bold text-gold-soft tnum">
                    {m.value}
                  </span>
                </div>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-gold"
                    style={{ width: `${Math.min(100, Math.max(4, m.value))}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[10.5px] leading-4 text-white/55">{m.note}</p>
              </div>
            ))}
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-8 px-5 py-10 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule pb-5">
          <IdeaBlueprintActions idea={idea} canonicalUrl={canonicalUrl} />
          <Link
            href="/creators"
            className="text-xs font-semibold text-indigo underline decoration-indigo/40 underline-offset-4 hover:text-gold-ink"
          >
            Turn signals into content in Creator Studio →
          </Link>
        </div>

        {/* 01 & 02 — Product Blueprint + Originating Story */}
        <section className="grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <div className="paper-card p-6">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              01 · Opportunity Architecture &amp; Product Overview
            </div>
            <h2 className="mt-2 font-serif-display text-2xl font-semibold text-ink">
              What to build &amp; how it works
            </h2>
            <p className="mt-3 text-[14.5px] leading-7 text-ink-soft">{idea.description}</p>

            {idea.whatWeLookedAt ? (
              <div className="mt-5 rounded-sm border border-rule bg-surface-2/60 p-4">
                <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold">
                  What We Looked At (Empirical Basis)
                </div>
                <p className="mt-1.5 text-[13.5px] leading-6 text-ink">{idea.whatWeLookedAt}</p>
              </div>
            ) : null}

            <div className="mt-5 rounded-sm border-l-2 border-gold bg-gold/[0.06] px-4 py-3">
              <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-gold-ink">
                The Catalyst Spark
              </div>
              <p className="mt-1 text-[13.5px] leading-6 text-ink">{idea.inspiration}</p>
            </div>
          </div>

          {/* Originating Story Card */}
          <aside className="paper-card flex flex-col justify-between p-5">
            <div>
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
                02 · Originating Signal Story
              </div>
              {originHero ? (
                <div className="mt-3 aspect-[16/9] overflow-hidden rounded-sm border border-rule bg-surface-2">
                  <SmartImage
                    src={originHero}
                    alt={idea.storyTitle}
                    className="h-full w-full object-cover"
                    fallbackLabel={primaryDesk}
                    fallbackAccent={deskColor}
                  />
                </div>
              ) : null}
              <h3 className="mt-3 font-serif-display text-lg font-semibold leading-snug text-ink">
                <Link
                  href={storyPath({
                    id: idea.storyId,
                    title: originStory?.title ?? idea.storyTitle,
                    categories: originStory?.categories ?? idea.categories,
                  })}
                  className="transition hover:text-gold-ink"
                >
                  {originStory?.title ?? idea.storyTitle}
                </Link>
              </h3>
              <p className="mt-1.5 text-[11.5px] uppercase tracking-[0.14em] text-muted">
                {originSourceLabel}
                {originStory ? (
                  <>
                    {" · "}
                    <PostedDate at={originStory.publishedAt} className="normal-case tracking-normal" />
                  </>
                ) : null}
              </p>
              {originStory?.enrichment?.summary || originStory?.excerpt ? (
                <p className="mt-2.5 text-[13px] leading-6 text-ink-soft">
                  {originStory.enrichment?.summary ?? originStory.excerpt}
                </p>
              ) : null}
            </div>
            <div className="mt-4 flex flex-wrap gap-3 border-t border-rule pt-3 text-xs font-semibold">
              <Link
                href={storyPath({
                  id: idea.storyId,
                  title: originStory?.title ?? idea.storyTitle,
                  categories: originStory?.categories ?? idea.categories,
                })}
                className="text-gold-ink hover:underline"
              >
                Read full causal story brief →
              </Link>
              {idea.storyUrl ? (
                <a
                  href={idea.storyUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-muted hover:text-ink hover:underline"
                >
                  Original publisher ↗
                </a>
              ) : null}
            </div>
          </aside>
        </section>

        {/* 03 — Viability Thesis, Why Now & Competitive Gap */}
        <section className="grid gap-4 md:grid-cols-3">
          <div className="paper-card p-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">
              Why It Can Succeed
            </div>
            <p className="mt-2 text-[13.5px] leading-6 text-ink">
              {idea.whyItCanSucceed ??
                "Direct operational urgency gives a focused specialist tool faster adoption than bloated enterprise suites."}
            </p>
          </div>
          <div className="paper-card p-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-gold">
              Why Now (Timing Catalyst)
            </div>
            <p className="mt-2 text-[13.5px] leading-6 text-ink-soft">
              {idea.whyNow ?? idea.inspiration}
            </p>
          </div>
          <div className="paper-card p-5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-indigo">
              Incumbent Landscape &amp; Gap
            </div>
            <p className="mt-2 text-[13.5px] leading-6 text-ink-soft">
              {idea.incumbentGap ??
                "Existing horizontal incumbents treat this shift as an afterthought rather than a purpose-built workflow."}
            </p>
          </div>
        </section>

        {/* 04 & 05 — Buyer ICP, 2-Week MVP & 7-Day Validation Plan */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="paper-card p-6">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              04 · Target Buyer (ICP) &amp; 2-Week MVP Wedge
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  Ideal Paying Customer
                </h2>
                <p className="mt-1 text-[14px] leading-6 text-ink">
                  {idea.audience ?? "Operators, founders, and domain specialists directly impacted by this shift."}
                </p>
              </div>
              <div className="border-t border-rule pt-4">
                <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-muted">
                  First Shippable Wedge (14 Days)
                </h2>
                <p className="mt-1 text-[14px] leading-6 text-ink-soft">
                  {mvpText ??
                    "Launch a single-workflow diagnostic or automated tracker solving the acute bottleneck first, then expand into workflow automation."}
                </p>
              </div>
              {(idea.topics ?? []).length > 0 ? (
                <div className="flex flex-wrap gap-1.5 border-t border-rule pt-4">
                  {(idea.topics ?? []).map((t) => (
                    <Link
                      key={t}
                      href={`/topics/${t.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`}
                      className="rounded-full border border-rule bg-surface-2 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft transition hover:border-gold hover:text-gold-ink"
                    >
                      {t}
                    </Link>
                  ))}
                </div>
              ) : null}
            </div>
          </div>

          <div className="paper-card border-indigo/35 bg-indigo/[0.03] p-6">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-indigo">
              05 · 7-Day Validation &amp; Smoke Test Protocol
            </div>
            {idea.validation ? (
              <div className="mt-4 space-y-3 text-[13.5px] leading-6 text-ink">
                <p>
                  <strong className="text-ink-soft">Falsifiable Bet: </strong>
                  {idea.validation.hypothesis}
                </p>
                <p>
                  <strong className="text-ink-soft">First Experiment: </strong>
                  {idea.validation.firstExperiment}
                </p>
                <p>
                  <strong className="text-ink-soft">Prove / Kill Metric: </strong>
                  {idea.validation.successMetric}
                </p>
                {idea.validation.weekOne.length > 0 ? (
                  <ol className="space-y-1.5 border-t border-rule pt-3">
                    {idea.validation.weekOne.map((step, i) => (
                      <li key={i} className="flex gap-2.5">
                        <span className="tnum font-semibold text-indigo">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}
                <p className="pt-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted">
                  Estimated Cost: {idea.validation.costEstimate}
                </p>
              </div>
            ) : (
              <p className="mt-3 text-[13.5px] leading-6 text-ink-soft">
                Ship a 1-page interactive diagnostic or landing prototype within 48 hours and share
                directly with 15 target buyers; require at least 3 paid pilot commitments before
                building full infrastructure.
              </p>
            )}
          </div>
        </section>

        {/* 06 — Corroborating Stories & Related Opportunities */}
        {corroboratingStories.length > 0 ? (
          <section className="border-t border-rule pt-8">
            <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
              Corroborating Market &amp; Research Signals
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {corroboratingStories.map((s) => (
                <Link
                  key={s.id}
                  href={storyPath(s)}
                  className="paper-card paper-card-hover block p-4"
                >
                  <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted">
                    {SOURCES[s.source]?.label ?? s.source} ·{" "}
                    <PostedDate at={s.publishedAt} className="normal-case tracking-normal" />
                  </div>
                  <h3 className="mt-1.5 font-serif-display text-base font-semibold leading-snug text-ink">
                    {s.title}
                  </h3>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        {relatedIdeas.length > 0 ? (
          <section className="border-t border-rule pt-8">
            <div className="flex items-center justify-between gap-3">
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.2em] text-gold">
                Related Startup &amp; Business Opportunities
              </div>
              <Link href="/ideas" className="text-xs font-semibold text-gold-ink hover:underline">
                Browse all ideas →
              </Link>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {relatedIdeas.map((other) => (
                <Link
                  key={other.id}
                  href={ideaPath(other)}
                  className="paper-card paper-card-hover block p-4"
                >
                  <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-[0.14em]">
                    <span className="font-semibold text-gold-ink">
                      {primaryCategory(other.categories)}
                    </span>
                    <span className="tnum text-emerald-700 dark:text-emerald-300">
                      Conviction {ideaConvictionScore(other)}
                    </span>
                  </div>
                  <h3 className="mt-1.5 font-serif-display text-base font-semibold leading-snug text-ink">
                    {other.title}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-[12.5px] leading-5 text-muted">
                    {other.problem}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </main>
  );
}
