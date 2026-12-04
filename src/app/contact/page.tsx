import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/JsonLd";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { buildBreadcrumbLd, buildPageMetadata } from "@/lib/seoMeta";
import { CONTACT_TOPICS } from "@/lib/contactMessages";
import { ContactForm } from "@/components/contact/ContactForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPageMetadata({
  title: "Contact Editorial, Partnerships & Support — Navigators Insights",
  description:
    "Reach the NavigatorsLab editorial and engineering team for partnerships, product launches, publisher attribution requests, or reader support.",
  path: "/contact",
});

export default function ContactPage() {
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  return (
    <main className="min-h-full bg-background">
      <JsonLd
        data={buildBreadcrumbLd([
          { name: "Home", path: "/" },
          { name: "Contact", path: "/contact" },
        ])}
      />
      <SiteNav />
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
          <div className="text-[10.5px] font-medium uppercase tracking-[0.24em] text-gold">
            Contact · NavigatorsLab
          </div>
          <h1 className="mt-2 font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Contact Us
          </h1>
          <p className="mt-2.5 max-w-2xl text-[15px] leading-6 text-ink-soft">
            Questions about Navigators Insights, partnership ideas, publisher attribution or
            removal requests, or NavigatorsLab tools? Email us directly or send a note below.
          </p>
        </div>
      </header>

      <div className="mx-auto grid max-w-5xl gap-8 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <aside className="space-y-4">
          <div className="paper-card p-5">
            <div className="text-[10.5px] font-medium uppercase tracking-[0.2em] text-gold">
              Direct Business Email
            </div>
            <p className="mt-2 font-serif-display text-xl font-semibold text-ink">
              <a
                href="mailto:ceo@navigatorslab.com"
                className="underline decoration-gold/50 underline-offset-4 transition hover:text-gold"
              >
                ceo@navigatorslab.com
              </a>
            </p>
            <p className="mt-2 text-[13px] leading-5 text-muted">
              Delivered directly to our NavigatorsLab Google Workspace inbox. Use this for press,
              sponsorships, data removal requests, or founder support.
            </p>
          </div>

          <div className="paper-card p-5">
            <div className="text-[10.5px] font-medium uppercase tracking-[0.2em] text-muted">
              Looking to list a product?
            </div>
            <p className="mt-2 text-[13px] leading-5 text-ink-soft">
              Founders with a verified business email can publish directly to our ranked product
              directory with per-IP voting.
            </p>
            <Link
              href="/launch"
              className="mt-3 inline-block text-xs font-semibold text-gold underline decoration-gold/50 underline-offset-4 hover:text-gold-soft"
            >
              Go to Launch your product →
            </Link>
          </div>
        </aside>

        <section className="paper-card p-6">
          <div className="text-[10.5px] font-medium uppercase tracking-[0.2em] text-gold">
            Send a Message
          </div>
          <h2 className="mt-1 font-serif-display text-2xl font-semibold text-ink">
            Write to the desk
          </h2>
          <div className="mt-5">
            <ContactForm topics={CONTACT_TOPICS} sitekey={sitekey} />
          </div>
        </section>
      </div>
    </main>
  );
}
