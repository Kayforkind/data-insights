import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { TrustPage, TrustList, TrustSection } from "@/components/trust/TrustPage";

export const metadata: Metadata = {
  title: "About — Navigators Insights",
  description:
    "What Navigators Insights is, who it is for, and what it deliberately is not: a decision brief for technical founders, built from public sources with honest labels.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <TrustPage
        eyebrow="About"
        title="A morning brief for people who ship"
        standfirst="Navigators Insights reads a broad set of public technology sources overnight and turns them into one short brief: what moved, what it means within the next 90 days, and what we skipped."
        updated="September 2026"
      >
        <TrustSection title="Who it is for">
          <p>
            Founders, creators, investors, and operators who make decisions early in the day and
            cannot manually monitor multiple global, financial, government, and research feeds to do
            it. Every brief assumes you want hard evidence, clear money-flow and policy signals, and
            zero filler.
          </p>
        </TrustSection>

        <TrustSection title="What it is">
          <TrustList
            items={[
              <>
                <strong className="text-ink">A decision brief.</strong> The Scout Report answers
                three standing questions with scored signals, cross-source clusters, and an
                explicit list of what we chose to ignore.
              </>,
              <>
                <strong className="text-ink">A live archive.</strong> Every ingested story keeps a
                stable permalink, its publisher link, and the classification we applied to it.
              </>,
              <>
                <strong className="text-ink">An idea engine.</strong> Each idea traces back to a
                concrete story detail rather than a generic theme.
              </>,
            ]}
          />
        </TrustSection>

        <TrustSection title="What it is not">
          <TrustList
            items={[
              "Not a publisher. We never store or republish the article body, and we do not use content:encoded or ArXiv abstracts.",
              "Not a claim of omniscience. Where a source gives us only a headline, the story says so instead of pretending we read it.",
              "Not a replacement for the original reporting. Every story links out to the publisher who did the work.",
            ]}
          />
        </TrustSection>

        <TrustSection title="How to read our labels">
          <p>
            Each story shows what text we held while writing about it, and whether an assessment is
            ours or still queued. Those two labels are the difference between reading our judgment
            and reading someone else&apos;s headline. See{" "}
            <a className="underline decoration-gold underline-offset-4" href="/methodology">
              methodology
            </a>{" "}
            for the details.
          </p>
        </TrustSection>
      </TrustPage>
    </main>
  );
}
