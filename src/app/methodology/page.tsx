import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { TrustPage, TrustList, TrustSection } from "@/components/trust/TrustPage";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";
import { absUrl } from "@/lib/siteUrl";

export const metadata: Metadata = buildPageMetadata({
  title: "Methodology & Story Dissection — Navigators Insights",
  description:
    "How Navigators Insights ingests public feeds, dissects stories across 5 opportunity lenses, scores conviction, and preserves publisher rights.",
  path: "/methodology",
});

export default function MethodologyPage() {
  const methodologyLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "Methodology & Story Dissection — Navigators Insights",
      url: absUrl("/methodology"),
      description:
        "Transparent four-stage ingest, classification, dissection, and conviction-ranking methodology used by Navigators Insights.",
    },
    buildBreadcrumbLd([
      { name: "Home", path: "/" },
      { name: "Methodology", path: "/methodology" },
    ]),
  ];

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={methodologyLd} />
      <SiteNav />
      <TrustPage
        eyebrow="Methodology"
        title="How a story becomes a line in the brief"
        standfirst="Four stages: ingest, classify, assess, rank. Each one is deterministic where it can be, and says so where it cannot."
        updated="September 2026"
      >
        <TrustSection title="1. Ingest">
          <TrustList
            items={[
              "Public RSS/Atom feeds, official APIs (Hacker News, GitHub), and sanctioned embeds, polled on a schedule.",
              "Titles, links, timestamps, and engagement counts are stored. Feed thumbnails are used only when the source provided them in the feed or a public API.",
              "Article bodies are never stored. We fetch readable text only as input to our own assessment, and the result is our words.",
            ]}
          />
        </TrustSection>

        <TrustSection title="2. What text we held">
          <p>
            Every story carries one of three basis labels, printed on the story page:
          </p>
          <TrustList
            items={[
              <>
                <strong className="text-ink">Publisher excerpt</strong> — the feed gave a teaser
                (capped at 280 characters). This is the only basis on which our own narrow
                judgments, like a 90-day risk read, are meaningful.
              </>,
              <>
                <strong className="text-ink">Publisher metadata</strong> — we have structured API
                metadata but no prose.
              </>,
              <>
                <strong className="text-ink">Headline only</strong> — the headline and the link,
                nothing longer.
              </>,
            ]}
          />
          <p>
            Where the basis is thin, the brief shows a classification and nothing else. It does not
            invent a &quot;why it matters&quot;, and it does not dress a placeholder up as a
            finding.
          </p>
        </TrustSection>

        <TrustSection title="3. Assessment">
          <p>
            Our own lines are written by a language model acting as a research assistant, from the
            text described above, under a house style that bans filler and forces concrete
            specifics. The model&apos;s name and the generation time are printed with every
            assessment, and results are cached per story rather than regenerated on every visit.
          </p>
          <p>
            An assessment is labelled <em>queued</em> when the model has not produced one we are
            willing to stand behind. A placeholder is never presented as our reading.
          </p>
        </TrustSection>

        <TrustSection title="4. Ranking">
          <p>
            The brief is ordered by a founder-relevance score, not by recency or volume. The score
            weighs the source tier, the topic (infrastructure, funding, regulation, security, and
            deep tech rank above consumer how-tos), cross-source corroboration, and the strength of
            the engagement signal, with a deliberate penalty for retail tips and deal posts.
          </p>
          <p>
            Stories that duplicate an event already on the board are collapsed into one card that
            names the other sources running it, so one story cannot fill the page.
          </p>
        </TrustSection>

        <TrustSection title="Corrections">
          <p>
            When a publisher rewrites a headline we archived, the previous version is preserved in a
            dated correction log on the story page. If we get something wrong in our own words, tell
            us and the fix is dated rather than silent.
          </p>
        </TrustSection>
      </TrustPage>
    </main>
  );
}
