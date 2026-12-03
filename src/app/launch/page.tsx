import type { Metadata } from "next";
import { headers } from "next/headers";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { JsonLd } from "@/components/JsonLd";
import { isAdminSession } from "@/lib/adminAuth";
import { LAUNCH_CATEGORIES, listPublicLaunches } from "@/lib/productLaunches";
import { LaunchBoard, type LaunchFeedTab } from "@/components/launch/LaunchBoard";
import { absUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function nowMs(): number {
  return Date.now();
}

export const metadata: Metadata = {
  title: "Launch & Community Feed (Show NI, Links, Ask NI) — Navigators Insights",
  description:
    "A Hacker News–style builder feed for technical founders: launch products (Show NI), share engineering links, start Ask NI discussions, upvote once per IP, and comment — strictly family-safe and Turnstile-protected.",
  alternates: { canonical: "/launch" },
  openGraph: {
    type: "website",
    url: "/launch",
    siteName: "Navigators Insights",
    title: "Launch & Community Feed — Navigators Insights",
    description:
      "Show NI product launches, engineering links, and Ask NI founder discussions — 1 upvote per IP, anti-bot verified, strictly family-safe.",
  },
  twitter: {
    card: "summary",
    title: "Launch & Community Feed — Navigators Insights",
    description:
      "Show NI product launches, engineering links, and Ask NI founder discussions.",
  },
};

export default async function LaunchPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const hdrs = await headers();
  const viewerIp =
    hdrs.get("cf-connecting-ip")?.trim() ||
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs.get("x-real-ip")?.trim() ||
    "local";

  const sp = await searchParams;
  const rawTab = (sp.tab ?? "top").toLowerCase();
  const initialTab: LaunchFeedTab =
    rawTab === "new" || rawTab === "show" || rawTab === "ask" || rawTab === "links"
      ? rawTab
      : "top";

  const [initialLaunches, isAdmin] = await Promise.all([
    listPublicLaunches(viewerIp, "top"),
    isAdminSession(),
  ]);
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  const renderedAt = nowMs();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Navigators Insights Launch & Community Feed",
    url: absUrl("/launch"),
    description:
      "Founder product launches (Show NI), technical links, and Ask NI discussions ranked by community upvotes.",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: initialLaunches.length,
      itemListElement: initialLaunches.slice(0, 30).map((item, idx) => ({
        "@type": "ListItem",
        position: idx + 1,
        url: absUrl(`/launch/${item.id}`),
        name: item.productName,
      })),
    },
  };

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={jsonLd} />
      <SiteNav />
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-7xl px-5 py-7 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="text-[10.5px] font-medium uppercase tracking-[0.24em] text-gold">
                Community Wire · Show NI · Links · Ask NI
              </div>
              <h1 className="mt-1.5 font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                Launch &amp; Builder Feed
              </h1>
              <p className="mt-2 max-w-2xl text-[14px] leading-6 text-ink-soft">
                Share what you&apos;re building, post technical articles, or ask founders a question.{" "}
                <strong className="text-ink">1 upvote per IP</strong>, Cloudflare Turnstile anti-bot
                verification, and strict automated{" "}
                <strong className="text-ink">family-safe moderation</strong> (zero adult/NSFW or spam).
              </p>
            </div>
          </div>
        </div>
      </header>
      <LaunchBoard
        initialLaunches={initialLaunches}
        categories={LAUNCH_CATEGORIES}
        sitekey={sitekey}
        initialTab={initialTab}
        isAdmin={isAdmin}
        renderedAt={renderedAt}
      />
    </main>
  );
}
