import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { SiteNavServer as SiteNav } from "@/components/SiteNavServer";
import { JsonLd } from "@/components/JsonLd";
import { isAdminSession } from "@/lib/adminAuth";
import { getPublicLaunchById } from "@/lib/productLaunches";
import { LaunchThreadClient } from "@/components/launch/LaunchThreadClient";
import { absUrl } from "@/lib/siteUrl";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const data = await getPublicLaunchById(id);
  if (!data) {
    return { title: "Thread not found — Navigators Insights" };
  }
  const { launch } = data;
  const prefix =
    launch.postType === "ask" ? "" : launch.postType === "show" ? "Show NI: " : "";
  const title = `${prefix}${launch.productName} — Navigators Insights`;
  const description = (launch.tagline || launch.description || launch.productName).slice(0, 160);
  return {
    title,
    description,
    alternates: { canonical: `/launch/${launch.id}` },
    openGraph: {
      type: "article",
      url: `/launch/${launch.id}`,
      siteName: "Navigators Insights",
      title,
      description,
      publishedTime: new Date(launch.createdAt).toISOString(),
    },
    twitter: {
      card: "summary",
      title,
      description,
    },
  };
}

export default async function LaunchThreadPage({ params }: Props) {
  const { id } = await params;
  const hdrs = await headers();
  const viewerIp =
    hdrs.get("cf-connecting-ip")?.trim() ||
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    hdrs.get("x-real-ip")?.trim() ||
    "local";

  const [data, isAdmin] = await Promise.all([
    getPublicLaunchById(id, viewerIp),
    isAdminSession(),
  ]);
  if (!data) notFound();

  const { launch, comments } = data;
  const sitekey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";
  const canonicalUrl = absUrl(`/launch/${launch.id}`);

  const forumLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "DiscussionForumPosting",
    "@id": canonicalUrl,
    url: canonicalUrl,
    headline: launch.productName,
    text: launch.description || launch.tagline || launch.productName,
    datePublished: new Date(launch.createdAt).toISOString(),
    author: {
      "@type": "Person",
      name: launch.founderName,
    },
    interactionStatistic: [
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/LikeAction",
        userInteractionCount: launch.votes,
      },
      {
        "@type": "InteractionCounter",
        interactionType: "https://schema.org/CommentAction",
        userInteractionCount: comments.length,
      },
    ],
    comment: comments.slice(0, 50).map((c) => ({
      "@type": "Comment",
      text: c.text,
      datePublished: new Date(c.createdAt).toISOString(),
      author: {
        "@type": "Person",
        name: c.author,
      },
    })),
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: absUrl("/") },
      { "@type": "ListItem", position: 2, name: "Launch & Feed", item: absUrl("/launch") },
      { "@type": "ListItem", position: 3, name: launch.productName, item: canonicalUrl },
    ],
  };

  const schemas: Record<string, unknown>[] = [forumLd, breadcrumbLd];
  if (launch.postType === "show" && launch.productUrl) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: launch.productName,
      url: launch.productUrl,
      applicationCategory: launch.category,
      operatingSystem: "Web",
      description: launch.tagline || launch.description,
    });
  }

  return (
    <main className="min-h-full bg-background">
      <JsonLd data={schemas} />
      <SiteNav />
      <div className="mx-auto max-w-4xl px-5 py-8 sm:px-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <Link
            href="/launch"
            className="font-medium text-indigo underline decoration-gold/50 underline-offset-4 hover:text-gold"
          >
            ← Back to Launch &amp; Builder Feed
          </Link>
          <span className="font-mono uppercase tracking-[0.14em] text-gold">
            {launch.category}
          </span>
        </div>

        <LaunchThreadClient
          initialLaunch={launch}
          initialComments={comments}
          sitekey={sitekey}
          isAdmin={isAdmin}
        />
      </div>
    </main>
  );
}
