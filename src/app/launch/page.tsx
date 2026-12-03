import type { Metadata } from "next";
import { headers } from "next/headers";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { LAUNCH_CATEGORIES, listPublicLaunches } from "@/lib/productLaunches";
import { LaunchBoard } from "@/components/launch/LaunchBoard";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export const metadata: Metadata = {
  title: "Launch your product — Navigators Insights",
  description:
    "Submit your startup or developer product to the Navigators Insights founder board. One product per verified business email, one vote per IP, protected by Cloudflare Turnstile.",
  alternates: { canonical: "/launch" },
};

export default async function LaunchPage() {
  const hdrs = await headers();
  const viewerIp =
    hdrs.get("cf-connecting-ip")?.trim() ||
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs.get("x-real-ip")?.trim() ||
    "local";

  const initialLaunches = await listPublicLaunches(viewerIp);
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

  return (
    <main className="min-h-full bg-background">
      <SiteNav />
      <header className="border-b border-rule bg-surface">
        <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
          <div className="text-[10.5px] font-medium uppercase tracking-[0.24em] text-gold">
            Launch Desk · Founder Directory
          </div>
          <h1 className="mt-2 font-serif-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Launch your product
          </h1>
          <p className="mt-2.5 max-w-2xl text-[15px] leading-6 text-ink-soft">
            Put what you&apos;re building in front of technical founders and operators. Strictly{" "}
            <strong className="text-ink">one product per business email</strong>,{" "}
            <strong className="text-ink">one upvote per IP</strong>, and protected against bots with
            Cloudflare Turnstile.
          </p>
        </div>
      </header>
      <LaunchBoard
        initialLaunches={initialLaunches}
        categories={LAUNCH_CATEGORIES}
        sitekey={sitekey}
      />
    </main>
  );
}
