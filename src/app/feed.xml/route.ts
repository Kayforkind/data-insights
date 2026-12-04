import { absUrl } from "@/lib/siteUrl";
import { readArchiveStories } from "@/lib/storyArchive";
import { listPublicLaunches } from "@/lib/productLaunches";
import { isSafePublicRecord } from "@/lib/contentSafety";
import { distillStoryBrief } from "@/lib/storyBrief";
import { isWeakStoryImage } from "@/lib/storyImageQuality";
import { storyPath } from "@/lib/storySlug";
import { SOURCES } from "@/lib/types";

export const dynamic = "force-dynamic";

function escXml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function GET() {
  const [stories, launches] = await Promise.all([
    readArchiveStories().catch(() => []),
    listPublicLaunches(undefined, "new").catch(() => []),
  ]);

  const storyItems = [...stories]
    .filter((s) => isSafePublicRecord(s.title, s.summary, s.url))
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, 50)
    .map((s) => {
      const brief = distillStoryBrief(s);
      const imageUrl =
        s.imageUrl && !isWeakStoryImage(s.imageUrl)
          ? absUrl(`/api/img?u=${encodeURIComponent(s.imageUrl)}`)
          : undefined;
      return {
        title: s.title,
        link: absUrl(storyPath(s)),
        guid: absUrl(storyPath(s)),
        pubDate: new Date(s.publishedAt).toUTCString(),
        category: s.topics[0] ?? s.categories?.[0] ?? "Technology",
        description: `${brief.storySummary} Why it matters: ${brief.whyItMatters} (Source: ${SOURCES[s.source]?.label ?? s.source})`,
        imageUrl,
        sortAt: s.publishedAt,
      };
    });

  const launchItems = launches.slice(0, 10).map((l) => ({
    title: `${l.postType === "ask" ? "" : l.postType === "show" ? "Show NI: " : ""}${l.productName}`,
    link: absUrl(`/launch/${l.id}`),
    guid: absUrl(`/launch/${l.id}`),
    pubDate: new Date(l.createdAt).toUTCString(),
    category: l.category,
    description: l.tagline || l.description || l.productName,
    imageUrl: undefined as string | undefined,
    sortAt: l.createdAt,
  }));

  const combined = [...storyItems, ...launchItems]
    .sort((a, b) => b.sortAt - a.sortAt)
    .slice(0, 60);

  const itemsXml = combined
    .map(
      (item) => `    <item>
      <title>${escXml(item.title)}</title>
      <link>${escXml(item.link)}</link>
      <guid isPermaLink="true">${escXml(item.guid)}</guid>
      <pubDate>${escXml(item.pubDate)}</pubDate>
      <category>${escXml(item.category)}</category>
      <description>${escXml(item.description)}</description>${
        item.imageUrl
          ? `\n      <media:content url="${escXml(item.imageUrl)}" medium="image" />`
          : ""
      }
    </item>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
  <channel>
    <title>Navigators Insights — Global Intelligence, Markets, Science &amp; Idea Briefings</title>
    <link>${escXml(absUrl("/"))}</link>
    <atom:link href="${escXml(absUrl("/feed.xml"))}" rel="self" type="application/rss+xml" />
    <atom:link href="https://pubsubhubbub.appspot.com/" rel="hub" />
    <description>Dissected daily briefings, live trends, money flows, creator briefs, and startup blueprints across global news, tech, finance, safety, science, cosmos, and world culture.</description>
    <language>en-us</language>
    <lastBuildDate>${escXml(new Date().toUTCString())}</lastBuildDate>
${itemsXml}
  </channel>
</rss>
`;

  return new Response(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/rss+xml; charset=utf-8",
      "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=3600",
      "CDN-Cache-Control": "public, max-age=900, stale-while-revalidate=3600",
    },
  });
}
