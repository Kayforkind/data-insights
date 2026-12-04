import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { TrustPage, TrustList, TrustSection } from "@/components/trust/TrustPage";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";

export const metadata: Metadata = buildPageMetadata({
  title: "Privacy Policy, Data Minimalism & Controls — Navigators Insights",
  description:
    "Learn what minimal reader data Navigators Insights collects, how analytics and display ads work, and how to opt out or request removal anytime.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <main className="min-h-full bg-background">
      <JsonLd
        data={buildBreadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Privacy Policy", path: "/privacy" },
        ])}
      />
      <SiteNav />
      <TrustPage
        eyebrow="Privacy"
        title="What we collect, why we ask, and how to opt out"
        standfirst="Navigators Insights uses a free reader registration pass (name, email, and location), Cloudflare Web Analytics, and Google AdSense display advertising to keep our daily briefings free—while never selling or renting reader emails."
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

        <TrustSection title="Advertising &amp; Google AdSense">
          <p>
            To keep Navigators Insights free without a mandatory subscription fee, pages on{" "}
            <code className="text-xs">insights.navigatorslab.com</code> may display advertisements
            served by <strong className="text-ink">Google AdSense</strong>. Third-party vendors,
            including Google, use cookies to serve ads based on a visitor&apos;s prior visits to
            this site or other websites.
          </p>
          <p className="mt-3">
            Google&apos;s use of advertising cookies enables it and its partners to serve ads based
            on your browsing activity. You may opt out of personalized advertising at any time via{" "}
            <a
              className="underline decoration-gold underline-offset-4"
              href="https://adssettings.google.com"
              target="_blank"
              rel="noopener noreferrer"
            >
              Google Ads Settings
            </a>{" "}
            or{" "}
            <a
              className="underline decoration-gold underline-offset-4"
              href="https://www.aboutads.info/choices/"
              target="_blank"
              rel="noopener noreferrer"
            >
              aboutads.info
            </a>
            . Note: our browser-local file tools on <code className="text-xs">navigatorslab.com/tools/</code>{" "}
            never upload your files and remain isolated under strict Content Security Policy.
          </p>
        </TrustSection>

        <TrustSection title="What is not stored">
          <TrustList
            items={[
              "No passwords or payment card details.",
              "No selling, sharing, or renting of reader emails, names, or locations to third-party data brokers.",
              "No uploading of local files processed in NavigatorsLab browser tools.",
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
