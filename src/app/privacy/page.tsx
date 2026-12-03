import type { Metadata } from "next";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { TrustPage, TrustList, TrustSection } from "@/components/trust/TrustPage";

export const metadata: Metadata = {
  title: "Privacy — Navigators Insights",
  description:
    "What Navigators Insights collects (very little), what it does not, and how to have anything removed.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <TrustPage
        eyebrow="Privacy"
        title="We collect almost nothing, and we say what that is"
        standfirst="There are no accounts, no advertising trackers, and no analytics profiles on this site. This page lists the exceptions precisely."
        updated="September 2026"
      >
        <TrustSection title="What is stored">
          <TrustList
            items={[
              <>
                <strong className="text-ink">Stories and classifications.</strong> Publisher
                headlines, links, timestamps and engagement counts, plus the tags and our own
                assessment text. These are public-source facts, not reader data.
              </>,
              <>
                <strong className="text-ink">Reactions and comments.</strong> Only what you
                deliberately submit, attached to the story you submitted it on. Comments are
                moderated and may be removed.
              </>,
              <>
                <strong className="text-ink">Operational logs.</strong> Server-side request logs the
                host keeps for reliability and abuse handling, including IP addresses, retained on
                the host&apos;s standard cycle.
              </>,
            ]}
          />
        </TrustSection>

        <TrustSection title="What is not stored">
          <TrustList
            items={[
              "No account, no password, no profile — there is nothing to sign in to.",
              "No advertising or cross-site tracking scripts.",
              "No selling, sharing, or renting of any data to third parties.",
            ]}
          />
        </TrustSection>

        <TrustSection title="Third parties">
          <p>
            Article text used for assessment is fetched from the publisher&apos;s own site, and our
            summaries are generated through third-party model providers. Neither receives reader
            data; only the public source text and the story&apos;s own metadata.
          </p>
          <p>
            Clicking a story sends you to the publisher, whose own privacy policy then applies. We
            have no control over, and no visibility into, what they collect.
          </p>
        </TrustSection>

        <TrustSection title="Removal and questions">
          <p>
            If you are a publisher and want a story delisted, or you submitted a comment and want it
            removed, say so and we will act on it. There is no form to fill in: corrections and
            removal requests go through the contact address published on{" "}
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
