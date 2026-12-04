import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { TrustPage, TrustList, TrustSection } from "@/components/trust/TrustPage";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";

export const metadata: Metadata = buildPageMetadata({
  title: "Terms of Use, Publisher Attribution & Rights — Navigators Insights",
  description:
    "Review the terms of use for Navigators Insights, including publisher copyright attribution, fair-use summaries, and reuse of our original analysis.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <main className="min-h-full bg-background">
      <JsonLd
        data={buildBreadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Terms of Use", path: "/terms" },
        ])}
      />
      <SiteNav />
      <TrustPage
        eyebrow="Terms"
        title="Terms of use"
        standfirst="Short and specific: this is an aggregator with an opinion layer. The publisher owns the story; we own what we wrote about it."
        updated="September 2026"
      >
        <TrustSection title="Ownership">
          <TrustList
            items={[
              "Headlines, article text, and images belong to the publishers who produced them. We display a headline, an optional capped teaser, a link, and a thumbnail only where the source supplied one in its feed or public API.",
              "Our classification, assessments, briefs, and scores are ours. Quote them with attribution to Navigators Insights and a link.",
              "We do not grant any rights to third-party material, and nothing here implies a license to republish an article.",
            ]}
          />
        </TrustSection>

        <TrustSection title="Accuracy">
          <p>
            The brief is assembled from public sources by automated pipeline plus a language model,
            and it can be wrong. Assessments are labelled with the basis they were written from, and
            a story with only a headline is marked as such. Nothing here is financial, legal, or
            security advice, and you should read the original before acting on any story.
          </p>
        </TrustSection>

        <TrustSection title="Availability">
          <p>
            The service is provided as-is, with no uptime guarantee and no warranty of any kind.
            Feeds change, sources go down, and the brief may be incomplete on any given morning. We
            would rather label a gap than fill one with invented detail.
          </p>
        </TrustSection>

        <TrustSection title="Comments and submissions">
          <p>
            Comments and reactions are moderated. We may remove anything abusive, spammy, or
            off-topic without notice. Do not post material you do not have the right to post.
          </p>
        </TrustSection>

        <TrustSection title="Corrections and takedowns">
          <p>
            Publishers can request that a story be delisted, and readers can report an error. We
            date corrections rather than editing silently. Requests go through the contact address
            published on{" "}
            <a className="underline decoration-gold underline-offset-4" href="https://navigatorslab.com">
              navigatorslab.com
            </a>
            .
          </p>
        </TrustSection>
      </TrustPage>
    </main>
  );
}
