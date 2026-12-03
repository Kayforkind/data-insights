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
        title="What we collect, why we ask, and how to opt out"
        standfirst="Navigators Insights uses a lightweight free reader registration pass (name, email, and location) and cookieless Cloudflare Web Analytics—with zero ad networks and zero third-party data sales."
        updated="December 2026"
      >
        <TrustSection title="What is stored">
          <TrustList
            items={[
              <>
                <strong className="text-ink">Reader registration &amp; marketing list.</strong> When
                you register to unlock full reading access or subscribe in the footer, we store your{" "}
                <strong className="text-ink">name, email address, location</strong> (city/country,
                optionally prefilled from Cloudflare&apos;s edge region header), selected topic
                desks, and marketing preference. If you opt in, we use this to send NavigatorsLab
                founder briefings, new product announcements, and occasional updates. We also set a
                first-party <code className="text-xs">ni_reader</code> cookie (and local browser
                flag) so you stay unlocked without passwords.
              </>,
              <>
                <strong className="text-ink">Cookieless traffic analytics.</strong> We use
                Cloudflare Web Analytics to measure aggregate pageviews, referring domains, and page
                performance without advertising cookies or cross-site tracking profiles.
              </>,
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
              "No passwords, payment details, or cross-site behavioral ad profiles.",
              "No third-party advertising trackers or retargeting pixels.",
              "No selling, sharing, or renting of reader emails or profile data to third parties.",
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
